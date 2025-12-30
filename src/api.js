// IP lookup helper using a secure HTTPS provider (ipapi.co)
// Exports `lookupIP(ip)` where `ip` is optional. If omitted, the service returns the caller's IP location.
// This avoids mixed-content issues when serving the app over HTTPS.

export async function lookupIP(ip) {
  const target = ip ? encodeURIComponent(ip) : ""
  const base = 'https://ipapi.co'
  const url = ip ? `${base}/${target}/json/` : `${base}/json/`

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Network error: ${res.status}`)
  }
  const data = await res.json()

  if (data.error) {
    throw new Error(data.reason || data.message || 'IP lookup failed')
  }

  // Normalize object keys to what the app expects
  const lat = Number(data.latitude ?? data.lat ?? data.latitude ?? data.latitude)
  const lon = Number(data.longitude ?? data.lon ?? data.longitude)

  return {
    query: data.ip || data.query || target || '',
    ip: data.ip || data.query || target || '',
    country: data.country_name || data.country || '',
    region: data.region || data.region_code || '',
    regionName: data.region || data.region_name || '',
    city: data.city || '',
    lat: Number.isFinite(lat) ? lat : undefined,
    lon: Number.isFinite(lon) ? lon : undefined,
    timezone: data.timezone || data.time_zone || '',
    isp: data.org || data.org_name || data.asn || data.isp || '',
  }
}

export default { lookupIP }
