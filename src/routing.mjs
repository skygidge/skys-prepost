export function isUploadEntry(location) {
  return location.hash.toLowerCase() === '#upload' || (!location.hash && /^\/upload\/?$/.test(location.pathname))
}
