uniform vec3 uBaseColor;
uniform vec3 uGlowColor;
uniform float uGlowStrength;
uniform float uTime;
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

varying float vGlow;
varying float vSeed;
varying vec3 vWorldPosition;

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
    (uScatterStrength * (0.2 + fogFactor * 0.8) * (0.15 + top * 0.85) * uTopLightStrength);
  return fogged + lift;
}

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  float alpha = smoothstep(1.0, 0.0, r);
  alpha *= alpha;

  float flicker = 1.0;
  if (vGlow > 0.5) {
    flicker = 0.65 + 0.35 * sin(uTime * (0.6 + vSeed * 0.6) + vSeed * 18.0);
  }

  float upperLight = smoothstep(-6.0, 6.5, vWorldPosition.y);

  vec3 col = mix(uBaseColor, uGlowColor, vGlow);
  col *= mix(0.20, uGlowStrength, vGlow) * flicker * mix(0.35, 1.0, upperLight);
  col = applyFog(col, vWorldPosition);

  gl_FragColor = vec4(col, alpha * 0.8);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
