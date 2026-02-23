import * as THREE from 'three'
import { pointer } from '../../tools/pointer'

function damp(current: number, target: number, lambda: number, delta: number) {
  const t = 1 - Math.exp(-lambda * delta)
  return current + (target - current) * t
}

export interface CameraRigOptions {
  defaultPosition?: THREE.Vector3
  defaultTarget?: THREE.Vector3
  sensitivity?: number // 视差移动范围
  damping?: number // 平滑阻尼
}

export interface CameraRigDefaults {
  defaultPosition?: THREE.Vector3
  defaultTarget?: THREE.Vector3
}

export interface CameraRigSetDefaultsOptions {
  snap?: boolean
}

export class CameraRig {
  private camera: THREE.PerspectiveCamera
  private defaultPosition: THREE.Vector3
  private defaultTarget: THREE.Vector3
  private sensitivity: number
  private damping: number
  private time: number = 0
  private currentLookAt: THREE.Vector3
  public enabled: boolean = true

  constructor(camera: THREE.PerspectiveCamera, options: CameraRigOptions) {
    this.camera = camera
    this.defaultPosition = (options.defaultPosition ?? new THREE.Vector3(0, 0, 10)).clone()
    this.defaultTarget = (options.defaultTarget ?? new THREE.Vector3(0, 0, 0)).clone()
    this.sensitivity = options.sensitivity ?? 2.0
    this.damping = options.damping ?? 2.5
    this.currentLookAt = this.defaultTarget.clone()
  }

  public getCurrentTarget() {
    return this.currentLookAt.clone()
  }

  public setLookAt(target: THREE.Vector3) {
    this.currentLookAt.copy(target)
  }

  public setDefaults(defaults: CameraRigDefaults, options: CameraRigSetDefaultsOptions = {}) {
    if (defaults.defaultPosition) {
      this.defaultPosition.copy(defaults.defaultPosition)
    }
    if (defaults.defaultTarget) {
      this.defaultTarget.copy(defaults.defaultTarget)
    }

    if (options.snap) {
      // 重置相机位置和 LookAt 到默认值
      if (defaults.defaultPosition) {
        this.camera.position.copy(this.defaultPosition)
      }
      if (defaults.defaultTarget) {
        this.currentLookAt.copy(this.defaultTarget)
      }
      this.camera.lookAt(this.currentLookAt)
    }
  }

  update(deltaTime: number) {
    if (!this.enabled) return
    this.time += deltaTime

    // 计算水中漂浮感偏移
    // 使用不同频率的正弦波组合模拟自然的无规则浮动
    const floatX = Math.sin(this.time * 0.3) * 0.2 + Math.cos(this.time * 0.13) * 0.05
    const floatY = Math.cos(this.time * 0.25) * 0.25 + Math.sin(this.time * 0.17) * 0.05
    const floatZ = Math.sin(this.time * 0.2) * 0.1

    // pointer.x/y 范围是 -0.5 到 0.5
    // 根据鼠标位置计算目标相机位置，叠加漂浮偏移
    const targetX = this.defaultPosition.x + pointer.x * this.sensitivity + floatX
    const targetY = this.defaultPosition.y + pointer.y * this.sensitivity + floatY
    const targetZ = this.defaultPosition.z + floatZ

    // 使用阻尼平滑移动相机
    this.camera.position.x = damp(this.camera.position.x, targetX, this.damping, deltaTime)
    this.camera.position.y = damp(this.camera.position.y, targetY, this.damping, deltaTime)
    this.camera.position.z = damp(this.camera.position.z, targetZ, this.damping, deltaTime)

    // 增加生动感
    const targetLookAt = this.defaultTarget.clone()
    targetLookAt.x += floatX * 0.8
    targetLookAt.y += floatY * 1.0

    // 使用阻尼平滑 LookAt
    this.currentLookAt.x = damp(this.currentLookAt.x, targetLookAt.x, this.damping, deltaTime)
    this.currentLookAt.y = damp(this.currentLookAt.y, targetLookAt.y, this.damping, deltaTime)
    this.currentLookAt.z = damp(this.currentLookAt.z, targetLookAt.z, this.damping, deltaTime)

    this.camera.lookAt(this.currentLookAt)
  }
}
