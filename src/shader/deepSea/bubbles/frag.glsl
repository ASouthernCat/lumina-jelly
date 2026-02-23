uniform vec3 uBubbleColor;
uniform float uBubbleOpacity;
uniform float uBubbleIntensity;
uniform float uTime;
uniform float uBubbleCenterY;
uniform float uRegionRadiusXZ;
uniform float uRegionHalfHeight;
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

  float outer = smoothstep(1.0, 0.78, r);
  float inner = smoothstep(0.62, 0.42, r);
  float ring = clamp(outer - inner, 0.0, 1.0);

  vec2 hlUv = uv - vec2(-0.28, 0.28);
  float hl = smoothstep(0.55, 0.0, length(hlUv));

  float shimmer = 0.85 + 0.15 * sin(uTime * (0.7 + vSeed * 0.6) + vSeed * 19.0);

  float regionXZ = smoothstep(uRegionRadiusXZ, 0.0, length(vWorldPosition.xz));
  float regionY = smoothstep(uRegionHalfHeight, 0.0, abs(vWorldPosition.y - uBubbleCenterY));
  float region = regionXZ * regionY;
  float boost = 1.0 + region * 0.9;

  vec3 col = uBubbleColor * (0.65 * ring + 0.95 * hl * ring) * shimmer * uBubbleIntensity * boost;
  col = applyFog(col, vWorldPosition);

  float alpha = (ring + hl * 0.75) * uBubbleOpacity * mix(1.0, 1.35, region);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
