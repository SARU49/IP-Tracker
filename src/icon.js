import iconUrl from "./images/icon-location.svg"

// Mapbox-friendly marker helper. Leaflet is not required for this project.
export function createMarkerElement() {
    const el = document.createElement('div')
    el.style.width = '32px'
    el.style.height = '40px'
    el.style.backgroundImage = `url(${iconUrl})`
    el.style.backgroundSize = 'contain'
    el.style.backgroundRepeat = 'no-repeat'
    el.style.pointerEvents = 'auto'
    return el
}

export const markerIconUrl = iconUrl

export default { createMarkerElement, markerIconUrl }