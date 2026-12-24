/**
 * Pure GLSL ES 1.00 shader sources for `dsh-my-desktop` WebGL atmosphere worlds.
 *
 * Designed to compile identically on both `webgl2` and `webgl` contexts with
 * zero runtime version branching and zero third-party dependencies.
 */

/** Fullscreen-triangle vertex shader shared by all atmosphere fragment shaders. */
export const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

/**
 * World 1 (`glow` - Liquid Silk):
 * 2D Simplex Noise with two-stage domain warping, silk crease specular
 * highlights, dual light/dark optical tuning, interactive pointer parting,
 * up to 3 concurrent expanding click ripples, and triangular micro-dithering.
 */
export const LIQUID_SILK_FRAGMENT_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform float uIsDark;

uniform vec3 uBase1;
uniform vec3 uBase2;
uniform vec3 uBase3;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uColor4;
uniform vec3 uAccent;

uniform vec2 uPointer;
uniform float uPointerStrength;
uniform vec4 uRipples[3];

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;

  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));

  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;

  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm2(vec2 p) {
  float value = 0.0;
  float amp = 0.62;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  value += amp * snoise(p);
  p = rot * p * 1.92 + vec2(3.1, -1.7);
  amp *= 0.44;
  value += amp * snoise(p);
  return value;
}

void applyRipple(vec4 rip, vec2 p, vec2 aspectScale, inout vec2 warpOffset, inout float glow) {
  float age = rip.z;
  float active = rip.w;
  if (active < 0.5 || age < 0.0 || age > 1.85) {
    return;
  }
  vec2 rp = (rip.xy - 0.5) * aspectScale;
  vec2 delta = p - rp;
  float dist = length(delta);
  vec2 dir = delta / (dist + 0.0005);

  float radius = age * 0.82;
  float width = 0.085 + age * 0.08;
  float ringCoord = (dist - radius) / width;
  float env = exp(-ringCoord * ringCoord);
  float decay = 1.0 - smoothstep(0.0, 1.85, age);
  decay *= decay;

  float ring = sin((dist - radius) * 26.0) * env * decay;
  warpOffset += dir * ring * 0.145;
  glow += env * decay * (0.45 + 0.55 * max(cos((dist - radius) * 22.0), 0.0));
}

