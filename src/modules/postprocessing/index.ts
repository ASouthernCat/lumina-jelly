import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { TAARenderPass } from 'three/addons/postprocessing/TAARenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js'
import { gui } from '../../tools/gui'
import postVert from '../../shader/postprocessing/common/vert.glsl?raw'
import vignetteFrag from '../../shader/postprocessing/vignette/frag.glsl?raw'
import diffusionFrag from '../../shader/postprocessing/diffusion/frag.glsl?raw'

export type PostprocessingOptions = {
  bloomStrength?: number
  bloomRadius?: number
  bloomThreshold?: number
  vignetteStrength?: number
  vignetteRadius?: number
  vignetteSoftness?: number
  diffusionStrength?: number
  diffusionRadius?: number
}

export class Postprocessing {
  private readonly renderer: THREE.WebGLRenderer
  private readonly composer: EffectComposer
  private readonly renderPass: RenderPass | TAARenderPass
  private readonly bloomPass: UnrealBloomPass
  private readonly vignettePass: ShaderPass
  private readonly diffusionPass: ShaderPass
  private readonly fxaaPass: FXAAPass

  private isDisposed = false

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    options: PostprocessingOptions = {}
  ) {
    this.renderer = renderer

    const {
      bloomStrength = 0.32,
      bloomRadius = 0.9,
      bloomThreshold = 0,
      vignetteStrength = 0.35,
      vignetteRadius = 0.18,
      vignetteSoftness = 0.75,
      diffusionStrength = 0.55,
      diffusionRadius = 1.4,
    } = options

    this.composer = new EffectComposer(this.renderer)
    this.composer.setPixelRatio(this.renderer.getPixelRatio())
    this.renderPass = new RenderPass(scene, camera)

    this.bloomPass = new UnrealBloomPass(
      this.renderer.getSize(new THREE.Vector2()),
      bloomStrength,
      bloomRadius,
      bloomThreshold
    )

    this.vignettePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uStrength: { value: vignetteStrength },
        uRadius: { value: vignetteRadius },
        uSoftness: { value: vignetteSoftness },
        uTint: { value: new THREE.Color('#2a3f6a') },
      },
      vertexShader: postVert,
      fragmentShader: vignetteFrag,
    })

    this.diffusionPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uStrength: { value: diffusionStrength },
        uRadius: { value: diffusionRadius },
      },
      vertexShader: postVert,
      fragmentShader: diffusionFrag,
    })

    this.fxaaPass = new FXAAPass()

    this.composer.addPass(this.renderPass)
    // this.composer.addPass(this.vignettePass)
    this.composer.addPass(this.bloomPass)
    this.composer.addPass(this.diffusionPass)
    this.composer.addPass(this.fxaaPass)

    this.fxaaPass.renderToScreen = true
    this.resize(
      this.renderer.getSize(new THREE.Vector2()).x,
      this.renderer.getSize(new THREE.Vector2()).y
    )
    this.initGui()
  }

  render(_time: number) {
    if (this.isDisposed) {
      return
    }
    this.composer.render()
  }

  resize(width: number, height: number) {
    if (this.isDisposed) {
      return
    }
    const pixelRatio = this.renderer.getPixelRatio()
    this.composer.setPixelRatio(pixelRatio)
    this.composer.setSize(width, height)

    const effectiveWidth = width * pixelRatio
    const effectiveHeight = height * pixelRatio
    ;(this.diffusionPass.uniforms.uResolution.value as THREE.Vector2).set(
      effectiveWidth,
      effectiveHeight
    )
    ;(this.fxaaPass.uniforms['resolution'].value as THREE.Vector2).set(
      1 / effectiveWidth,
      1 / effectiveHeight
    )
  }

  dispose() {
    if (this.isDisposed) {
      return
    }
    this.isDisposed = true

    const anyRender = this.renderPass as unknown as { dispose?: () => void }
    anyRender.dispose?.()
    this.bloomPass.dispose()
    const anyComposer = this.composer as unknown as { dispose?: () => void }
    anyComposer.dispose?.()
  }

  private initGui() {
    const folder = gui.addFolder('postprocessing')

    const vignette = this.vignettePass.uniforms as unknown as {
      uStrength: { value: number }
      uRadius: { value: number }
      uSoftness: { value: number }
    }

    const diffusion = this.diffusionPass.uniforms as unknown as {
      uStrength: { value: number }
      uRadius: { value: number }
    }

    const bloomFolder = folder.addFolder('bloom')
    bloomFolder.add(this.bloomPass, 'strength', 0, 2, 0.001)
    bloomFolder.add(this.bloomPass, 'radius', 0, 1, 0.001)
    bloomFolder.add(this.bloomPass, 'threshold', 0, 1, 0.001)

    // const vignetteFolder = folder.addFolder('vignette')
    // vignetteFolder.add(vignette.uStrength, 'value', 0, 1.5, 0.001).name('strength')
    // vignetteFolder.add(vignette.uRadius, 'value', 0, 1, 0.001).name('radius')
    // vignetteFolder.add(vignette.uSoftness, 'value', 0, 2, 0.001).name('softness')

    const diffusionFolder = folder.addFolder('diffusion')
    diffusionFolder.add(diffusion.uStrength, 'value', 0, 1, 0.001).name('strength')
    diffusionFolder.add(diffusion.uRadius, 'value', 0.2, 8, 0.01).name('radius')
  }
}
