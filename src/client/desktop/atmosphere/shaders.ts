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
 * World 1 (`glow` - Prism Sanctuary / 琉璃穹光):
 * Pure analytic optical shader featuring 4 macro layers: a tranquil
 * atmospheric chamber with two wide breathing ambient pools and three
 * colossal hand-blown translucent glass domes with feathered 3-band spectral
 * prism bevels and silky grazing sheen. Zero procedural noise, zero domain
 * warping, zero concentric rings — quiet depth-stratified pointer parallax,
 * up to 3 soft single-crest Gaussian click breath pulses, dual light/dark
 * tone mapping, and triangular micro-dithering.
 */
export const PRISM_SANCTUARY_FRAGMENT_SRC = `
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

void evalGlassArc(
  vec2 p,
  vec2 center,
  vec2 radii,
  float radius,
  float phase,
  out float dist,
  out vec2 normal
) {
  vec2 rel = (p - center) / radii;
  float rLen = length(rel);
  float safeLen = max(rLen, 0.0001);
  vec2 dir = rel / safeLen;

  // Smooth 2nd-order angular modulation via double-angle identities (zero atan seam)
  float sin2 = 2.0 * dir.x * dir.y;
  float cos2 = dir.x * dir.x - dir.y * dir.y;
  float organic = 0.024 * (sin2 * cos(phase) + cos2 * sin(phase));

  float meanScale = 0.5 * (radii.x + radii.y);
  dist = (rLen - radius * (1.0 + organic)) * meanScale;
  normal = normalize(dir / radii + vec2(0.00001, 0.0));
}

void applyBreathPulse(vec4 rip, vec2 p, vec2 aspectVec, inout float glow) {
  float age = rip.z;
  float active = rip.w;
  if (active < 0.5 || age < 0.0 || age > 1.85) {
    return;
  }
  vec2 rp = (rip.xy - 0.5) * aspectVec;
  float dist = length(p - rp);

  float radius = age * 0.42;
  float width = 0.18 + age * 0.16;
  float fadeIn = smoothstep(0.0, 0.22, age);
  float fadeOut = 1.0 - smoothstep(0.25, 1.85, age);
  float env = fadeIn * fadeOut * fadeOut;

  float crestCoord = (dist - radius) / width;
  float bell = exp(-crestCoord * crestCoord);
  float core = 0.35 * exp(-(dist * dist) / (0.12 + age * 0.22));
  glow += (bell + core) * env;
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

void shadeGlassArc(
  float d,
  vec2 n,
  vec2 lightDir,
  vec3 colA,
  vec3 colB,
  vec3 colC,
  float arcWeight,
  float bodyStrength,
  inout vec3 lightCol,
  inout vec3 darkCol
) {
  // Clean silky anti-aliased optical boundary (solid curved glass sheet, not a fuzzy tube)
  float glassMask = smoothstep(0.013, -0.013, d);
  float innerDist = max(-d, 0.0);
  float outerDist = max(d, 0.0);

  // Asymmetric volumetric thickness strictly INSIDE the curved glass dome
  float innerFresnel = glassMask * exp(-innerDist / 0.135);
  float innerDeep = glassMask * exp(-innerDist / 0.36);
  float innerBody = glassMask * (0.30 + 0.70 * exp(-innerDist / 0.44));

  // Whisper-soft outer scatter (floating-glass elevation shadow in light, halo in dark)
  float outerScatter = (1.0 - glassMask) * exp(-outerDist / 0.075);
  float outerEdgeShadow = (1.0 - glassMask) * exp(-outerDist / 0.028);

  // Grazing illumination & rim tangent for azimuthal spectral prism dispersion
  vec2 tang = vec2(-lightDir.y, lightDir.x);
  float ndl = dot(n, lightDir);
  float az = clamp(dot(n, tang) * 0.5 + 0.5, 0.0, 1.0);
  float grazing = pow(max(ndl * 0.5 + 0.5, 0.0001), 1.6);
  float rimWeight = mix(0.32, 1.0, grazing);

  // Smooth azimuthal hue sweep along the glass rim: colA -> colB -> colC
  vec3 azCol = mix(
    mix(colA, colB, smoothstep(0.06, 0.54, az)),
    colC,
    smoothstep(0.46, 0.94, az)
  );

  // Translucent glass body color gradient (shows natural layering where domes overlap)
  vec3 bodyTint = mix(mix(colA, colB, 0.38 + 0.42 * az), colC, smoothstep(0.60, 1.0, az) * 0.34);

  // Tight asymmetric inner-to-rim dispersion bands (normalized so hues never wash to flat white)
  float dInBand = (d + 0.027) / 0.028;
  float dMidBand = (d + 0.009) / 0.020;
  float dOutBand = (d - 0.006) / 0.018;
  float bandIn = exp(-dInBand * dInBand) * glassMask;
  float bandMid = exp(-dMidBand * dMidBand);
  float bandOut = exp(-dOutBand * dOutBand);
  float totalBand = max(bandIn + bandMid + bandOut, 0.0001);
  vec3 prismHue = (
    mix(colA, azCol, 0.20) * bandOut +
    azCol * bandMid * 1.15 +
    mix(colC, azCol, 0.20) * bandIn
  ) / totalBand;
  float bandEnv = clamp(bandOut * 0.44 + bandMid * 0.64 + bandIn * 0.50, 0.0, 1.0);

  // Jewel-like crisp crystal edge highlight + silky inner bevel sheen
  float dCrisp = d / 0.0085;
  float crispRim = exp(-dCrisp * dCrisp);
  float dBevel = (d + 0.016) / 0.032;
  float silkyBevel = exp(-dBevel * dBevel) * glassMask;
  float specFront = pow(max(ndl, 0.0001), 2.1);
  float specBack = pow(max(-ndl, 0.0001), 2.6) * 0.40;
  float specGain = mix(0.36, 1.0, clamp(specFront + specBack, 0.0, 1.0));

  // ── Light mode: floating translucent porcelain-opal crystal (zero muddy gray stripes) ──
  // Whisper-soft outer elevation shadow gives crisp floating glass depth behind dark labels
  vec3 shadowTarget = mix(lightCol * 0.915, lightCol * 0.955, 0.35);
  lightCol = mix(lightCol, shadowTarget, (outerScatter * 0.42 + outerEdgeShadow * 0.30) * arcWeight);

  // Airy pastel glass body tint strictly inside the lens + luminous bevel lift
  float lightTintAmt = (innerBody * 0.095 + innerFresnel * 0.165) * bodyStrength;
  vec3 lightBodyTint = mix(bodyTint, vec3(1.0), 0.18);
  lightCol = mix(lightCol, lightBodyTint, lightTintAmt);
  // Subtle translucent glass inner brightness near the curved bevel
  lightCol = mix(lightCol, mix(prismHue, vec3(1.0), 0.58), innerFresnel * 0.22 * rimWeight * arcWeight);

  // Delicate pastel iridescent inner dispersion (never darker than porcelain canvas)
  vec3 lightPrism = mix(prismHue, vec3(1.0), 0.34);
  lightCol = mix(lightCol, max(lightCol, lightPrism), bandEnv * arcWeight * rimWeight * 0.48);
  // Luminous opal-white crystal rim highlight (always crisply brighter than background)
  vec3 lightRimTint = mix(prismHue, vec3(1.0), 0.80);
  lightCol = mix(lightCol, lightRimTint, (crispRim * 0.84 + silkyBevel * 0.34) * arcWeight * specGain);

  // ── Dark mode: deep sapphire-quartz curved dome with iridescent opal prism bevel ──
  // Delicate outer atmospheric halo glow
  darkCol += mix(prismHue, colA, 0.28) * outerScatter * 0.105 * arcWeight * rimWeight;

  // Volumetric translucent glass interior with clear layering on overlap
  float darkBodyAlpha = (innerBody * 0.105 + innerDeep * 0.075 + innerFresnel * 0.185) * bodyStrength;
  vec3 darkBodyLayer = darkCol * 0.78 + bodyTint * 0.34;
  darkCol = mix(darkCol, darkBodyLayer, darkBodyAlpha);
  darkCol += bodyTint * innerFresnel * 0.165 * arcWeight * rimWeight;

  // Luminous feathered spectral prism dispersion sweeping along the curved bevel
  vec3 darkPrism = mix(prismHue, vec3(1.0), 0.22);
  darkCol += darkPrism * bandEnv * arcWeight * rimWeight * 0.34;

  // Silky inner bevel sheen + crisp jewel-like crystal rim glint
  darkCol += mix(azCol, vec3(1.0), 0.40) * silkyBevel * arcWeight * specGain * 0.22;
  darkCol += mix(azCol, vec3(1.0), 0.72) * crispRim * arcWeight * specGain * 0.48;
}

void main() {
  float aspect = clamp(uResolution.x / max(uResolution.y, 1.0), 0.72, 2.35);
  vec2 aspectVec = vec2(aspect, 1.0);
  vec2 p = (vUv - 0.5) * aspectVec;

  // Quiet breathing clock (uTime initializes at 12.5 for asymmetric frame 0)
  float t = uTime * 0.28;

  // Quiet depth-stratified spatial parallax (zero swirling, warping, or chasing)
  vec2 ptr = (uPointer - 0.5) * uPointerStrength;
  vec2 pAmb = p + ptr * 0.014;
  vec2 lightDir = normalize(
    vec2(-0.55 + sin(t * 0.46) * 0.22, 0.83 + cos(t * 0.38) * 0.12) + ptr * 0.18
  );

  // ── Layer 0: Atmospheric chamber preserving serene center negative space ──
  float diag = clamp(
    (vUv.x * 0.58 + (1.0 - vUv.y) * 0.42) + sin(t * 0.52) * 0.09 + (ptr.x - ptr.y) * 0.04,
    0.0,
    1.0
  );
  vec2 radCenter = vec2(0.48 + cos(t * 0.43) * 0.10, 0.54 + sin(t * 0.39) * 0.08);
  float radial = clamp(length((vUv - radCenter) * vec2(0.95, 1.08)), 0.0, 1.0);
  vec3 baseCol = mix(uBase1, uBase2, smoothstep(0.06, 0.94, diag));
  baseCol = mix(baseCol, uBase3, smoothstep(0.24, 0.98, radial) * 0.68);

  // Three ultra-soft, wide slowly gliding ambient color pools
  vec2 pool1Pos = vec2(-0.34 * aspect + sin(t * 0.62) * 0.22 * aspect, 0.28 + cos(t * 0.48) * 0.16);
  vec2 pool2Pos = vec2(0.36 * aspect + cos(t * 0.54 + 0.8) * 0.24 * aspect, -0.26 + sin(t * 0.59 + 0.4) * 0.17);
  vec2 pool3Pos = vec2(sin(t * 0.41 + 2.1) * 0.34 * aspect, cos(t * 0.37 + 1.4) * 0.22);
  float dPool1 = length((pAmb - pool1Pos) * vec2(0.76, 1.05));
  float dPool2 = length((pAmb - pool2Pos) * vec2(0.74, 1.02));
  float dPool3 = length((pAmb - pool3Pos) * vec2(0.82, 1.06));
  float pool1 = exp(-dPool1 * dPool1 * 1.35) * (0.88 + 0.12 * sin(t * 0.71));
  float pool2 = exp(-dPool2 * dPool2 * 1.30) * (0.88 + 0.12 * cos(t * 0.63 + 1.1));
  float pool3 = exp(-dPool3 * dPool3 * 1.45) * (0.88 + 0.12 * sin(t * 0.57 + 2.3));

  vec3 lightCol = baseCol;
  lightCol = mix(lightCol, mix(uColor1, uColor4, 0.45), pool1 * 0.16);
  lightCol = mix(lightCol, mix(uColor2, uColor3, 0.35), pool2 * 0.15);
  lightCol = mix(lightCol, mix(uColor4, uColor3, 0.42), pool3 * 0.11);

  vec3 darkCol = baseCol;
  darkCol += mix(uColor1, uColor4, 0.48) * pool1 * 0.24;
  darkCol += mix(uColor2, uColor3, 0.30) * pool2 * 0.21;
  darkCol += mix(uColor4, uAccent, 0.38) * pool3 * 0.15;

  // ── Layer 1: Far Upper-Left Glass Vault ──
  vec2 c1 = vec2(-0.38 * aspect, 0.48)
    + vec2(sin(t * 0.55) * 0.075 * aspect, cos(t * 0.47) * 0.055)
    + ptr * 0.022;
  float r1 = 0.84 + sin(t * 0.61) * 0.024;
  float d1;
  vec2 n1;
  evalGlassArc(p, c1, vec2(1.12, 0.88), r1, t * 0.72 + 0.85, d1, n1);
  shadeGlassArc(d1, n1, lightDir, uColor1, uColor4, uColor2, 0.78, 0.88, lightCol, darkCol);

  // ── Layer 2: Hero Lower-Right Translucent Prism Dome ──
  vec2 c2 = vec2(0.34 * aspect, -0.44)
    + vec2(cos(t * 0.49 + 0.6) * 0.082 * aspect, sin(t * 0.57) * 0.058)
    + ptr * 0.042;
  float r2 = 0.88 + cos(t * 0.53) * 0.026;
  float d2;
  vec2 n2;
  evalGlassArc(p, c2, vec2(1.10, 0.90), r2, -t * 0.64 + 2.15, d2, n2);
  shadeGlassArc(d2, n2, lightDir, uColor1, uColor2, uColor3, 1.0, 1.0, lightCol, darkCol);

  // ── Layer 3: Near Upper-Right Crystal Veil ──
  vec2 c3 = vec2(0.50 * aspect, 0.44)
    + vec2(sin(t * 0.63 + 1.4) * 0.088 * aspect, cos(t * 0.44 + 0.5) * 0.062)
    + ptr * 0.068;
  float r3 = 0.72 + sin(t * 0.68 + 1.2) * 0.022;
  float d3;
  vec2 n3;
  evalGlassArc(p, c3, vec2(1.06, 0.90), r3, t * 0.69 + 4.10, d3, n3);
  shadeGlassArc(d3, n3, lightDir, uColor2, uColor3, uAccent, 0.82, 0.82, lightCol, darkCol);

  // Soft-knee luminance compression above ~0.68 in dark mode so #f3f4f6 labels stay razor-sharp
  float darkLuma = dot(darkCol, vec3(0.2126, 0.7152, 0.0722));
  if (darkLuma > 0.68) {
    float over = darkLuma - 0.68;
    float compressed = 0.68 + over / (1.0 + over * 2.8);
    darkCol *= compressed / max(darkLuma, 0.0001);
  }

  vec3 color = mix(lightCol, darkCol, uIsDark);

  // Soft single-crest Gaussian luminous click breath pulse (unrolled for GLSL ES 1.00)
  float pulseGlow = 0.0;
  applyBreathPulse(uRipples[0], p, aspectVec, pulseGlow);
  applyBreathPulse(uRipples[1], p, aspectVec, pulseGlow);
  applyBreathPulse(uRipples[2], p, aspectVec, pulseGlow);
  float cappedPulse = min(pulseGlow, 1.0) * mix(0.11, 0.15, uIsDark);
  vec3 pulseTint = mix(
    mix(mix(uColor1, uAccent, 0.5), vec3(1.0), 0.52),
    mix(mix(uColor1, uAccent, 0.5), vec3(1.0), 0.38),
    uIsDark
  );
  color += pulseTint * cappedPulse;

  // Dual-mode edge framing (airy porcelain in light, velvety sapphire depth in dark)
  float edge = dot(vUv - 0.5, vUv - 0.5);
  color *= 1.0 - edge * mix(0.045, 0.28, uIsDark);

  // Eliminate 8-bit banding via triangular micro-dithering
  color += microDither(gl_FragCoord.xy);
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`

/** Backward-compatible alias for `PRISM_SANCTUARY_FRAGMENT_SRC`. */
export const LIQUID_SILK_FRAGMENT_SRC = PRISM_SANCTUARY_FRAGMENT_SRC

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
