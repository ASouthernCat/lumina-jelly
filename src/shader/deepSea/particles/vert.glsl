attribute float aGlow;
attribute float aSeed;

uniform float uTime;
uniform float uPointSize;

varying float vGlow;
varying float vSeed;
varying vec3 vWorldPosition;

void main() {
  vGlow = aGlow;
  vSeed = aSeed;

  vec3 p = position;
  float t = uTime * 0.12;
  p.x += sin(t + aSeed * 6.2831853) * 0.18;
  p.y += cos(t * 1.2 + aSeed * 6.2831853) * 0.12;
  p.z += sin(t * 0.9 + aSeed * 6.2831853) * 0.16;

  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  vWorldPosition = worldPosition.xyz;

  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  float dist = max(-mvPosition.z, 0.0001);
  gl_PointSize = uPointSize * (1.0 + vGlow * 0.55) * (2.2 / dist);
  gl_Position = projectionMatrix * mvPosition;
}
