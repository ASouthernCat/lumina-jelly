export function isMobileDevice() {
  if (window.innerWidth < 768) {
    return true
  }
  return false
  //   return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

export function getDeviceType() {
  if (isMobileDevice()) {
    return 'mobile'
  }
  return 'desktop'
}