float interleavedGradientNoise(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

vec3 microDither(vec2 fragCoord) {
  float n1 = interleavedGradientNoise(fragCoord);
  float n2 = interleavedGradientNoise(fragCoord + vec2(17.13, 31.77));
  float tri = (n1 + n2) - 1.0;
  return vec3(tri * (1.5 / 255.0));
}

void main() {
  float rawAspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 aspectScale = vec2(clamp(rawAspect, 0.72, 2.25), 1.0) * 1.62;
  vec2 p = (vUv - 0.5) * aspectScale;

  // Interactive pointer parting + subtle swirl
  vec2 pointerGlowPos = (uPointer - 0.5) * aspectScale;
  vec2 pd = p - pointerGlowPos;
  float pDistSq = dot(pd, pd);
  float pFalloff = exp(-pDistSq * 2.35) * uPointerStrength;
  vec2 pDir = pd / (sqrt(pDistSq) + 0.001);
  vec2 pTan = vec2(-pDir.y, pDir.x);
  p += (pDir * 0.14 + pTan * 0.075) * pFalloff;

  // Concurrent click ripples (unrolled for strict GLSL ES 1.00 compatibility)
  vec2 rippleWarp = vec2(0.0);
  float rippleGlow = 0.0;
  applyRipple(uRipples[0], p, aspectScale, rippleWarp, rippleGlow);
  applyRipple(uRipples[1], p, aspectScale, rippleWarp, rippleGlow);
  applyRipple(uRipples[2], p, aspectScale, rippleWarp, rippleGlow);
  p += rippleWarp;

  float t = uTime * 0.135;

  // Two-stage domain warping for flowing liquid silk folds
  vec2 q = vec2(
    fbm2(p * 0.92 + vec2(t * 0.65, -t * 0.35)),
    fbm2(p * 0.92 + vec2(4.7, 1.9) + vec2(-t * 0.42, t * 0.58))
  );

  vec2 r = vec2(
    fbm2(p * 1.02 + 1.55 * q + vec2(1.7, 8.6) + vec2(t * 0.48, t * 0.24)),
    fbm2(p * 1.02 + 1.55 * q + vec2(7.9, 2.8) + vec2(-t * 0.30, -t * 0.44))
  );

  float field = fbm2(p * 0.88 + 1.48 * r + vec2(t * 0.22, -t * 0.19));

  // Normalize warp coordinates smoothly into [0..1]
  float qx = smoothstep(-0.78, 0.78, q.x);
  float qy = smoothstep(-0.78, 0.78, q.y);
  float rx = smoothstep(-0.82, 0.82, r.x);
  float ry = smoothstep(-0.82, 0.82, r.y);
  float fm = smoothstep(-0.75, 0.75, field);

  // Base ambient gradient canvas
  float baseMixA = clamp(vUv.x * 0.6 + vUv.y * 0.4 + (qx - 0.5) * 0.38, 0.0, 1.0);
  float baseMixB = clamp(length(vUv - vec2(0.5, 0.38)) * 0.92 + (ry - 0.5) * 0.32, 0.0, 1.0);
  vec3 baseCol = mix(uBase1, uBase2, smoothstep(0.05, 0.95, baseMixA));
  baseCol = mix(baseCol, uBase3, smoothstep(0.18, 0.96, baseMixB) * 0.72);

  // Silk ribbon blending across warped domain channels
  vec3 silk = mix(uColor1, uColor2, smoothstep(0.14, 0.86, rx));
  vec3 silkAlt = mix(uColor3, uColor4, smoothstep(0.12, 0.88, ry));
  vec3 chroma = mix(silk, silkAlt, smoothstep(0.16, 0.84, qy * 0.65 + fm * 0.35));

  // Flowing ribbon density masks
  float ribbonA = smoothstep(0.12, 0.88, 0.5 + 0.5 * sin(field * 4.4 + r.x * 2.5 - q.y * 1.4));
  float ribbonB = smoothstep(0.24, 0.94, 0.5 + 0.5 * cos(r.y * 3.9 - q.x * 2.2 + field * 2.1));

  // Silk crease specular highlight along sharp domain fold ridges
  float fold = 1.0 - abs(field * 1.15 - (r.x - r.y) * 0.42);
  float ridgeA = pow(max(smoothstep(0.38, 0.98, fold), 0.0), 3.1);
  float ridgeB = pow(max(smoothstep(0.46, 0.99, 1.0 - abs(r.x - q.y)), 0.0), 4.0);
  float specular = ridgeA * 0.68 + ridgeB * 0.38;

  // Gentle depth modulation for velvet fold troughs
  float trough = smoothstep(-0.62, 0.68, r.y * 0.65 + q.x * 0.35);

  // Compose light-mode pearlescent silk vs dark-mode velvety luminous silk
  float lightBlend = mix(0.26, 0.66, ribbonA * 0.62 + ribbonB * 0.38);
  vec3 lightCol = mix(baseCol, chroma, lightBlend);
  lightCol = mix(lightCol, uBase1 * 0.98 + vec3(0.02), (1.0 - trough) * 0.22);
  vec3 lightHighlight = mix(uAccent, vec3(1.0), 0.78);
  lightCol = mix(lightCol, lightHighlight, specular * 0.36);

  float darkBlend = mix(0.14, 0.78, ribbonA * 0.64 + ribbonB * 0.36) * (0.68 + 0.32 * trough);
  vec3 darkCol = mix(baseCol, chroma, darkBlend);
  darkCol += chroma * ridgeA * 0.20;
  vec3 darkHighlight = mix(uAccent, vec3(1.0), 0.48);
  darkCol += darkHighlight * specular * 0.22;

  vec3 color = mix(lightCol, darkCol, uIsDark);

  // Soft luminous rim glow around the pointer
  float rimBand = smoothstep(0.08, 0.36, sqrt(pDistSq)) * pFalloff;
  vec3 pointerTint = mix(mix(uAccent, vec3(1.0), 0.62), mix(uAccent, vec3(1.0), 0.36), uIsDark);
  float pointerGain = mix(0.18, 0.24, uIsDark);
  color += pointerTint * (rimBand * 0.75 + pFalloff * 0.38) * pointerGain;

  // Expanding ripple silk crest highlight
  vec3 rippleTint = mix(mix(uAccent, vec3(1.0), 0.72), mix(uAccent, vec3(1.0), 0.46), uIsDark);
  color += rippleTint * rippleGlow * mix(0.20, 0.30, uIsDark);

  // Subtle corner framing vignette (stronger in dark mode for velvety depth)
  float edge = dot(vUv - 0.5, vUv - 0.5);
  color *= 1.0 - edge * mix(0.055, 0.32, uIsDark);

  // Eliminate 8-bit banding via triangular micro-dithering
  color += microDither(gl_FragCoord.xy);
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`

/**
 * World 4 (`caustics` - Liquid Caustics):
 * 4-iteration optical wave interference caustics with RGB chromatic dispersion,
 * dual light/dark glass-pool tuning, water-lens pointer magnification,
 * up to 3 concurrent concentric click ripples, and triangular micro-dithering.
 */
export const LIQUID_CAUSTICS_FRAGMENT_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform float uIsDark;

uniform vec3 uBase1;
uniform vec3 uBase2;
uniform vec3 uBase3;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uColor4;
uniform vec3 uAccent;

uniform vec2 uPointer;
uniform float uPointerStrength;
uniform vec4 uRipples[3];

float causticsPattern(vec2 p, float t) {
  vec2 i = p * 2.05;
  float acc = 0.0;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);

  for (int n = 0; n < 4; n++) {
    float fn = float(n);
    float ts = t * (0.48 - 0.062 * fn) + fn * 1.73;
    i = rot * i;
    vec2 shift = vec2(
      cos(ts - i.x * 1.06 + sin(i.y * 0.84 + ts * 0.58)) + sin(ts * 0.91 + i.y * 1.12),
      sin(ts * 1.04 - i.y * 1.05 + cos(i.x * 0.81 - ts * 0.52)) + cos(ts * 0.86 + i.x * 1.09)
    );
    i += shift * 0.68;

    float wave = abs(sin(i.x + ts * 0.68) * cos(i.y - ts * 0.62));
    float filament = pow(max(1.0 - wave, 0.0), 3.35);
    acc += filament;
  }

  return acc * 0.25;
}

void applyWaterRipple(
  vec4 rip,
  vec2 p,
  vec2 aspectScale,
  inout vec2 warpOffset,
  inout vec2 normalBias,
  inout float crestGlow
) {
  float age = rip.z;
  float active = rip.w;
  if (active < 0.5 || age < 0.0 || age > 1.9) {
    return;
  }
  vec2 rp = (rip.xy - 0.5) * aspectScale;
  vec2 delta = p - rp;
  float dist = length(delta);
  vec2 dir = delta / (dist + 0.0005);

  float radius = age * 0.78;
  float width = 0.075 + age * 0.075;
  float ringCoord = (dist - radius) / width;
  float env = exp(-ringCoord * ringCoord);
  float decay = 1.0 - smoothstep(0.0, 1.9, age);
  decay *= decay;

  float phase = (dist - radius) * 32.0;
  float wave = sin(phase) * env * decay;
  float grad = cos(phase) * env * decay;

  warpOffset += dir * wave * 0.13;
  normalBias += dir * grad * 0.018;
  crestGlow += max(grad, 0.0) * 0.65 + env * decay * 0.35;
}

float interleavedGradientNoise(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

vec3 microDither(vec2 fragCoord) {
  float n1 = interleavedGradientNoise(fragCoord);
  float n2 = interleavedGradientNoise(fragCoord + vec2(17.13, 31.77));
  float tri = (n1 + n2) - 1.0;
  return vec3(tri * (1.5 / 255.0));
}

void main() {
  float rawAspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 aspectScale = vec2(clamp(rawAspect, 0.72, 2.25), 1.0) * 1.48;
  vec2 p = (vUv - 0.5) * aspectScale;

  // Gentle water-lens magnification / refraction around pointer
  vec2 pp = (uPointer - 0.5) * aspectScale;
  vec2 pd = p - pp;
  float pDistSq = dot(pd, pd);
  float lensEnv = exp(-pDistSq * 3.1) * uPointerStrength;
  vec2 pDir = pd / (sqrt(pDistSq) + 0.001);
  p -= pd * lensEnv * 0.24;

  // Concurrent concentric click ripples (unrolled for strict GLSL ES 1.00)
  vec2 rippleWarp = vec2(0.0);
  vec2 rippleNormal = vec2(0.0);
  float rippleGlow = 0.0;
  applyWaterRipple(uRipples[0], p, aspectScale, rippleWarp, rippleNormal, rippleGlow);
  applyWaterRipple(uRipples[1], p, aspectScale, rippleWarp, rippleNormal, rippleGlow);
  applyWaterRipple(uRipples[2], p, aspectScale, rippleWarp, rippleNormal, rippleGlow);
  p += rippleWarp;

  float t = uTime * 0.42;

  // Slow organic subsurface drift for background color pools
  vec2 flow = p + vec2(sin(t * 0.35 + p.y * 0.9), cos(t * 0.31 - p.x * 0.85)) * 0.22;
  float poolA = smoothstep(-0.75, 0.85, sin(flow.x * 1.45 + t * 0.28) * cos(flow.y * 1.25 - t * 0.22));
  float poolB = smoothstep(-0.75, 0.85, cos(flow.x * 1.15 - t * 0.24 + flow.y * 1.35));

  // Subsurface depth gradient
  float depth = clamp(1.0 - vUv.y * 0.72 + (vUv.x - 0.5) * 0.18, 0.0, 1.0);
  vec3 baseCol = mix(uBase1, uBase2, smoothstep(0.0, 0.88, depth));
  baseCol = mix(baseCol, uBase3, smoothstep(0.25, 1.0, length(vUv - vec2(0.5, 0.28))) * 0.65);

  vec3 waterTint = mix(mix(uColor1, uColor2, poolA), mix(uColor3, uColor4, poolB), 0.5 + 0.5 * sin(flow.y * 1.1 + t * 0.18));

  // Chromatic dispersion sampling offsets (stronger toward glass edges & ripples)
  vec2 fromCenter = vUv - 0.5;
  float edgeAmount = length(fromCenter);
  vec2 radialDir = fromCenter / (edgeAmount + 0.001);
  vec2 disp = radialDir * (0.009 + edgeAmount * 0.017) + pDir * lensEnv * 0.016 + rippleNormal;

  // 4-iteration optical caustics wave interference per RGB channel
  float cR = causticsPattern(p + disp, t);
  float cG = causticsPattern(p, t);
  float cB = causticsPattern(p - disp, t);
  vec3 cRaw = vec3(cR, cG, cB);

  // Separate silky wide light halos from crisp glistening caustic filaments
  vec3 halos = smoothstep(vec3(0.24), vec3(0.86), cRaw);
  vec3 filaments = pow(max(cRaw, vec3(0.0)), vec3(2.85));

  // Light mode: sunlit crystal glass / shallow pool keeping labels legible
  vec3 lightCol = mix(baseCol, waterTint, 0.22 + 0.20 * halos.g);
  vec3 lightPrism = mix(waterTint, vec3(1.0), 0.68);
  lightCol += lightPrism * halos * 0.24;
  // Prismatic iridescent ribbons tinted by separated RGB channels
  vec3 lightFilamentColor = mix(vec3(0.95, 0.99, 1.0), lightPrism, 0.35) + (cRaw - vec3(cG)) * 1.45;
  lightCol += clamp(lightFilamentColor, 0.0, 1.4) * filaments * 0.58;

  // Dark mode: deep liquid-glass pool with glowing lunar caustic light nets
  vec3 darkCol = mix(baseCol, waterTint, 0.20 + 0.28 * poolA);
  vec3 darkHaloTint = mix(uColor1, uColor3, 0.5 + 0.5 * halos.g);
  darkCol += darkHaloTint * halos * 0.36;
  vec3 darkCoreTint = mix(mix(uAccent, uColor3, 0.45), vec3(0.92, 0.98, 1.0), 0.58);
  darkCol += darkCoreTint * filaments * 0.78;
  // Highlight chromatic prism shimmer along caustic edges
  vec3 prismEdge = (cRaw - vec3(cG)) * 2.15;
  darkCol += max(prismEdge, vec3(-0.08)) * (0.28 + filaments * 0.72);

  vec3 color = mix(lightCol, darkCol, uIsDark);

  // Subtle top sunlight / moonlight caustic wash
  float zenith = smoothstep(1.05, 0.05, length((vUv - vec2(0.5, 0.92)) * vec2(0.85, 1.15)));
  vec3 zenithTint = mix(mix(uColor1, vec3(1.0), 0.65), mix(uColor1, uAccent, 0.4), uIsDark);
  color += zenithTint * zenith * mix(0.11, 0.14, uIsDark);

  // Pointer water-lens brightening
  vec3 lensTint = mix(vec3(1.0), mix(uAccent, vec3(1.0), 0.55), uIsDark);
  color += lensTint * (lensEnv * (0.10 + 0.26 * filaments.g));

  // Concentric ripple shimmer
  vec3 rippleTint = mix(mix(uAccent, vec3(1.0), 0.76), mix(uColor1, vec3(1.0), 0.52), uIsDark);
  color += rippleTint * rippleGlow * mix(0.20, 0.34, uIsDark);

  // Soft depth vignette
  float edge = dot(fromCenter, fromCenter);
  color *= 1.0 - edge * mix(0.05, 0.34, uIsDark);

  // Eliminate 8-bit banding via triangular micro-dithering
  color += microDither(gl_FragCoord.xy);
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`
