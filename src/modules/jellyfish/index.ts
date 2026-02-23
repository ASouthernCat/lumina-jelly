import * as THREE from 'three'
import { gltfLoader } from '../../tools/loader'
import { gui } from '../../tools/gui'
import jellyVert from '../../shader/jelly/vert.glsl?raw'
import jellyFrag from '../../shader/jelly/frag.glsl?raw'

export type JellyfishOptions = {
  modelPath?: string
  modelFile?: string
  textureUrl?: string
}

type JellyfishUniforms = {
  uTime: { value: number }
  uTexture: { value: THREE.Texture | null }
  uCausticsIntensity: { value: number }
  uCausticsScale: { value: number }
  uCausticsSpeed: { value: number }
  uCausticsTint: { value: THREE.Color }
  uCausticsLumaMin: { value: number }
  uCausticsLumaMax: { value: number }
  uCausticsLightDir: { value: THREE.Vector3 }
  uFogColor: { value: THREE.Color }
  uFogDensity: { value: number }
  uVisibilityCenter: { value: THREE.Vector3 }
  uVisibilityRadius: { value: number }
  uVisibilityFalloff: { value: number }
}

export class Jellyfish {
  private readonly scene: THREE.Scene
  private readonly uniforms: JellyfishUniforms
  private readonly material: THREE.ShaderMaterial
  private readonly texture: THREE.Texture
  private root: THREE.Object3D | null = null
  private isDisposed = false
  private onModelLoadedCallback: (() => void) | null = null
  private isLoaded = false

  constructor(scene: THREE.Scene, options: JellyfishOptions = {}) {
    this.scene = scene

    const {
      modelPath = '/models/',
      modelFile = 'blue_jellyfish_draco.glb',
      textureUrl = '/texture/baseColor.png',
    } = options

    const textureLoader = new THREE.TextureLoader()
    const texture = textureLoader.load(textureUrl)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.flipY = false
    this.texture = texture

    this.uniforms = {
      uTime: { value: 0 },
      uTexture: { value: texture },
      uCausticsIntensity: { value: 1.65 },
      uCausticsScale: { value: 1.8 },
      uCausticsSpeed: { value: 0.5 },
      uCausticsTint: { value: new THREE.Color(0xd270ff) },
      uCausticsLumaMin: { value: 0.12 },
      uCausticsLumaMax: { value: 0.28 },
      uCausticsLightDir: { value: new THREE.Vector3(0.0, 0.3, -0.4).normalize() },
      uFogColor: { value: new THREE.Color(0x02040a) },
      uFogDensity: { value: 0.16 },
      uVisibilityCenter: { value: new THREE.Vector3(0, 0, 0) },
      uVisibilityRadius: { value: 4.5 },
      uVisibilityFalloff: { value: 10.0 },
    }

    this.material = new THREE.ShaderMaterial({
      vertexShader: jellyVert,
      fragmentShader: jellyFrag,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
    })

    this.initGui()

    gltfLoader.setPath(modelPath).load(
      modelFile,
      gltf => {
        if (this.isDisposed) {
          this.disposeObject(gltf.scene)
          return
        }
        const jellyfish = gltf.scene
        jellyfish.traverse(child => {
          if (child instanceof THREE.Mesh) {
            child.material = this.material
          }
        })
        jellyfish.rotation.set(0, 0, -Math.PI / 6)
        this.scene.add(jellyfish)
        this.root = jellyfish
        this.isLoaded = true
        if (this.onModelLoadedCallback) {
          this.onModelLoadedCallback()
        }
      },
      undefined,
      err => {
        console.error('Failed to load model', err)
      }
    )
  }

  onLoadedCallBack(onModelLoaded: () => void) {
    this.onModelLoadedCallback = onModelLoaded
    if (this.isLoaded) {
      this.onModelLoadedCallback()
    }
  }

  update(time: number) {
    if (this.isDisposed) {
      return
    }
    this.uniforms.uTime.value = time
  }

  bindFogUniforms(uniforms: {
    uFogColor: { value: THREE.Color }
    uFogDensity: { value: number }
    uVisibilityCenter: { value: THREE.Vector3 }
    uVisibilityRadius: { value: number }
    uVisibilityFalloff: { value: number }
  }) {
    this.uniforms.uFogColor = uniforms.uFogColor
    this.uniforms.uFogDensity = uniforms.uFogDensity
    this.uniforms.uVisibilityCenter = uniforms.uVisibilityCenter
    this.uniforms.uVisibilityRadius = uniforms.uVisibilityRadius
    this.uniforms.uVisibilityFalloff = uniforms.uVisibilityFalloff
    this.material.uniformsNeedUpdate = true
  }

  get object3d() {
    return this.root
  }

  dispose() {
    if (this.isDisposed) {
      return
    }
    this.isDisposed = true

    if (this.root) {
      this.root.removeFromParent()
      this.disposeObject(this.root)
      this.root = null
    }

    this.material.dispose()
    this.texture.dispose()
    this.uniforms.uTexture.value = null
  }

  private initGui() {
    const folder = gui.addFolder('jellyfish')
    const causticsFolder = folder.addFolder('caustics')

    causticsFolder.add(this.uniforms.uCausticsIntensity, 'value', 0, 2, 0.001).name('intensity')
    causticsFolder.add(this.uniforms.uCausticsScale, 'value', 0.1, 5, 0.001).name('scale')
    causticsFolder.add(this.uniforms.uCausticsSpeed, 'value', 0, 2, 0.001).name('speed')
    causticsFolder.add(this.uniforms.uCausticsLumaMin, 'value', 0, 1, 0.001).name('lumaMin')
    causticsFolder.add(this.uniforms.uCausticsLumaMax, 'value', 0, 1, 0.001).name('lumaMax')

    const params = {
      causticsTint: `#${this.uniforms.uCausticsTint.value.getHexString()}`,
      lightDirX: this.uniforms.uCausticsLightDir.value.x,
      lightDirY: this.uniforms.uCausticsLightDir.value.y,
      lightDirZ: this.uniforms.uCausticsLightDir.value.z,
    }

    causticsFolder
      .addColor(params, 'causticsTint')
      .name('tint')
      .onChange((v: string) => {
        this.uniforms.uCausticsTint.value.set(v)
      })

    const lightFolder = causticsFolder.addFolder('lightDir')
    lightFolder
      .add(params, 'lightDirX', -1, 1, 0.001)
      .name('x')
      .onChange(() => this.updateLightDir(params))
    lightFolder
      .add(params, 'lightDirY', -1, 1, 0.001)
      .name('y')
      .onChange(() => this.updateLightDir(params))
    lightFolder
      .add(params, 'lightDirZ', -1, 1, 0.001)
      .name('z')
      .onChange(() => this.updateLightDir(params))
  }

  private updateLightDir(params: { lightDirX: number; lightDirY: number; lightDirZ: number }) {
    this.uniforms.uCausticsLightDir.value
      .set(params.lightDirX, params.lightDirY, params.lightDirZ)
      .normalize()
  }

  private disposeObject(root: THREE.Object3D) {
    root.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        this.disposeMaterial(child.material)
      }
    })
  }

  private disposeMaterial(material: THREE.Material | THREE.Material[]) {
    if (Array.isArray(material)) {
      material.forEach(item => item.dispose())
      return
    }
    material.dispose()
  }
}
