import Stats from 'three/examples/jsm/libs/stats.module.js'

export function initStats(container?: HTMLElement | null) {
  const stats = new Stats()
  const target = container ?? document.body
  target.appendChild(stats.dom)
  return stats
}
