import { FINISH_PRESETS, hexToRgb } from './colorScience';
import {
  DEFAULT_FULL_FACE_CONFIG,
  type FullFaceMakeupConfig,
  type LipstickConfig
} from './CosmeticRegistry';
import type { FaceAnalysisResult } from './FaceAnalyzer';

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 aPosition;
out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPhoto;
uniform sampler2D uPhotoBlur;
uniform sampler2D uMask;      // lip 4-channel mask
uniform sampler2D uFaceMask;  // R=foundation, G=blush, B=eyeshadow, A=brow

uniform vec2 uTexelSize;
uniform vec4 uLipBounds;  // normalized (minX, minY, width, height) of lip ROI
uniform vec3 uAmbientTint;
uniform vec2 uLightDir;
uniform float uBareLipMeanY;
uniform float uSceneExposure;
uniform float uSplitX;

// Foundation uniforms
uniform float uFoundEnabled;
uniform vec3 uFoundRgb;
uniform vec3 uSkinMeanRgb;
uniform float uFoundCov;
uniform float uFoundSmooth;
uniform float uFoundSatin;

// Blush uniforms
uniform float uBlushEnabled;
uniform vec3 uBlushRgb;
uniform float uBlushCov;
uniform float uBlushShimmer;

// Eyeshadow uniforms
uniform float uShadowEnabled;
uniform vec3 uShadowRgb;
uniform float uShadowCov;
uniform float uShadowShimmer;

// Brow uniforms
uniform float uBrowEnabled;
uniform vec3 uBrowRgb;
uniform float uBrowCov;

// Lipstick uniforms
uniform float uEnabled;
uniform vec3 uTargetRgb;
uniform float uCoverage;
uniform float uCreaseRetain;
uniform float uGlossStrength;
uniform float uSpecularPower;
uniform float uNativeSuppress;
uniform float uVelvetSheen;
uniform float uShimmer;
uniform float uAmbientMatch;
uniform int uStyleMode;
uniform int uFinishId;

// --- Perceptual sRGB <-> Linear <-> CIELAB (D65) ---
vec3 srgbToLinear(vec3 c) {
  vec3 cl = clamp(c, 0.0, 1.0);
  vec3 low = cl / 12.92;
  vec3 high = pow((cl + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), cl));
}

vec3 linearToSrgb(vec3 c) {
  vec3 cl = clamp(c, 0.0, 1.0);
  vec3 low = cl * 12.92;
  vec3 high = 1.055 * pow(cl, vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(vec3(0.0031308), cl));
}

float labF(float t) {
  return t > 0.008856 ? pow(t, 1.0 / 3.0) : 7.787 * t + 16.0 / 116.0;
}

float labInvF(float t) {
  float t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16.0 / 116.0) / 7.787;
}

vec3 rgbToLab(vec3 srgb) {
  vec3 lin = srgbToLinear(srgb);
  float x = (lin.r * 0.4124564 + lin.g * 0.3575761 + lin.b * 0.1804375) / 0.95047;
  float y = (lin.r * 0.2126729 + lin.g * 0.7151522 + lin.b * 0.0721750);
  float z = (lin.r * 0.0193339 + lin.g * 0.1191920 + lin.b * 0.9503041) / 1.08883;
  float fx = labF(x);
  float fy = labF(y);
  float fz = labF(z);
  return vec3(116.0 * fy - 16.0, 500.0 * (fx - fy), 200.0 * (fy - fz));
}

