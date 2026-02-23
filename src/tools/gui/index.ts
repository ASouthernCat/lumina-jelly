import { GUI } from 'three/examples/jsm/libs/lil-gui.module.min.js'

const gui = new GUI()

function clearGUI() {
  gui.children.forEach(child => {
    child.domElement.remove()
  })
}

export { gui, clearGUI }
