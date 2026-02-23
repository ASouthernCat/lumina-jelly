attribute float aSeed;
attribute float aSpeed;

uniform float uTime;
uniform float uBubbleSize;
uniform float uMinY;
uniform float uMaxY;

varying float vSeed;
varying vec3 vWorldPosition;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float noise1(float x) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), f);
}

void main() {
  vSeed = aSeed;

  vec3 p = position;
  float rangeY = max(uMaxY - uMinY, 0.0001);
  float speedWobble =
    0.12 * sin(uTime * (0.22 + aSeed * 0.10) + aSeed * 12.3) +
    0.07 * sin(uTime * (0.36 + (1.0 - aSeed) * 0.12) + aSeed * 41.8);
  float phase = uTime * aSpeed + speedWobble;
  float y = uMinY + mod((p.y - uMinY) + phase, rangeY);
  p.y = y;

  float y01 = clamp((p.y - uMinY) / rangeY, 0.0, 1.0);
  float amp = mix(0.035, 0.085, aSeed) * mix(0.75, 1.10, y01);

  float t1 = uTime * (0.18 + aSeed * 0.09);
  float t2 = uTime * (0.33 + (1.0 - aSeed) * 0.11);
  float n1 = (noise1(t1 + aSeed * 123.4) * 2.0 - 1.0);
  float n2 = (noise1(t1 + aSeed * 123.4 + 19.7) * 2.0 - 1.0);
  float n3 = (noise1(t2 + aSeed * 231.7) * 2.0 - 1.0);
  float n4 = (noise1(t2 + aSeed * 231.7 + 41.3) * 2.0 - 1.0);
  float fineX = sin(uTime * (0.75 + aSeed * 0.35) + aSeed * 17.0) * (0.018 + 0.012 * aSeed);
  float fineZ =
    cos(uTime * (0.70 + aSeed * 0.40) + aSeed * 23.0) * (0.018 + 0.012 * (1.0 - aSeed));

  p.x += (n1 * 0.55 + n3 * 0.45) * amp + fineX;
  p.z += (n2 * 0.55 + n4 * 0.45) * amp + fineZ;

  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  vWorldPosition = worldPosition.xyz;

  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  float dist = max(-mvPosition.z, 0.0001);
  gl_PointSize = uBubbleSize * (2.2 / dist);
  gl_Position = projectionMatrix * mvPosition;
}
