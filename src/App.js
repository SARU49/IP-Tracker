import { useState, useEffect, useRef } from "react"
import 'mapbox-gl/dist/mapbox-gl.css'
import mapboxgl from 'mapbox-gl'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import arrow from "./images/icon-arrow.svg"
import background from "./images/pattern-bg-desktop.png"
import { lookupIP } from "./api"
import { decimalToDMS } from "./utils"
import { createMarkerElement, markerIconUrl } from "./icon"

const App = () => {
  const [address, setAddress] = useState(null)
  const [ipAddress, setIpAddress] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [live, setLive] = useState(false)
  const [liveLocation, setLiveLocation] = useState(null)
  const [searchHistory, setSearchHistory] = useState([])
  const [showInset, setShowInset] = useState(true)
  const [currentTime, setCurrentTime] = useState(new Date())

  const intervalRef = useRef(null)
  const geolocationRef = useRef(null)
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const leafletContainerRef = useRef(null)
  const leafletMapRef = useRef(null)
  const leafletMarkerRef = useRef(null)

  // Load search history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("ipSearchHistory")
    if (saved) {
      setSearchHistory(JSON.parse(saved))
    }
  }, [])

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Get initial data for user's IP on first load
  useEffect(() => {
    const init = async () => {
      setLoading(true)
      try {
        const data = await lookupIP()
        setAddress(data)
      } catch (err) {
        setError(err.message || "Failed to load initial location")
      } finally {
        setLoading(false)
      }
    }
    init()
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (geolocationRef.current) geolocationRef.current()
    }
  }, [])

  // Initialize Mapbox map - runs once when DOM is ready AND after initial address is loaded
  useEffect(() => {
    // Only initialize after we have an address (map container is in DOM)
    if (!address || mapRef.current || !mapContainerRef.current) return

    const token = process.env.REACT_APP_MAPBOX_TOKEN

    if (!token || token.startsWith('<') || token.startsWith('pk.your')) {
      setError('Mapbox token not set. Add REACT_APP_MAPBOX_TOKEN to .env')
      return
    }

    try {
      mapboxgl.accessToken = token
      mapRef.current = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [0, 0],
        zoom: 2,
      })
      mapRef.current.addControl(new mapboxgl.NavigationControl())
      console.log('Mapbox initialized successfully')
    } catch (e) {
      console.error('Mapbox init error:', e)
      setError('Failed to initialize Mapbox map')
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [address])

  // Initialize Leaflet inset map
  useEffect(() => {
    if (!showInset || leafletMapRef.current || !leafletContainerRef.current) return

    try {
      leafletMapRef.current = L.map(leafletContainerRef.current, {
        center: [0, 0],
        zoom: 2,
        zoomControl: false,
        attributionControl: false,
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(leafletMapRef.current)

      console.log('Leaflet map initialized successfully')
    } catch (e) {
      console.error('Leaflet init error:', e)
    }

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove()
        leafletMapRef.current = null
      }
    }
  }, [showInset])

  // Update both maps when address changes (IP lookup)
  useEffect(() => {
    if (!address) return

    const lat = Number(address.lat)
    const lon = Number(address.lon)

    if (!isFinite(lat) || !isFinite(lon)) {
      console.warn('Invalid coordinates:', { lat, lon })
      return
    }

    console.log('Updating maps with IP location:', { lat, lon, city: address.city })

    // Update Mapbox
    if (mapRef.current) {
      try {
        mapRef.current.flyTo({ center: [lon, lat], zoom: 13 })

        const popupHTML = `
          <div style="font-size:14px">
            <div style="font-weight:bold">${address.city || 'Unknown'}, ${address.regionName || 'Unknown'}</div>
            <div style="font-size:11px">${lat.toFixed(6)}, ${lon.toFixed(6)}</div>
            <div style="font-size:11px">${decimalToDMS(lat, true)}, ${decimalToDMS(lon, false)}</div>
          </div>
        `

        const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupHTML)

        if (markerRef.current) {
          markerRef.current.remove()
        }

        try {
          const el = createMarkerElement()
          markerRef.current = new mapboxgl.Marker({ element: el })
            .setLngLat([lon, lat])
            .setPopup(popup)
            .addTo(mapRef.current)
          markerRef.current.togglePopup()
        } catch (e) {
          markerRef.current = new mapboxgl.Marker()
            .setLngLat([lon, lat])
            .setPopup(popup)
            .addTo(mapRef.current)
          markerRef.current.togglePopup()
        }
      } catch (e) {
        console.error('Mapbox update error:', e)
      }
    }

    // Update Leaflet inset
    if (leafletMapRef.current && showInset) {
      try {
        const ipIcon = L.icon({
          iconUrl: markerIconUrl,
          iconSize: [32, 40],
          iconAnchor: [16, 40],
        })

        const popupContent = `<div><strong>${address.city || 'Unknown'}</strong><br/>${lat.toFixed(6)}, ${lon.toFixed(6)}</div>`

        if (leafletMarkerRef.current) {
          leafletMarkerRef.current.remove()
        }

        leafletMarkerRef.current = L.marker([lat, lon], { icon: ipIcon })
          .addTo(leafletMapRef.current)
          .bindPopup(popupContent)
          .openPopup()

        leafletMapRef.current.setView([lat, lon], 13)
      } catch (e) {
        console.error('Leaflet update error:', e)
      }
    }
  }, [address, showInset])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!ipAddress.trim()) return

    setLoading(true)
    setError(null)

    try {
      const data = await lookupIP(ipAddress.trim())
      setAddress(data)

      // Add to search history
      const query = ipAddress.trim()
      const newHistory = [
        { query, timestamp: new Date().toLocaleString(), lat: data.lat, lon: data.lon },
        ...searchHistory.filter(item => item.query !== query)
      ].slice(0, 10)
      setSearchHistory(newHistory)
      localStorage.setItem("ipSearchHistory", JSON.stringify(newHistory))
      setIpAddress("")
    } catch (err) {
      setError(err.message || "IP lookup failed")
    } finally {
      setLoading(false)
    }
  }

  const startLive = () => {
    if (!address) return
    if (intervalRef.current) clearInterval(intervalRef.current)
    setLive(true)

    intervalRef.current = setInterval(async () => {
      try {
        const data = await lookupIP(address.query || address.ip)
        setAddress(data)
      } catch (err) {
        console.warn("Live update failed", err)
      }
    }, 15000)
  }

  const stopLive = () => {
    setLive(false)
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const startLiveLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords
            setLiveLocation({ lat: latitude, lon: longitude })
            const data = await lookupIP()
            setAddress(data)
          } catch (err) {
            setError("Failed to get location: " + err.message)
          }
        },
        (err) => {
          setError("Geolocation error: " + err.message)
        }
      )

      geolocationRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords
          setLiveLocation({ lat: latitude, lon: longitude })
        },
        (err) => {
          console.warn("Geolocation watch error:", err)
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
      )
    } else {
      setError("Geolocation not supported")
    }
  }

  const stopLiveLocation = () => {
    if (geolocationRef.current !== null) {
      navigator.geolocation.clearWatch(geolocationRef.current)
      geolocationRef.current = null
    }
    setLiveLocation(null)
  }

  // Get time in specific timezone
  const getTimeInTimezone = (timezone) => {
    if (!timezone) return "N/A"
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
      return formatter.format(currentTime)
    } catch (e) {
      return timezone
    }
  }

  return (
    <>
      <section>
        <div className="absolute -z-10">
          <img src={background} alt="" className="w-full h-80 object-cover" />
        </div>

        <article className="p-8">
          <h1 className="text-2xl lg:text-3xl text-center text-white font-bold mb-8">
            IP Address Tracker
          </h1>

          <form onSubmit={handleSubmit} className="flex justify-center max-w-xl mx-auto">
            <input
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              type="text"
              name="ipaddress"
              id="ipaddress"
              placeholder="Search for any IP Address or Domain"
              className="py-2 px-4 rounded-l-lg w-full"
              disabled={loading}
            />
            <button
              type="submit"
              className="bg-black py-4 px-4 hover:opacity-65 rounded-r-lg"
              disabled={loading}
            >
              <img src={arrow} alt="Search" />
            </button>
          </form>
        </article>

        {error && (
          <div className="max-w-3xl mx-auto mt-4 text-center text-red-600">{error}</div>
        )}

        {address && (
          <>
            <article
              className="bg-white rounded-lg shadow p-6 mx-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5 max-w-full xl:max-w-6xl xl:mx-auto text-left relative"
              style={{ zIndex: 10000 }}
            >
              <div className="min-w-0">
                <h2 className="uppercase text-xs font-bold text-slate-500 tracking-wide mb-1">
                  IP Address
                </h2>
                <p className="font-semibold text-slate-900 text-sm break-words">
                  {address.query || address.ip}
                </p>
              </div>

              <div className="min-w-0">
                <h2 className="uppercase text-xs font-bold text-slate-500 tracking-wide mb-1">
                  Location
                </h2>
                <p className="font-semibold text-slate-900 text-sm break-words">
                  {address.city}, {address.regionName || address.region}
                </p>
              </div>

              <div className="min-w-0">
                <h2 className="uppercase text-xs font-bold text-slate-500 tracking-wide mb-1">
                  Timezone
                </h2>
                <p className="font-semibold text-slate-900 text-sm break-words">
                  {address.timezone ? address.timezone.replace(/_/g, ' ') : 'N/A'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {getTimeInTimezone(address.timezone)}
                </p>
              </div>

              <div className="min-w-0">
                <h2 className="uppercase text-xs font-bold text-slate-500 tracking-wide mb-1">
                  ISP
                </h2>
                <p className="font-semibold text-slate-900 text-sm break-words">
                  {address.isp}
                </p>
              </div>

              <div className="min-w-0">
                <h2 className="uppercase text-xs font-bold text-slate-500 tracking-wide mb-1">
                  Coordinates
                </h2>
                {address.lat !== undefined && address.lon !== undefined ? (
                  <>
                    <p className="font-semibold text-slate-900 text-sm break-words">
                      {Number(address.lat).toFixed(6)}, {Number(address.lon).toFixed(6)}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {decimalToDMS(address.lat, true)}, {decimalToDMS(address.lon, false)}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-600">—</p>
                )}
              </div>
            </article>

            {/* Mapbox Map Container */}
            <div style={{ position: 'relative', width: '100%', height: '700px', overflow: 'hidden' }}>
              <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

              {/* Leaflet Inset Map Overlay */}
              {showInset && (
                <div
                  ref={leafletContainerRef}
                  style={{
                    position: 'absolute',
                    bottom: 20,
                    right: 20,
                    width: 300,
                    height: 200,
                    zIndex: 1000,
                    borderRadius: 8,
                    overflow: 'hidden',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
                    border: '2px solid white',
                  }}
                >
                  {/* Legend */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      zIndex: 2000,
                      background: 'rgba(255,255,255,0.95)',
                      padding: '6px 8px',
                      borderRadius: 4,
                      fontSize: '11px',
                      maxWidth: '140px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <img src={markerIconUrl} alt="IP" style={{ width: 16, height: 20 }} />
                      <span>IP Location</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </>
  )
}

export default App
