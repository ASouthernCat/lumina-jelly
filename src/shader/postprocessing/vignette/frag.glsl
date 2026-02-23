uniform sampler2D tDiffuse;
uniform float uStrength;
uniform float uRadius;
uniform float uSoftness;
uniform vec3 uTint;

varying vec2 vUv;

void main() {
  vec4 color = texture2D(tDiffuse, vUv);
  vec2 p = vUv - 0.5;
  float d = length(p);
  float v = smoothstep(uRadius, uRadius + uSoftness, d);
  vec3 darkened = mix(color.rgb, color.rgb * uTint, v * uStrength);
  gl_FragColor = vec4(darkened, color.a);
}
