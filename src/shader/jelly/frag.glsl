uniform float uTime;
uniform sampler2D uTexture;
uniform float uCausticsIntensity;
uniform float uCausticsScale;
uniform float uCausticsSpeed;
uniform vec3 uCausticsTint;
uniform float uCausticsLumaMin;
uniform float uCausticsLumaMax;
uniform vec3 uCausticsLightDir;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uVisibilityCenter;
uniform float uVisibilityRadius;
uniform float uVisibilityFalloff;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;

const mat2 myt = mat2(.12121212, .13131313, -.13131313, .12121212);
const vec2 mys = vec2(1e4, 1e6);

vec2 rhash(vec2 uv) {
  uv *= myt;
  uv *= mys;
  return fract(fract(uv / mys) * uv);
}

vec3 hash(vec3 p) {
  return fract(
      sin(vec3(dot(p, vec3(1.0, 57.0, 113.0)), dot(p, vec3(57.0, 113.0, 1.0)),
               dot(p, vec3(113.0, 1.0, 57.0)))) *
      43758.5453);
}

vec3 voronoi3d(const in vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);

  float id = 0.0;
  vec2 res = vec2(100.0);
  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 b = vec3(float(i), float(j), float(k));
        vec3 r = vec3(b) - f + hash(p + b);
        float d = dot(r, r);

        float cond = max(sign(res.x - d), 0.0);
        float nCond = 1.0 - cond;

        float cond2 = nCond * max(sign(res.y - d), 0.0);
        float nCond2 = 1.0 - cond2;

        id = (dot(p + b, vec3(1.0, 57.0, 113.0)) * cond) + (id * nCond);
        res = vec2(d, res.x) * cond + res * nCond;

        res.y = cond2 * d + nCond2 * res.y;
      }
    }
  }

  return vec3(sqrt(res), abs(id));
}

vec3 getNoise(vec3 pos) {
  float scale = uCausticsScale;
  vec3 noiseScale = vec3(scale, 0.6 * scale, scale);
  float t = (uTime * uCausticsSpeed);
  float offset = 0.09;

  vec3 coords = pos + vec3(t * 0.5, t, 0.0);
  vec3 n1 = vec3(
    voronoi3d((coords + vec3(offset, 0.0, 0.0)) * noiseScale).x,
    voronoi3d((coords + vec3(0.0, offset, 0.0)) * noiseScale).x,
    voronoi3d((coords + vec3(0.0, 0.0, offset)) * noiseScale).x
  );

  vec3 n = pow(n1, vec3(3.0));
  return clamp(n, 0.0, 1.0);
}

float getLuma(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}

vec3 applyFog(vec3 color, vec3 worldPos) {
  float viewDist = length(cameraPosition - worldPos);
  float baseFog = 1.0 - exp(-uFogDensity * viewDist);
  float local = smoothstep(uVisibilityRadius, uVisibilityRadius + uVisibilityFalloff, length(worldPos - uVisibilityCenter));
  float fogFactor = clamp(baseFog * local, 0.0, 1.0);
  return mix(color, uFogColor, fogFactor);
}

void main() {
    vec3 baseColor = vec3(0.05, 0.18, 0.42);
    
    vec4 textureColor = texture2D(uTexture, vUv);
    
    vec3 viewDir = normalize(-vViewPosition);
    vec3 normal = normalize(vNormal);

    float ndv = clamp(dot(normal, viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.2);

    vec3 fresnelColor = vec3(0.6, 0.8, 1.0);

    float breathe = (sin(uTime * 0.8) + 1.0) * 0.5;
    
    float pattern = sin(vPosition.y * 10.0 + uTime) * 0.5 + 0.5;
    pattern *= sin(vPosition.x * 10.0) * 0.5 + 0.5;
    
    float glowStrength = 0.5 + breathe * 0.5;
    glowStrength *= (0.8 + pattern * 0.2);

    vec3 colorWithTexture = baseColor + textureColor.rgb * 0.25;

    vec3 finalColor = mix(colorWithTexture, fresnelColor, fresnel);
    finalColor += baseColor * glowStrength * 0.3;

    float alpha = 0.55 + fresnel * 0.35;
    alpha += textureColor.a * 0.12;

    vec3 causticsNormal = normalize(vWorldNormal);
    float ndl = clamp(dot(causticsNormal, normalize(-uCausticsLightDir)), 0.0, 1.0);
    vec3 n = getNoise(vWorldPosition);
    float caustics = (n.x + n.y + n.z) / 3.0;
    float luma = getLuma(finalColor);
    luma = smoothstep(uCausticsLumaMin, uCausticsLumaMax, luma);
    finalColor += uCausticsTint * (caustics * ndl * luma * uCausticsIntensity);

    finalColor = applyFog(finalColor, vWorldPosition);

    gl_FragColor = vec4(finalColor, alpha);
    
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
