import * as THREE from 'three'
import { gui, clearGUI } from './tools/gui'
import { initStats } from './tools/stats'
import { initResizeEventListener, clearResizeEventListener, initSizes } from './tools/resize'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { DeepSeaEnvironment } from './modules/deep-sea'
import { Jellyfish } from './modules/jellyfish'
import { Postprocessing } from './modules/postprocessing'
import { CameraRig } from './modules/camera-rig'
import { getDeviceType } from './tools/device'

import { Easing, Tween, update as tweenUpdate } from 'three/examples/jsm/libs/tween.module.js'

const CAMERA_PRESETS = {
  desktop: {
    position: new THREE.Vector3(-3.403, -1.595, 4.234),
    target: new THREE.Vector3(-1.239, -0.649, -0.769),
    focus: {
      position: new THREE.Vector3(-4.235, 0.804, -1.63),
      target: new THREE.Vector3(-0.4210603585106443, -0.7309204064734324, -0.18454361581654416),
    },
  },
  mobile: {
    position: new THREE.Vector3(-0.099, -2.304, 4.794),
    target: new THREE.Vector3(-0.637, -0.967, -0.036),
    focus: {
      position: new THREE.Vector3(-4.1410423075308715, 0.9318064987055658, 1.2064626421954616),
      target: new THREE.Vector3(-0.37372744826574716, -0.8552814509238278, -0.10314549287421343),
    },
  },
}

function resolveWebglContainer() {
  const container = document.getElementById('webgl')
  if (container instanceof HTMLElement) {
    return container
  }
  const fallback = document.createElement('div')
  fallback.id = 'webgl'
  document.body.appendChild(fallback)
  return fallback
}

function createScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000000)
  return scene
}

function createCamera(sizes: { width: number; height: number }) {
  const camera = new THREE.PerspectiveCamera(50, sizes.width / sizes.height, 0.1, 200)
  camera.position.set(0, 0, 10)
  return camera
}

function createRenderer(container: HTMLElement, sizes: { width: number; height: number }) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
  })
  renderer.setSize(sizes.width, sizes.height, false)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  container.appendChild(renderer.domElement)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  return renderer
}

