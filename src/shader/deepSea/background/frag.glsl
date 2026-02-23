uniform vec3 uTopColor;
uniform vec3 uBottomColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uVisibilityCenter;
uniform float uVisibilityRadius;
uniform float uVisibilityFalloff;
uniform vec3 uScatterColor;
uniform float uScatterStrength;
uniform float uTopLightStrength;
uniform float uTopLightHeight;
uniform float uTopLightSoftness;
uniform float uTime;

varying vec3 vWorldPosition;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash31(vec3 p) {
  return hash11(dot(p, vec3(127.1, 311.7, 74.7)));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float n00 = mix(n000, n100, f.x);
  float n10 = mix(n010, n110, f.x);
  float n01 = mix(n001, n101, f.x);
  float n11 = mix(n011, n111, f.x);
  float n0 = mix(n00, n10, f.y);
  float n1 = mix(n01, n11, f.y);
  return mix(n0, n1, f.z);
}

vec3 applyFog(vec3 color, vec3 worldPos) {
  float viewDist = length(cameraPosition - worldPos);
  float baseFog = 1.0 - exp(-uFogDensity * viewDist);
  float local = smoothstep(
    uVisibilityRadius,
    uVisibilityRadius + uVisibilityFalloff,
    length(worldPos - uVisibilityCenter)
  );
  float fogFactor = clamp(baseFog * local, 0.0, 1.0);

  vec3 fogged = mix(color, uFogColor, fogFactor);
  float top = smoothstep(
    uTopLightHeight - uTopLightSoftness,
    uTopLightHeight + uTopLightSoftness,
    worldPos.y
  );
  vec3 lift = uScatterColor *
    (uScatterStrength * (0.25 + fogFactor * 0.75) * (0.15 + top * 0.85) * uTopLightStrength);
  return fogged + lift;
}

void main() {
  float h = clamp((vWorldPosition.y + 28.0) / 56.0, 0.0, 1.0);
  vec3 color = mix(uBottomColor, uTopColor, pow(h, 1.6));

  float n = noise(vWorldPosition * 0.06 + vec3(uTime * 0.04, uTime * 0.02, 0.0));
  color += (n - 0.5) * 0.03;

  color = applyFog(color, vWorldPosition);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
