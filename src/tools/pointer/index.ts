export const pointer = {
  x: 0,
  y: 0,
}

export function setPointerPosition(ev: MouseEvent) {
  pointer.x = ev.clientX / window.innerWidth - 0.5
  pointer.y = ev.clientY / window.innerHeight - 0.5
}

window.addEventListener('mousemove', ev => {
  setPointerPosition(ev)
})

export function disposePointer() {
  window.removeEventListener('mousemove', setPointerPosition)
}