function init() {
  const webglContainer = resolveWebglContainer()
  const sizes = initSizes(webglContainer)
  const stats = initStats(webglContainer)

  if (!location.search.includes('debug')) {
    gui.hide()
    stats.dom.style.display = 'none'
  }

  const scene = createScene()
  let deviceType: 'desktop' | 'mobile' = getDeviceType()
  const activePreset = CAMERA_PRESETS[deviceType]
  const camera = createCamera(sizes)
  camera.position.copy(activePreset.position)
  const renderer = createRenderer(webglContainer, sizes)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.8
  controls.dampingFactor = 0.02
  controls.enableDamping = true
  controls.target.copy(activePreset.target)
  controls.enabled = false
  controls.maxDistance = 15
  gui.add(controls, 'autoRotate')

  const cameraRig = new CameraRig(camera, {
    defaultPosition: activePreset.position,
    defaultTarget: activePreset.target,
    sensitivity: 3,
  })

  const exploreBtn = document.getElementById('explore-btn')
  const exploreBtnWrapper = exploreBtn?.closest('.magnetic-btn')
  let isExploreMode = false
  let isFocusing = false
  let focusTweenCamera: Tween<any> | null = null
  let focusTweenTarget: Tween<any> | null = null

  const stopFocusTween = () => {
    if (focusTweenCamera) {
      focusTweenCamera.stop()
      focusTweenCamera = null
    }
    if (focusTweenTarget) {
      focusTweenTarget.stop()
      focusTweenTarget = null
    }
    isFocusing = false
  }

  const toggleExploreMode = () => {
    stopFocusTween()
    isExploreMode = !isExploreMode

    if (isExploreMode) {
      document.body.style.cursor = 'grabbing'
      controls.target.copy(cameraRig.getCurrentTarget())

      const focus = CAMERA_PRESETS[deviceType].focus
      isFocusing = true
      const duration = 1000
      const easing = Easing.Quadratic.InOut
      const syncLookAt = () => {
        camera.lookAt(controls.target)
      }

      focusTweenCamera = new Tween(camera.position)
        .to(
          {
            x: focus.position.x,
            y: focus.position.y,
            z: focus.position.z,
          },
          duration
        )
        .easing(easing)
        .onUpdate(syncLookAt)

      focusTweenTarget = new Tween(controls.target)
        .to(
          {
            x: focus.target.x,
            y: focus.target.y,
            z: focus.target.z,
          },
          duration
        )
        .easing(easing)
        .onUpdate(syncLookAt)
        .onComplete(() => {
          isFocusing = false
          focusTweenCamera = null
          focusTweenTarget = null
          if (isExploreMode) {
            controls.enabled = true
            controls.update()
          }
        })

      focusTweenCamera.start()
      focusTweenTarget.start()
    } else {
      document.body.style.cursor = 'default'
      cameraRig.setLookAt(controls.target)
    }

    cameraRig.enabled = !isExploreMode
    controls.enabled = isExploreMode
    if (isExploreMode && isFocusing) {
      controls.enabled = false
    }
    document.querySelector('.app-container')?.classList.toggle('explore-mode', isExploreMode)
    if (exploreBtn) {
      exploreBtn.textContent = isExploreMode ? '✕' : 'Enter the Void'
    }
  }

  exploreBtnWrapper?.addEventListener('click', toggleExploreMode)

  const postprocessing = new Postprocessing(renderer, scene, camera)

  initResizeEventListener([camera], [renderer], () => {
    postprocessing.resize(sizes.width, sizes.height)
    const nextDeviceType = getDeviceType()
    if (nextDeviceType !== deviceType) {
      deviceType = nextDeviceType
      const preset = CAMERA_PRESETS[deviceType]
      cameraRig.setDefaults(
        {
          defaultPosition: preset.position,
          defaultTarget: preset.target,
        },
        {
          snap: !isExploreMode,
        }
      )
    }
  })

  const environment = new DeepSeaEnvironment(scene)

  const createLoadGate = (total: number, onAllLoaded: () => void) => {
    let loadedCount = 0
    let hasFired = false
    return () => {
      if (hasFired) {
        return
      }
      loadedCount++
      if (loadedCount >= total) {
        hasFired = true
        onAllLoaded()
      }
    }
  }

  const onAllJellyfishLoaded = () => {
    const appContainer = document.querySelector('.app-container')
    const loader = document.querySelector('.loader')
    if (loader) {
      loader.classList.add('hidden')
      setTimeout(() => {
        loader.remove()
      }, 1000)
    }
    if (appContainer) {
      appContainer.classList.add('loaded')
    }
  }

  const markJellyfishLoaded = createLoadGate(3, onAllJellyfishLoaded)
  const jellyfish = new Jellyfish(scene)
  jellyfish.bindFogUniforms(environment.uniforms)
  jellyfish.onLoadedCallBack(() => {
    markJellyfishLoaded()
  })

  const jellyfish2 = new Jellyfish(scene)
  jellyfish2.bindFogUniforms(environment.uniforms)
  jellyfish2.onLoadedCallBack(() => {
    jellyfish2.object3d?.position.set(-3.5, -2, -8)
    markJellyfishLoaded()
  })

  const jellyfish3 = new Jellyfish(scene)
  jellyfish3.bindFogUniforms(environment.uniforms)
  jellyfish3.onLoadedCallBack(() => {
    jellyfish3.object3d?.position.set(4.5, -2, -2)
    jellyfish3.object3d?.rotation.set(0, 0, -Math.PI / 5)
    markJellyfishLoaded()
  })

  const jellyWorldPos = new THREE.Vector3()

  const clock = new THREE.Clock()
  const jellyfishTimeOffset2 = 2.73
  const jellyfishTimeOffset3 = 5.17
  let tickId = 0
  let isDisposed = false
  const render = () => {
    if (isDisposed) {
      return
    }
    const delta = clock.getDelta()
    const t = clock.getElapsedTime()
    jellyfish.update(t)
    environment.update(t)
    if (jellyfish.object3d) {
      jellyfish.object3d.getWorldPosition(jellyWorldPos)
      environment.setVisibilityCenter(jellyWorldPos)
    }
    jellyfish2.update(t + jellyfishTimeOffset2)
    jellyfish3.update(t + jellyfishTimeOffset3)
    stats.update()
    tweenUpdate()
    if (controls.enabled) {
      controls.update()
    }
    cameraRig.update(delta)
    // console.log(camera.position, controls.target)
    postprocessing.render(t)
    tickId = requestAnimationFrame(render)
  }

  const bgm = new Audio('/bgm.mp3')
  bgm.loop = true
  bgm.volume = 0.5

  const soundControl = document.querySelector('.sound-control')
  let isPlaying = false
  let cleanupFallback: (() => void) | null = null

  const updateAudioUI = () => {
    if (isPlaying) {
      soundControl?.classList.remove('paused')
    } else {
      soundControl?.classList.add('paused')
    }
  }

  // Initial state assumption
  soundControl?.classList.add('paused')

  const toggleAudio = () => {
    if (isPlaying) {
      bgm.pause()
      isPlaying = false
      updateAudioUI()
    } else {
      bgm
        .play()
        .then(() => {
          isPlaying = true
          updateAudioUI()
          if (cleanupFallback) {
            cleanupFallback()
            cleanupFallback = null
          }
        })
        .catch(e => console.error('Audio play failed', e))
    }
  }

  const handleSoundControlClick = (e: Event) => {
    e.stopPropagation()
    toggleAudio()
  }

  soundControl?.addEventListener('click', handleSoundControlClick)

  // Try auto-play
  bgm
    .play()
    .then(() => {
      isPlaying = true
      updateAudioUI()
    })
    .catch(() => {
      isPlaying = false
      updateAudioUI()

      // Fallback to play on first interaction
      const onFirstInteraction = () => {
        bgm
          .play()
          .then(() => {
            isPlaying = true
            updateAudioUI()
            if (cleanupFallback) {
              cleanupFallback()
              cleanupFallback = null
            }
          })
          .catch(e => console.error('Auto-play fallback failed', e))
      }

      cleanupFallback = () => {
        document.removeEventListener('click', onFirstInteraction)
        document.removeEventListener('keydown', onFirstInteraction)
      }

      document.addEventListener('click', onFirstInteraction)
      document.addEventListener('keydown', onFirstInteraction)
    })

  render()

  function dispose() {
    if (isDisposed) {
      return
    }
    isDisposed = true
    stopFocusTween()

    // Audio cleanup
    bgm.pause()
    soundControl?.removeEventListener('click', handleSoundControlClick)
    if (cleanupFallback) {
      cleanupFallback()
      cleanupFallback = null
    }

    stats.dom.remove()
    clearGUI()
    clearResizeEventListener()
    exploreBtnWrapper?.removeEventListener('click', toggleExploreMode)
    cancelAnimationFrame(tickId)
    jellyfish.dispose()
    environment.dispose()
    postprocessing.dispose()
    scene.background = null
    scene.environment = null
    scene.clear()
    renderer.dispose()
    controls.dispose()
    renderer.domElement.remove()
  }

  return {
    dispose,
  }
}

init()
