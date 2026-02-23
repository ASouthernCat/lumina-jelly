uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uStrength;
uniform float uRadius;

varying vec2 vUv;

vec3 sampleBlur(vec2 uv, vec2 dir) {
  vec2 texel = dir * (uRadius / uResolution);
  vec3 c = texture2D(tDiffuse, uv).rgb * 0.204164;
  c += texture2D(tDiffuse, uv + texel * 1.4117647).rgb * 0.304005;
  c += texture2D(tDiffuse, uv - texel * 1.4117647).rgb * 0.304005;
  c += texture2D(tDiffuse, uv + texel * 3.2941176).rgb * 0.093913;
  c += texture2D(tDiffuse, uv - texel * 3.2941176).rgb * 0.093913;
  return c;
}

void main() {
  vec4 base = texture2D(tDiffuse, vUv);
  vec3 h = sampleBlur(vUv, vec2(1.0, 0.0));
  vec3 v = sampleBlur(vUv, vec2(0.0, 1.0));
  vec3 blurred = (h + v) * 0.5;
  vec3 outColor = mix(base.rgb, blurred, clamp(uStrength, 0.0, 1.0));
  gl_FragColor = vec4(outColor, base.a);
}