vec3 labToRgb(vec3 lab) {
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  float x = labInvF(fx) * 0.95047;
  float y = labInvF(fy);
  float z = labInvF(fz) * 1.08883;
  vec3 lin = vec3(
    x * 3.2404542 - y * 1.5371385 - z * 0.4985314,
    -x * 0.9692660 + y * 1.8760108 + z * 0.0415560,
    x * 0.0556434 - y * 0.2040259 + z * 1.0572252
  );
  return linearToSrgb(lin);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec4 photo = texture(uPhoto, vUv);
  if (vUv.x < uSplitX) {
    fragColor = vec4(photo.rgb, 1.0);
    return;
  }

  vec3 photoBlur = texture(uPhotoBlur, vUv).rgb;
  vec3 sensorGrain = photo.rgb - photoBlur;
  float yOrig = luma(photo.rgb);
  float yLow = luma(photoBlur);
  float yHigh = yOrig - yLow;

  vec3 workingRgb = photo.rgb;
  vec4 faceMask = texture(uFaceMask, vUv);

  // =========================================================================
  // LAYER 1: FOUNDATION (Lighting-preserving tone shift + pore preservation)
  // =========================================================================
  if (uFoundEnabled > 0.5 && faceMask.r > 0.005) {
    float fAlpha = faceMask.r * uFoundCov;
    vec3 skinLab = rgbToLab(photoBlur);
    vec3 meanSkinLab = rgbToLab(uSkinMeanRgb);
    vec3 targetFLab = rgbToLab(uFoundRgb);
    float calL = clamp(targetFLab.x * mix(1.0, uSceneExposure, 0.72), 18.0, 94.0);
    // Relative tone & undertone shift preserves colored scene rim lighting (e.g. blue/warm studio lights)
    float shiftL = (calL - meanSkinLab.x) * 0.42;
    float litL = clamp(skinLab.x + shiftL * fAlpha, 14.0, 94.0);
    vec2 shiftAB = (targetFLab.yz - meanSkinLab.yz) * 0.48;
    vec2 evenAB = skinLab.yz + shiftAB * fAlpha;
    vec3 evenRgb = labToRgb(vec3(litL, evenAB.x, evenAB.y));
    // Re-inject 68%-95% real pores & skin micro-grain so face never looks plastic
    float poreKeep = clamp(1.0 - uFoundSmooth * 0.36, 0.64, 0.96);
    vec3 foundRgb = clamp(evenRgb + sensorGrain * poreKeep, 0.0, 1.0);
    if (uFoundSatin > 0.1) {
      float sheen = smoothstep(0.55, 0.85, yLow) * 0.025 * uFoundSatin;
      foundRgb = clamp(foundRgb + vec3(sheen), 0.0, 1.0);
    }
    workingRgb = mix(workingRgb, foundRgb, faceMask.r);
  }

  // =========================================================================
  // LAYER 2: BLUSH / CONTOUR (Soft-light cheek tint + pore preservation)
  // =========================================================================
  if (uBlushEnabled > 0.5 && faceMask.g > 0.004) {
    float bCov = faceMask.g * uBlushCov;
    vec3 adaptedBlush = mix(uBlushRgb, clamp(uBlushRgb * uAmbientTint, 0.0, 1.0), 0.35);
    vec3 baseLab = rgbToLab(workingRgb);
    vec3 blushLab = rgbToLab(adaptedBlush);
    float calBlushL = clamp(blushLab.x * uSceneExposure, 14.0, 90.0);
    // Subtractive cheek absorption + soft LAB tint
    vec3 subBlush = linearToSrgb(srgbToLinear(workingRgb) * mix(vec3(1.0), clamp(srgbToLinear(adaptedBlush) * 1.15, 0.05, 1.0), bCov * 0.55));
    vec3 labBlush = labToRgb(vec3(mix(baseLab.x, min(baseLab.x + 5.0, calBlushL), bCov * 0.55), mix(baseLab.y, blushLab.y, bCov * 0.72), mix(baseLab.z, blushLab.z, bCov * 0.72)));
    vec3 blushRgb = mix(subBlush, labBlush, 0.55);
    if (uBlushShimmer > 0.1) {
      vec2 cell = floor(vUv / (uTexelSize * 2.1));
      float sp = smoothstep(0.968, 0.998, hash21(cell)) * faceMask.g * uBlushShimmer;
      blushRgb = clamp(blushRgb + vec3(1.0, 0.93, 0.86) * sp * 0.28, 0.0, 1.0);
    }
    workingRgb = mix(workingRgb, blushRgb, faceMask.g);
  }

  // =========================================================================
  // LAYER 3: EYESHADOW (Upper eyelid crease shadow + fine pearl shimmer)
  // =========================================================================
  if (uShadowEnabled > 0.5 && faceMask.b > 0.004) {
    float eCov = faceMask.b * uShadowCov;
    vec3 adaptedShadow = mix(uShadowRgb, clamp(uShadowRgb * uAmbientTint, 0.0, 1.0), 0.32);
    vec3 baseLab = rgbToLab(workingRgb);
    vec3 shLab = rgbToLab(adaptedShadow);
    float calShL = clamp(shLab.x * uSceneExposure, 6.0, 88.0);
    // Preserve eyelid crease shadows multiplicatively
    float creaseSh = clamp(yOrig / max(yLow, 0.08), 0.52, 1.35);
    float targetL = min(baseLab.x + 6.0, calShL * creaseSh);
    vec3 diffShadow = labToRgb(vec3(mix(baseLab.x, targetL, eCov * 0.75), mix(baseLab.y, shLab.y, eCov * 0.82), mix(baseLab.z, shLab.z, eCov * 0.82)));
    vec3 subShadow = linearToSrgb(srgbToLinear(workingRgb) * mix(vec3(1.0), clamp(srgbToLinear(adaptedShadow) * 1.12, 0.03, 1.0), eCov * 0.80));
    vec3 shadowRgb = clamp(mix(subShadow, diffShadow, 0.62) + sensorGrain * 0.45, 0.0, 1.0);
    if (uShadowShimmer > 0.1) {
      vec2 cell = floor(vUv / (uTexelSize * 1.7));
      float sp = smoothstep(0.955, 0.997, hash21(cell)) * faceMask.b * uShadowShimmer;
      shadowRgb = clamp(shadowRgb + mix(vec3(1.0, 0.94, 0.86), adaptedShadow + 0.4, 0.4) * sp * 0.55, 0.0, 1.0);
    }
    workingRgb = mix(workingRgb, shadowRgb, faceMask.b);
  }

  // =========================================================================
  // LAYER 4: EYEBROW (Hair-strand chromatic glazing + natural fiber contrast)
  // =========================================================================
  if (uBrowEnabled > 0.5 && faceMask.a > 0.004) {
    float brCov = faceMask.a * uBrowCov;
    vec3 baseLab = rgbToLab(workingRgb);
    vec3 browLab = rgbToLab(uBrowRgb);
    float calBrL = clamp(browLab.x * uSceneExposure, 8.0, 68.0);
    // Allow soft warm-brown/taupe brow tints on dark hairs without turning chalky,
    // while darkening sparse patches smoothly
    float targetBrL = calBrL > baseLab.x
      ? mix(baseLab.x, min(baseLab.x + 14.0, calBrL), 0.38)
      : mix(baseLab.x, calBrL * 1.04, 0.85);
    float hairL = mix(baseLab.x, targetBrL, brCov * 0.78);
    vec2 hairAB = mix(baseLab.yz, browLab.yz, brCov * 0.86);
    float fiberRatio = clamp(yOrig / max(yLow, 0.08), 0.58, 1.38);
    vec3 browRgb = clamp(
      labToRgb(vec3(hairL, hairAB.x, hairAB.y)) * mix(1.0, fiberRatio, 0.48) + sensorGrain * 0.65,
      0.0,
      1.0
    );
    workingRgb = mix(workingRgb, browRgb, faceMask.a);
  }

  // =========================================================================
  // LAYER 5: LIPSTICK (Optical Lip Shader v4 — True Hue CIELAB + Realistic Glass Gloss)
  // =========================================================================
  if (uEnabled < 0.5) {
    fragColor = vec4(clamp(workingRgb, 0.0, 1.0), 1.0);
    return;
  }

  vec4 mask = texture(uMask, vUv);
  float lipAlpha = mask.r;
  if (lipAlpha < 0.004) {
    fragColor = vec4(clamp(workingRgb, 0.0, 1.0), 1.0);
    return;
  }

  float lipRegion = mask.g;   // 1.0 = upper lip, 0.0 = lower lip
  float innerDepth = mask.b;  // 1.0 = inner parting line -> 0.0 = outer border
  float edgeDist = mask.a;    // 0.0 = outer border -> 1.0 = plump ridge center
  vec2 lipUv = clamp((vUv - uLipBounds.xy) / max(uLipBounds.zw, vec2(0.001)), 0.0, 1.0);

  float styleWeight = 1.0;
  if (uStyleMode == 1) {
    styleWeight = smoothstep(0.06, 0.86, innerDepth);
  } else if (uStyleMode == 2) {
    styleWeight = smoothstep(0.0, 0.45, lipAlpha) * 0.92;
  }

  // Natural outer-rim translucency & mouth-corner tapering (prevents flat pasted edges)
  float rimSoft = mix(0.66, 1.0, smoothstep(0.0, 0.42, edgeDist));
  float cornerTaper = mix(0.58, 1.0, smoothstep(0.0, 0.36, edgeDist));
  float effMask = clamp(lipAlpha * styleWeight, 0.0, 1.0);
  float effCov = clamp(uCoverage * cornerTaper * rimSoft, 0.0, 0.96);

  // Subtle ambient white-balance adaptation (low weight prevents warm indoor light from shifting cool reds to orange-brown)
  vec3 adaptedTarget = mix(uTargetRgb, clamp(uTargetRgb * uAmbientTint, 0.0, 1.0), uAmbientMatch * 0.18);

  vec3 origLab = rgbToLab(workingRgb);
  vec3 skinLab = rgbToLab(uSkinMeanRgb);
  vec3 targetLab = rgbToLab(adaptedTarget);

  // --- Skin-Coupled Optical Calibration (calibrated from natural-daylight real skin vs swatch ΔL/ΔC/Δh) ---
  // 1. Camera gamut & skin-relative chroma rolloff: tames over-saturated digital catalog hexes so lipsticks
  //    sit naturally inside the real photo's skin contrast instead of glowing like artificial neon stickers.
  float skinC = length(skinLab.yz);
  float cameraGamutScale = clamp(0.70 + (skinC - 6.0) * 0.012, 0.68, 0.90);
  float rawTargetC = length(targetLab.yz);
  float calibratedC = rawTargetC * mix(0.88, cameraGamutScale, smoothstep(18.0, 58.0, rawTargetC));
  vec2 calibratedTargetAB = rawTargetC > 0.001 ? targetLab.yz * (calibratedC / rawTargetC) : targetLab.yz;

  // 2. Skin undertone white-balance harmonization: aligns lipstick yellow-blue/red-green bias with real
  //    photographed skin lighting (prevents muddy warm-yellow drift on neutral/cool daylight skin).
  vec2 skinWbOffset = clamp((skinLab.yz - vec2(8.0, 14.0)) * 0.22, vec2(-5.0, -7.0), vec2(4.0, 5.0));
  calibratedTargetAB += skinWbOffset * (1.0 - effCov * 0.25);

  float shadowRatio = clamp(yOrig / max(uBareLipMeanY, 0.12), 0.18, 1.32);
  float deepSeamAO = smoothstep(0.24, 0.88, shadowRatio);

  float nativeHotspot = max(0.0, yHigh - 0.015);
  float suppressedYLow = yLow - nativeHotspot * uNativeSuppress * 0.42;

  // Separate non-linear buildup curves calibrated to 15% / 40% / 75% / 95% real lip layering:
  // - Chroma builds early and stays hue-locked (clean rosy/ruby tint at 15%-40%, rich pigment at 75%-95%)
  // - Lightness builds gently so low/mid layers stay luminous and never collapse into dark mud
  float chromaMix = pow(effCov, 0.78);
  float lumaMix = pow(effCov, 1.18);

  // 3. Epidermal subsurface lightness lift: real pigment on living skin receives upward scatter
  //    proportional to surrounding skin lightness (matches measured ΔL* ≈ -27.6 core / -16.1 mid).
  float sceneExp = clamp(mix(1.0, uSceneExposure, 0.36), 0.82, 1.08);
  float subsurfaceLift = max(0.0, skinLab.x - targetLab.x) * mix(0.24, 0.14, effCov);
  float calibratedTargetL = clamp(targetLab.x * sceneExp + subsurfaceLift, 14.0, 92.0);
  float relShade = (suppressedYLow - uBareLipMeanY) / max(uBareLipMeanY, 0.16);
  float contourGain = clamp(1.0 + relShade * mix(0.74, 0.52, lumaMix), 0.48, 1.36);

  // Glossy / sheer clearcoats concentrate juicy optical depth gently toward the inner moist lip line
  float innerDepthDark = 1.0 - innerDepth * mix(0.04, 0.12, clamp(uGlossStrength, 0.0, 1.0));
  float litTargetL = clamp(calibratedTargetL * contourGain * innerDepthDark, 10.0, 94.0);

  float blendedL = mix(origLab.x, litTargetL, lumaMix);
  float aoFactor = mix(pow(shadowRatio, 1.10), 1.0, deepSeamAO);
  blendedL = clamp(blendedL * mix(1.0, aoFactor, 0.36), 4.0, 96.0);

  // Subtle pigment pooling in vertical creases only when user enables crease retention
  float valleyPool = smoothstep(-0.006, -0.045, yHigh);
  blendedL = clamp(blendedL - valleyPool * effCov * 3.8 * uCreaseRetain, 4.0, 96.0);

  // Hue-locked perceptual CIELAB chroma blending
  float glossChromaBoost = 1.0 + clamp(uGlossStrength, 0.0, 1.0) * 0.10 * effCov;
  float innerChromaBoost = 1.0 + innerDepth * 0.06 * effCov;
  vec2 shadowTargetAB = calibratedTargetAB * mix(0.80, 1.03, deepSeamAO) * glossChromaBoost * innerChromaBoost;
  vec2 blendedAB = mix(origLab.yz, shadowTargetAB, chromaMix);

  float creaseBoost = yHigh * uCreaseRetain * 96.0;
  if (uNativeSuppress > 0.3 && yHigh > 0.025) {
    creaseBoost *= (1.0 - uNativeSuppress * 0.65);
  }
  blendedL = clamp(blendedL + creaseBoost, 4.0, 96.0);

  vec3 tintedRgb = labToRgb(vec3(blendedL, blendedAB.x, blendedAB.y));

  float creaseMul = clamp(yOrig / max(yLow, 0.06), 0.62, 1.38);
  tintedRgb *= mix(1.0, creaseMul, uCreaseRetain * 0.42);
  vec3 lipDetail = sensorGrain * mix(0.24, 0.56, uCreaseRetain);
  if (uNativeSuppress > 0.3 && yHigh > 0.022) {
    lipDetail *= (1.0 - uNativeSuppress * 0.60);
  }
  tintedRgb = clamp(tintedRgb + lipDetail, 0.0, 1.0);

  // Curved anatomical lip pillow normals + organic vertical micro-pleats for realistic wet gloss breakup
  float yL = luma(texture(uPhotoBlur, vUv - vec2(uTexelSize.x * 2.0, 0.0)).rgb);
  float yR = luma(texture(uPhotoBlur, vUv + vec2(uTexelSize.x * 2.0, 0.0)).rgb);
  float yU = luma(texture(uPhotoBlur, vUv - vec2(0.0, uTexelSize.y * 2.0)).rgb);
  float yD = luma(texture(uPhotoBlur, vUv + vec2(0.0, uTexelSize.y * 2.0)).rgb);
  float hL = luma(texture(uPhoto, vUv - vec2(uTexelSize.x, 0.0)).rgb) - yL;
  float hR = luma(texture(uPhoto, vUv + vec2(uTexelSize.x, 0.0)).rgb) - yR;

  float lowerCurveY = mix(0.52, -0.44, innerDepth);
  float upperCurveY = mix(-0.46, 0.36, innerDepth);
  float curveY = mix(lowerCurveY, upperCurveY, lipRegion);
  float curveX = (lipUv.x - 0.5) * 0.55;

  // Multi-frequency organic vertical lip micro-grooves (breaks mirror light into realistic wet slivers)
  float grooveWave1 = sin(lipUv.x * 62.0 + sin(lipUv.x * 11.0 + lipUv.y * 4.5) * 1.6);
  float grooveWave2 = sin(lipUv.x * 118.0 + sin(lipUv.x * 19.0 - lipUv.y * 6.0) * 1.2 + 1.4);
  float microGroove = grooveWave1 * 0.62 + grooveWave2 * 0.38;
  float grooveAmp = mix(0.28, 0.14, lipRegion) * smoothstep(0.10, 0.55, edgeDist);

  vec3 N_broad = normalize(vec3(
    (yR - yL) * 3.8 + curveX,
    (yD - yU) * 3.8 + curveY,
    0.92
  ));
  vec3 N_sharp = normalize(vec3(
    (yR - yL) * 4.2 + (hR - hL) * 4.6 + curveX + microGroove * grooveAmp,
    (yD - yU) * 4.2 + curveY,
    0.90
  ));

  vec3 L = normalize(vec3(uLightDir.x * 0.36, min(-0.22, uLightDir.y * 0.42 - 0.24), 0.90));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = normalize(L + V);

  if (uVelvetSheen > 0.01) {
    float grazing = pow(1.0 - max(dot(N_broad, V), 0.0), 2.4);
    float ridgeBand = smoothstep(0.15, 0.75, edgeDist);
    vec3 sheenColor = mix(adaptedTarget, vec3(1.0, 0.92, 0.92), 0.42);
    tintedRgb = clamp(tintedRgb + sheenColor * grazing * ridgeBand * uVelvetSheen * effCov, 0.0, 1.0);
  }

  // Dual-lobe wet clearcoat & vertical-broken glass mirror specular (no milky plastic wash)
  if (uGlossStrength > 0.01) {
    float centerFocus = smoothstep(0.04, 0.34, lipUv.x) * smoothstep(0.96, 0.66, lipUv.x);
    float lowerCrest = (1.0 - lipRegion)
      * smoothstep(0.16, 0.50, innerDepth)
      * smoothstep(0.96, 0.58, innerDepth)
      * smoothstep(0.16, 0.62, edgeDist)
      * (0.35 + 0.65 * centerFocus);
    float upperCrest = lipRegion
      * smoothstep(0.14, 0.45, innerDepth)
      * smoothstep(0.86, 0.46, innerDepth)
      * smoothstep(0.14, 0.55, edgeDist)
      * (0.25 + 0.75 * centerFocus)
      * 0.44;
    float glossZone = lowerCrest + upperCrest;

    // Lobe 1: Subtle color-tinted hydrated clearcoat sheen (adds plumpness without washing out pigment)
    float ndothBroad = max(dot(N_broad, H), 0.0);
    float wetFilm = pow(ndothBroad, 20.0) * 0.13 * uGlossStrength * glossZone;

    // Lobe 2: Tight, glass-like vertical-broken specular slivers along the curved lip crest
    float ndothSharp = max(dot(N_sharp, H), 0.0);
    float rawSharp = pow(ndothSharp, max(24.0, uSpecularPower));
    float crispGlints = smoothstep(0.15, 0.80, rawSharp * (0.72 + 0.55 * max(0.0, microGroove)));
    float photoGlint = smoothstep(0.012, 0.075, yHigh) * 0.62;
    float mirrorGlint = (crispGlints * 0.74 + photoGlint * 0.52) * glossZone * pow(uGlossStrength, 1.15);

    vec3 filmTint = mix(vec3(1.0, 0.96, 0.96), adaptedTarget * 0.55 + vec3(0.55), 0.45);
    vec3 glintTint = vec3(1.0, 0.99, 0.98);
    vec3 specLight = clamp(filmTint * wetFilm + glintTint * mirrorGlint, 0.0, 0.90);
    // Optical screen-blend preserves jewel color saturation around wet highlights
    tintedRgb = 1.0 - (1.0 - tintedRgb) * (1.0 - specLight);
  }

  // Refined fine micro-pearl shimmer (silky luminous pearl sheen, never chunky square noise)
  if (uShimmer > 0.01) {
    vec2 cellFine = floor(vUv / (uTexelSize * 1.15));
    float rnd = hash21(cellFine);
    float sparkleMask = smoothstep(0.965, 0.998, rnd);
    float ndoth = max(dot(N_broad, H), 0.0);
    float specZone = smoothstep(0.45, 0.94, ndoth) * smoothstep(0.14, 0.70, edgeDist);
    vec3 pearlColor = mix(vec3(1.0, 0.93, 0.88), adaptedTarget * 0.55 + vec3(0.55), 0.45);
    tintedRgb = clamp(tintedRgb + pearlColor * sparkleMask * specZone * uShimmer * 0.55, 0.0, 1.0);
  }

  vec3 finalRgb = mix(workingRgb, tintedRgb, effMask);
  fragColor = vec4(clamp(finalRgb, 0.0, 1.0), 1.0);
}
`;

const FINISH_ID_MAP: Record<string, number> = {
  matte: 0,
  velvet: 1,
  satin: 2,
  gloss: 3,
  sheer: 4,
  shimmer: 5
};

const STYLE_ID_MAP: Record<string, number> = {
  full: 0,
  gradient: 1,
  blurred: 2
};

function isFullFaceConfig(
  cfg: FullFaceMakeupConfig | LipstickConfig
): cfg is FullFaceMakeupConfig {
  return 'lipstick' in cfg;
}

export class LipstickWebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private photoTex: WebGLTexture | null = null;
  private blurTex: WebGLTexture | null = null;
  private maskTex: WebGLTexture | null = null;
  private faceMaskTex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private width = 1;
  private height = 1;
  private fallback2d = false;
  private sourceCanvas: HTMLCanvasElement | null = null;
  private maskCanvas: HTMLCanvasElement | null = null;

  constructor(canvas?: HTMLCanvasElement) {
    this.canvas = canvas || document.createElement('canvas');
    this.initWebGL();
  }

  private initWebGL() {
    const gl = this.canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: true,
      alpha: false
    });

    if (!gl) {
      this.fallback2d = true;
      return;
    }

    try {
      const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
      const prog = gl.createProgram()!;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || 'Shader link failed');
      }

      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const vbo = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, 'aPosition');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      this.gl = gl;
      this.program = prog;
      this.vao = vao;

      const names = [
        'uPhoto',
        'uPhotoBlur',
        'uMask',
        'uFaceMask',
        'uTexelSize',
        'uLipBounds',
        'uAmbientTint',
        'uLightDir',
        'uBareLipMeanY',
        'uSceneExposure',
        'uSplitX',
        'uFoundEnabled',
        'uFoundRgb',
        'uSkinMeanRgb',
        'uFoundCov',
        'uFoundSmooth',
        'uFoundSatin',
        'uBlushEnabled',
        'uBlushRgb',
        'uBlushCov',
        'uBlushShimmer',
        'uShadowEnabled',
        'uShadowRgb',
        'uShadowCov',
        'uShadowShimmer',
        'uBrowEnabled',
        'uBrowRgb',
        'uBrowCov',
        'uEnabled',
        'uTargetRgb',
        'uCoverage',
        'uCreaseRetain',
        'uGlossStrength',
        'uSpecularPower',
        'uNativeSuppress',
        'uVelvetSheen',
        'uShimmer',
        'uAmbientMatch',
        'uStyleMode',
        'uFinishId'
      ];
      for (const n of names) {
        this.uniforms[n] = gl.getUniformLocation(prog, n);
      }

      this.photoTex = this.createTexture(gl);
      this.blurTex = this.createTexture(gl);
      this.maskTex = this.createTexture(gl);
      this.faceMaskTex = this.createTexture(gl);
    } catch (err) {
      console.warn('WebGL2 init failed, using Canvas2D fallback:', err);
      this.fallback2d = true;
      this.gl = null;
    }
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(info || 'Shader compile error');
    }
    return shader;
  }

  private createTexture(gl: WebGL2RenderingContext): WebGLTexture {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  private uploadTexture(tex: WebGLTexture | null, source: HTMLCanvasElement) {
    if (!this.gl || !tex) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  setPhotoTextures(sourceCanvas: HTMLCanvasElement, blurCanvas: HTMLCanvasElement) {
    this.width = sourceCanvas.width;
    this.height = sourceCanvas.height;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.sourceCanvas = sourceCanvas;

    if (this.gl) {
      this.gl.viewport(0, 0, this.width, this.height);
      this.uploadTexture(this.photoTex, sourceCanvas);
      this.uploadTexture(this.blurTex, blurCanvas);
    }
  }

  setMaskTexture(maskCanvas: HTMLCanvasElement) {
    this.maskCanvas = maskCanvas;
    if (this.gl) {
      this.uploadTexture(this.maskTex, maskCanvas);
    }
  }

  setFaceMaskTexture(faceMaskCanvas: HTMLCanvasElement) {
    if (this.gl) {
      this.uploadTexture(this.faceMaskTex, faceMaskCanvas);
    }
  }

  render(
    makeupInput: FullFaceMakeupConfig | LipstickConfig,
    analysis: FaceAnalysisResult,
    splitX = 0
  ) {
    const makeup: FullFaceMakeupConfig = isFullFaceConfig(makeupInput)
      ? makeupInput
      : { ...DEFAULT_FULL_FACE_CONFIG, lipstick: makeupInput };

    const lipConfig = makeup.lipstick;

    if (this.fallback2d || !this.gl || !this.program || !this.vao) {
      this.renderCanvas2DFallback(lipConfig, splitX);
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.photoTex);
    gl.uniform1i(this.uniforms.uPhoto, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTex);
    gl.uniform1i(this.uniforms.uPhotoBlur, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.uniform1i(this.uniforms.uMask, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.faceMaskTex);
    gl.uniform1i(this.uniforms.uFaceMask, 3);

    gl.uniform2f(this.uniforms.uTexelSize, 1 / Math.max(1, this.width), 1 / Math.max(1, this.height));
    const lb = analysis.lipBounds;
    gl.uniform4f(
      this.uniforms.uLipBounds,
      lb.minX / Math.max(1, this.width),
      lb.minY / Math.max(1, this.height),
      Math.max(1, lb.width) / Math.max(1, this.width),
      Math.max(1, lb.height) / Math.max(1, this.height)
    );
    gl.uniform3f(
      this.uniforms.uAmbientTint,
      analysis.ambientTint[0],
      analysis.ambientTint[1],
      analysis.ambientTint[2]
    );
    gl.uniform2f(this.uniforms.uLightDir, analysis.lightDir[0], analysis.lightDir[1]);
    gl.uniform1f(this.uniforms.uBareLipMeanY, analysis.bareLipMeanY);
    gl.uniform1f(this.uniforms.uSceneExposure, analysis.sceneExposure ?? 1.0);
    gl.uniform1f(this.uniforms.uSplitX, splitX);

    // Foundation
    const fRgb = hexToRgb(makeup.foundation.hex);
    gl.uniform1f(this.uniforms.uFoundEnabled, makeup.foundation.shadeId ? 1.0 : 0.0);
    gl.uniform3f(this.uniforms.uFoundRgb, fRgb.r / 255, fRgb.g / 255, fRgb.b / 255);
    gl.uniform3f(
      this.uniforms.uSkinMeanRgb,
      analysis.perioralSkinRgb.r / 255,
      analysis.perioralSkinRgb.g / 255,
      analysis.perioralSkinRgb.b / 255
    );
    gl.uniform1f(this.uniforms.uFoundCov, makeup.foundation.intensity);
    gl.uniform1f(this.uniforms.uFoundSmooth, makeup.foundation.smoothing);
    gl.uniform1f(
      this.uniforms.uFoundSatin,
      makeup.foundation.finish === 'satin' || makeup.foundation.finish === 'gloss' ? 1.0 : 0.0
    );

    // Blush
    const bRgb = hexToRgb(makeup.blush.hex);
    gl.uniform1f(this.uniforms.uBlushEnabled, makeup.blush.shadeId ? 1.0 : 0.0);
    gl.uniform3f(this.uniforms.uBlushRgb, bRgb.r / 255, bRgb.g / 255, bRgb.b / 255);
    gl.uniform1f(this.uniforms.uBlushCov, makeup.blush.intensity);
    gl.uniform1f(
      this.uniforms.uBlushShimmer,
      makeup.blush.finish === 'shimmer' ? 0.9 : makeup.blush.finish === 'satin' ? 0.25 : 0.0
    );

    // Eyeshadow
    const sRgb = hexToRgb(makeup.eyeshadow.hex);
    gl.uniform1f(this.uniforms.uShadowEnabled, makeup.eyeshadow.shadeId ? 1.0 : 0.0);
    gl.uniform3f(this.uniforms.uShadowRgb, sRgb.r / 255, sRgb.g / 255, sRgb.b / 255);
    gl.uniform1f(this.uniforms.uShadowCov, makeup.eyeshadow.intensity);
    gl.uniform1f(
      this.uniforms.uShadowShimmer,
      makeup.eyeshadow.finish === 'shimmer' ? 0.95 : makeup.eyeshadow.finish === 'satin' ? 0.35 : 0.0
    );

    // Brow
    const brRgb = hexToRgb(makeup.brow.hex);
    gl.uniform1f(this.uniforms.uBrowEnabled, makeup.brow.shadeId ? 1.0 : 0.0);
    gl.uniform3f(this.uniforms.uBrowRgb, brRgb.r / 255, brRgb.g / 255, brRgb.b / 255);
    gl.uniform1f(this.uniforms.uBrowCov, makeup.brow.intensity);

    // Lipstick
    const preset = FINISH_PRESETS[lipConfig.finish];
    const rgb = hexToRgb(lipConfig.hex);
    const enabled = lipConfig.shadeId ? 1.0 : 0.0;
    const gloss = lipConfig.glossOverride >= 0 ? lipConfig.glossOverride : preset.glossStrength;
    // Dynamically tighten specular exponent with gloss so slider water-light always looks glassy, never milky
    const effectiveSpecPower =
      lipConfig.glossOverride >= 0
        ? 22 + gloss * 108
        : Math.max(preset.specularPower, 22 + gloss * 98);

    gl.uniform1f(this.uniforms.uEnabled, enabled);
    gl.uniform3f(this.uniforms.uTargetRgb, rgb.r / 255, rgb.g / 255, rgb.b / 255);
    gl.uniform1f(this.uniforms.uCoverage, preset.coverage * lipConfig.intensity);
    gl.uniform1f(this.uniforms.uCreaseRetain, lipConfig.creaseRetention);
    gl.uniform1f(this.uniforms.uGlossStrength, gloss);
    gl.uniform1f(this.uniforms.uSpecularPower, effectiveSpecPower);
    gl.uniform1f(this.uniforms.uNativeSuppress, preset.nativeShineSuppress);
    gl.uniform1f(this.uniforms.uVelvetSheen, preset.velvetSheen);
    gl.uniform1f(this.uniforms.uShimmer, preset.shimmerStrength);
    gl.uniform1f(this.uniforms.uAmbientMatch, lipConfig.ambientMatch);
    gl.uniform1i(this.uniforms.uStyleMode, STYLE_ID_MAP[lipConfig.applicationStyle] ?? 0);
    gl.uniform1i(this.uniforms.uFinishId, FINISH_ID_MAP[lipConfig.finish] ?? 1);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  private renderCanvas2DFallback(config: LipstickConfig, splitX: number) {
    if (!this.sourceCanvas) return;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(this.sourceCanvas, 0, 0);

    if (!config.shadeId || !this.maskCanvas) return;
    const overlay = document.createElement('canvas');
    overlay.width = this.width;
    overlay.height = this.height;
    const oCtx = overlay.getContext('2d')!;
    oCtx.drawImage(this.maskCanvas, 0, 0);
    oCtx.globalCompositeOperation = 'source-in';
    oCtx.fillStyle = config.hex;
    oCtx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    const splitPx = Math.round(splitX * this.width);
    ctx.beginPath();
    ctx.rect(splitPx, 0, this.width - splitPx, this.height);
    ctx.clip();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.72 * config.intensity;
    ctx.drawImage(overlay, 0, 0);
    ctx.restore();
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  exportDataUrl(): string {
    return this.canvas.toDataURL('image/png', 0.96);
  }

  dispose() {
    if (this.gl) {
      if (this.photoTex) this.gl.deleteTexture(this.photoTex);
      if (this.blurTex) this.gl.deleteTexture(this.blurTex);
      if (this.maskTex) this.gl.deleteTexture(this.maskTex);
      if (this.faceMaskTex) this.gl.deleteTexture(this.faceMaskTex);
      if (this.program) this.gl.deleteProgram(this.program);
      if (this.vao) this.gl.deleteVertexArray(this.vao);
    }
  }
}
