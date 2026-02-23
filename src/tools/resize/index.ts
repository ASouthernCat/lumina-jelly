export const sizes = {
  width: innerWidth,
  height: innerHeight,
}

let canvas: HTMLElement | null
export const initSizes = (_canvas?: HTMLElement | null) => {
  canvas = _canvas ?? null
  syncSizes()
  return sizes
}

let cameras: Array<{ aspect: number; updateProjectionMatrix: () => void }> = []
let renderers: Array<{
  setSize: (w: number, h: number, updateStyle?: boolean) => void
  setPixelRatio: (ratio: number) => void
}> = []
let onResize: () => void = () => {}

function syncSizes() {
  if (canvas) {
    const rect = canvas.getBoundingClientRect()
    sizes.width = Math.round(rect.width)
    sizes.height = Math.round(rect.height)
  } else {
    sizes.width = Math.round(window.innerWidth)
    sizes.height = Math.round(window.innerHeight)
  }
}

function resizeEvent() {
  syncSizes()

  for (let i = 0; i < cameras.length; i++) {
    cameras[i].aspect = sizes.width / sizes.height
    cameras[i].updateProjectionMatrix()
  }
  for (let i = 0; i < renderers.length; i++) {
    renderers[i].setSize(sizes.width, sizes.height, false)
    renderers[i].setPixelRatio(Math.min(window.devicePixelRatio, 2))
  }

  onResize()
}

function requestResize() {
  resizeEvent()
}

export function initResizeEventListener(
  _cameras: Array<{ aspect: number; updateProjectionMatrix: () => void }> = [],
  _renderers: Array<{
    setSize: (w: number, h: number, updateStyle?: boolean) => void
    setPixelRatio: (ratio: number) => void
  }> = [],
  _onResize: () => void = () => {}
) {
  cameras = _cameras
  renderers = _renderers
  onResize = _onResize
  window.addEventListener('resize', requestResize)
  requestResize()
}
export function clearResizeEventListener() {
  window.removeEventListener('resize', requestResize)
}
