import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

// gltf loader
const gltfLoader = new GLTFLoader()
gltfLoader.setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'))

export { gltfLoader }
