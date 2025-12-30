// Utility helpers
// Convert decimal degrees to DMS (Degrees, Minutes, Seconds)
export function decimalToDMS(decimal, isLat) {
  if (decimal === undefined || decimal === null || Number.isNaN(Number(decimal))) return ""
  const dec = Number(decimal)
  const absolute = Math.abs(dec)
  const degrees = Math.floor(absolute)
  const minutes = Math.floor((absolute - degrees) * 60)
  const seconds = ((absolute - degrees - minutes / 60) * 3600)
  const secondsFixed = seconds.toFixed(2)
  const direction = isLat ? (dec >= 0 ? "N" : "S") : (dec >= 0 ? "E" : "W")
  return `${degrees}° ${minutes}' ${secondsFixed}" ${direction}`
}

export default { decimalToDMS }
