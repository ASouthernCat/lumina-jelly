uniform float uTime;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;

const float PI = 3.141592653589793;
const float BREATH_CYCLE = 6.0;

// 呼吸脉冲 0~1，快收慢张
float getBreathImpulse(float time) {
    float p = fract(time / BREATH_CYCLE); // 0~1
    
    float contractDuration = 0.06;
    
    if (p < contractDuration) {
        // 快速上升
        float t = p / contractDuration;
        return smoothstep(0.0, 1.0, t);
    } else {
        // 缓慢下降
        float t = (p - contractDuration) / (1.0 - contractDuration);
        // 舒张减速
        return 1.0 - pow(t, 0.8);
    }
}

void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    vec3 localPos = position;
    vec3 newPos = localPos;

    // 漂浮
    float floatPhase = uTime * (2.0 * PI / BREATH_CYCLE);
    float floatY = -cos(floatPhase) * 0.12;
    newPos.y += floatY;

    // 呼吸传递：y 越小延迟越大
    float delayFactor = 0.3;
    float localTime = uTime - localPos.y * delayFactor;
    
    float impulse = getBreathImpulse(localTime);

    // 区域遮罩
    float tentacleMask = smoothstep(0.0, -2.0, localPos.y);
    float bodyMask = 1.0 - tentacleMask;

    // 伞体收缩
    float bodyDeformIntensity = smoothstep(0.0, -0.3, localPos.y); 
    float contractionStrength = 0.25; 
    float scale = 1.0 - impulse * contractionStrength * bodyDeformIntensity;
    
    if (bodyMask > 0.01) {
        // 伞体收缩，触手保持连续
        newPos.x *= scale;
        newPos.z *= scale;
        newPos.y += impulse * 0.1 * bodyDeformIntensity;
    } else {
        // 触手继承根部收缩与上提
        newPos.x *= scale;
        newPos.z *= scale;
        newPos.y += impulse * 0.1 * bodyDeformIntensity;
    }

    if (tentacleMask > 0.01) {
        float flowFreq = 1.8;
        float flowSpeed = 1.2;
        float lagTime = uTime - tentacleMask * 0.6;
        
        float phaseOffsetX = localPos.x * 0.6 + localPos.z * 0.3;
        float phaseOffsetZ = localPos.z * 0.6 - localPos.x * 0.3;
        
        float flowX = sin(localPos.y * flowFreq + lagTime * flowSpeed + phaseOffsetX);
        float flowZ = cos(localPos.y * (flowFreq * 0.85) + lagTime * (flowSpeed * 1.2) + phaseOffsetZ);
        
        float r = clamp(length(localPos.xz), 0.0, 2.0) / 2.0;
        float tipFactor = pow(tentacleMask, 1.2);
        float flowStrength = tentacleMask * 0.16 * (1.0 - impulse * 0.5) * (0.8 + 0.4 * r) * (1.0 + 1.2 * tipFactor);
        
        float wobble = sin(lagTime * 1.6 + localPos.y * 2.4 + (localPos.x + localPos.z) * 0.3);
        float dragWave = sin(localPos.y * 2.4 + lagTime * 2.2) * impulse;
        
        newPos.x += (flowX + wobble * 0.32 + dragWave * 0.4) * flowStrength;
        newPos.z += (flowZ + wobble * 0.24 - dragWave * 0.32) * flowStrength;

        vec2 baseDir = normalize(vec2(localPos.x + localPos.z, localPos.z - localPos.x) + vec2(1e-4));
        vec2 tipDir = vec2(-baseDir.y, baseDir.x);
        float driftAngle = lagTime * 0.9 + localPos.y * 0.8 + (localPos.x - localPos.z) * 0.2;
        float ca = cos(driftAngle);
        float sa = sin(driftAngle);
        mat2 rot = mat2(ca, -sa, sa, ca);
        vec2 driftDir = rot * mix(baseDir, tipDir, tipFactor);
        float driftNoise = sin(lagTime * 1.4 + localPos.y * 3.2 + phaseOffsetX) * 0.35 + cos(lagTime * 1.1 + localPos.y * 2.6 + phaseOffsetZ) * 0.25;
        float driftAmp = tipFactor * 0.22 * (0.85 + 0.3 * r) * (1.0 - impulse * 0.45);
        driftAmp *= clamp(0.65 + 0.35 * driftNoise, 0.25, 1.4);
        newPos.x += driftDir.x * driftAmp;
        newPos.z += driftDir.y * driftAmp;
        newPos.y += tipFactor * sin(lagTime * 1.2 + localPos.y * 2.1 + phaseOffsetX * 0.4) * 0.05;
        
        float twist = sin(lagTime + localPos.y * 1.2 + (localPos.x - localPos.z) * 0.2) * (0.08 + 0.02 * tentacleMask);
        float c = cos(twist);
        float s = sin(twist);
        float tx = newPos.x * c - newPos.z * s;
        float tz = newPos.x * s + newPos.z * c;
        newPos.x = tx;
        newPos.z = tz;
    }

    vPosition = newPos;
    vWorldPosition = (modelMatrix * vec4(newPos, 1.0)).xyz;
    vec4 mvPosition = modelViewMatrix * vec4(newPos, 1.0);
    vViewPosition = mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
}
