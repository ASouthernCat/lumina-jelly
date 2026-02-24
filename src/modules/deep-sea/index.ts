import * as THREE from 'three'
import { gui } from '../../tools/gui'
import backgroundVert from '../../shader/deepSea/background/vert.glsl?raw'
import backgroundFrag from '../../shader/deepSea/background/frag.glsl?raw'
import particlesVert from '../../shader/deepSea/particles/vert.glsl?raw'
import particlesFrag from '../../shader/deepSea/particles/frag.glsl?raw'
import bubblesVert from '../../shader/deepSea/bubbles/vert.glsl?raw'
import bubblesFrag from '../../shader/deepSea/bubbles/frag.glsl?raw'

export type DeepSeaEnvironmentOptions = {
  backgroundTopColor?: THREE.ColorRepresentation
  backgroundBottomColor?: THREE.ColorRepresentation
  fogColor?: THREE.ColorRepresentation
  fogDensity?: number
  visibilityCenter?: THREE.Vector3
  visibilityRadius?: number
  visibilityFalloff?: number
  particlesEnabled?: boolean
  particleCount?: number
  particleSize?: number
  glowParticleRatio?: number
  glowStrength?: number
  bubblesEnabled?: boolean
  bubbleCount?: number
  bubbleSize?: number
}

type SharedUniforms = {
  uTime: { value: number }
  uFogColor: { value: THREE.Color }
  uFogDensity: { value: number }
  uVisibilityCenter: { value: THREE.Vector3 }
  uVisibilityRadius: { value: number }
  uVisibilityFalloff: { value: number }
  uScatterColor: { value: THREE.Color }
  uScatterStrength: { value: number }
  uTopLightStrength: { value: number }
  uTopLightHeight: { value: number }
  uTopLightSoftness: { value: number }
}

export class DeepSeaEnvironment {
  private readonly scene: THREE.Scene
  private readonly root: THREE.Group
  private readonly ambientLight: THREE.AmbientLight
  private readonly sharedUniforms: SharedUniforms
  private backgroundMesh: THREE.Mesh | null = null
  private particles: THREE.Points | null = null
  private bubbles: THREE.Points | null = null
  private isDisposed = false

  private backgroundTopColor: THREE.Color
  private backgroundBottomColor: THREE.Color
  private particlesEnabled: boolean
  private particleCount: number
  private particleSize: number
  private glowParticleRatio: number
  private glowStrength: number
  private bubblesEnabled: boolean
  private bubbleCount: number
  private bubbleSize: number

  constructor(scene: THREE.Scene, options: DeepSeaEnvironmentOptions = {}) {
    this.scene = scene

    this.backgroundTopColor = new THREE.Color(options.backgroundTopColor ?? 0x0b2448)
    this.backgroundBottomColor = new THREE.Color(options.backgroundBottomColor ?? 0x02040a)

    const fogColor = new THREE.Color(options.fogColor ?? 0x06122a)
    const visibilityCenter = options.visibilityCenter ?? new THREE.Vector3(0, 0, 0)

    this.sharedUniforms = {
      uTime: { value: 0 },
      uFogColor: { value: fogColor },
      uFogDensity: { value: options.fogDensity ?? 0.14 },
      uVisibilityCenter: { value: visibilityCenter.clone() },
      uVisibilityRadius: { value: options.visibilityRadius ?? 4.5 },
      uVisibilityFalloff: { value: options.visibilityFalloff ?? 10.0 },
      uScatterColor: { value: new THREE.Color('#143463') },
      uScatterStrength: { value: 0.68 },
      uTopLightStrength: { value: 0.65 },
      uTopLightHeight: { value: -35 },
      uTopLightSoftness: { value: 60.0 },
    }

    this.particlesEnabled = options.particlesEnabled ?? true
    this.particleCount = options.particleCount ?? 380
    this.particleSize = options.particleSize ?? 12
    this.glowParticleRatio = options.glowParticleRatio ?? 0.3
    this.glowStrength = options.glowStrength ?? 3.8
    this.bubblesEnabled = options.bubblesEnabled ?? true
    this.bubbleCount = options.bubbleCount ?? 60
    this.bubbleSize = options.bubbleSize ?? 20

    this.root = new THREE.Group()
    this.scene.add(this.root)

    this.ambientLight = new THREE.AmbientLight(0xb7d2ff, 0.22)
    this.scene.add(this.ambientLight)

    this.scene.background = this.backgroundBottomColor

    this.createBackground()
    this.rebuildParticles()
    this.rebuildBubbles()
    this.initGui()
  }

  update(time: number) {
    if (this.isDisposed) {
      return
    }
    this.sharedUniforms.uTime.value = time
  }

  get uniforms() {
    return this.sharedUniforms
  }

  setVisibilityCenter(center: THREE.Vector3) {
    this.sharedUniforms.uVisibilityCenter.value.copy(center)
  }

  dispose() {
    if (this.isDisposed) {
      return
    }
    this.isDisposed = true

    this.backgroundMesh?.removeFromParent()
    this.backgroundMesh?.geometry.dispose()
    if (this.backgroundMesh?.material instanceof THREE.ShaderMaterial) {
      this.backgroundMesh.material.dispose()
    }
    this.backgroundMesh = null

    if (this.particles) {
      this.particles.removeFromParent()
      this.particles.geometry.dispose()
      if (this.particles.material instanceof THREE.Material) {
        this.particles.material.dispose()
      }
      this.particles = null
    }

    if (this.bubbles) {
      this.bubbles.removeFromParent()
      this.bubbles.geometry.dispose()
      if (this.bubbles.material instanceof THREE.Material) {
        this.bubbles.material.dispose()
      }
      this.bubbles = null
    }

    this.root.removeFromParent()
    this.ambientLight.removeFromParent()
  }

  private createBackground() {
    const geometry = new THREE.SphereGeometry(120, 32, 24)
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.sharedUniforms,
        uTopColor: { value: this.backgroundTopColor },
        uBottomColor: { value: this.backgroundBottomColor },
      },
      vertexShader: backgroundVert,
      fragmentShader: backgroundFrag,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    })

    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    this.root.add(mesh)
    this.backgroundMesh = mesh
  }

  private rebuildParticles() {
    if (this.particles) {
      this.particles.removeFromParent()
      this.particles.geometry.dispose()
      if (this.particles.material instanceof THREE.Material) {
        this.particles.material.dispose()
      }
      this.particles = null
    }

    if (!this.particlesEnabled || this.particleCount <= 0) {
      return
    }

    const count = Math.max(1, Math.floor(this.particleCount))
    const positions = new Float32Array(count * 3)
    const glow = new Float32Array(count)
    const seed = new Float32Array(count)

    const spreadX = 12
    const spreadY = 10
    const spreadZ = 12

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * spreadX
      positions[i * 3 + 1] = (Math.random() - 0.35) * spreadY
      positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ
      glow[i] = Math.random() < this.glowParticleRatio ? 1 : 0
      seed[i] = Math.random()
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))

    const material = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        ...this.sharedUniforms,
        uBaseColor: { value: new THREE.Color(0x7db7ff) },
        uGlowColor: { value: new THREE.Color(0x7affff) },
        uPointSize: { value: this.particleSize },
        uGlowStrength: { value: this.glowStrength },
      },
      vertexShader: particlesVert,
      fragmentShader: particlesFrag,
    })

    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    this.root.add(points)
    this.particles = points
  }

  private rebuildBubbles() {
    if (this.bubbles) {
      this.bubbles.removeFromParent()
      this.bubbles.geometry.dispose()
      if (this.bubbles.material instanceof THREE.Material) {
        this.bubbles.material.dispose()
      }
      this.bubbles = null
    }

    if (!this.bubblesEnabled || this.bubbleCount <= 0) {
      return
    }

    const count = Math.max(1, Math.floor(this.bubbleCount))
    const positions = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const speed = new Float32Array(count)

    const spreadX = 7
    const spreadZ = 7
    const minY = -10.5
    const maxY = 5.8
    const centerY = (minY + maxY) * 0.5
    const regionRadiusXZ = Math.max(spreadX, spreadZ) * 0.45
    const regionHalfHeight = (maxY - minY) * 0.28

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * spreadX
      positions[i * 3 + 1] = minY + Math.random() * (maxY - minY)
      positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ
      seed[i] = Math.random()
      speed[i] = 0.08 + Math.random() * 0.2
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))

    const material = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      uniforms: {
        ...this.sharedUniforms,
        uBubbleColor: { value: new THREE.Color(0xbfe9ff) },
        uBubbleSize: { value: this.bubbleSize },
        uBubbleOpacity: { value: 0.36 },
        uBubbleIntensity: { value: 2.55 },
        uMinY: { value: minY },
        uMaxY: { value: maxY },
        uBubbleCenterY: { value: centerY },
        uRegionRadiusXZ: { value: regionRadiusXZ },
        uRegionHalfHeight: { value: regionHalfHeight },
      },
      vertexShader: bubblesVert,
      fragmentShader: bubblesFrag,
    })

    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    this.root.add(points)
    this.bubbles = points
  }

  private initGui() {
    const folder = gui.addFolder('deepSea')
    folder.add(this.sharedUniforms.uFogDensity, 'value', 0, 0.5, 0.001).name('fogDensity')
    folder.add(this.sharedUniforms.uVisibilityRadius, 'value', 0, 12, 0.01).name('visibilityRadius')
    folder
      .add(this.sharedUniforms.uVisibilityFalloff, 'value', 0.1, 30, 0.01)
      .name('visibilityFalloff')

    const lightingFolder = folder.addFolder('lighting')
    lightingFolder.add(this.ambientLight, 'intensity', 0, 1.5, 0.001).name('ambient')
    lightingFolder.add(this.sharedUniforms.uScatterStrength, 'value', 0, 1.5, 0.001).name('scatter')
    lightingFolder
      .add(this.sharedUniforms.uTopLightStrength, 'value', 0, 2, 0.001)
      .name('topStrength')
    lightingFolder
      .add(this.sharedUniforms.uTopLightHeight, 'value', -100, 100, 0.01)
      .name('topHeight')
    lightingFolder
      .add(this.sharedUniforms.uTopLightSoftness, 'value', 0.1, 80, 0.01)
      .name('topSoftness')

    const params = {
      particlesEnabled: this.particlesEnabled,
      particleCount: this.particleCount,
      particleSize: this.particleSize,
      glowParticleRatio: this.glowParticleRatio,
      glowStrength: this.glowStrength,
    }

    const particlesFolder = folder.addFolder('particles')
    particlesFolder
      .add(params, 'particlesEnabled')
      .name('enabled')
      .onChange((v: boolean) => {
        this.particlesEnabled = v
        this.rebuildParticles()
      })
    particlesFolder
      .add(params, 'particleCount', 0, 2000, 1)
      .name('count')
      .onChange((v: number) => {
        this.particleCount = v
        this.rebuildParticles()
      })
    particlesFolder
      .add(params, 'particleSize', 2, 26, 0.1)
      .name('size')
      .onChange((v: number) => {
        this.particleSize = v
        this.updateParticlesUniform('uPointSize', v)
      })
    particlesFolder
      .add(params, 'glowParticleRatio', 0, 0.3, 0.001)
      .name('glowRatio')
      .onChange((v: number) => {
        this.glowParticleRatio = v
        this.rebuildParticles()
      })
    particlesFolder
      .add(params, 'glowStrength', 0, 6, 0.01)
      .name('glowStrength')
      .onChange((v: number) => {
        this.glowStrength = v
        this.updateParticlesUniform('uGlowStrength', v)
      })
  }

  private updateParticlesUniform(uniformName: 'uPointSize' | 'uGlowStrength', value: number) {
    if (!this.particles || !(this.particles.material instanceof THREE.ShaderMaterial)) {
      return
    }
    const u = this.particles.material.uniforms as Record<string, { value: unknown } | undefined>
    const target = u[uniformName]
    if (target) {
      target.value = value
    }
  }
}
