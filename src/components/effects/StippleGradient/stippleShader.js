/**
 * GLSL for <StippleGradient>. A four-corner colour field is bent by a stack of rotated sine
 * folds, then quantised per channel with interleaved-gradient noise, so smooth colour turns
 * into fine stipple dots. Everything is computed per pixel on the GPU.
 */
export const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolution;   // canvas size in device pixels
uniform float uTime;        // seconds, already scaled by speed
uniform vec3 uColorA;       // top-left
uniform vec3 uColorB;       // bottom-right
uniform vec3 uBackground;   // bottom-left melts into this
uniform float uDrift;       // hue breathing, radians
uniform float uWarp;
uniform float uScale;
uniform float uLayers;
uniform float uSpread;
uniform float uAngle;       // radians
uniform float uLevels;
uniform float uDot;         // dot size in device pixels
uniform float uSeed;
uniform float uIntro;       // 0 = blank page, 1 = fully developed
uniform vec3 uPointer;      // xy in uv space, z = strength
uniform float uStir;
uniform vec4 uTide;         // xy origin, z = radius, w = hue step (radians)
uniform float uHueBase;     // accumulated hue offset from finished tides

const int MAX_LAYERS = 16;

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Hue rotation in YIQ space (keeps perceived brightness steady).
vec3 hueShift(vec3 color, float angle) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 yiq = toYIQ * color;
  float c = cos(angle);
  float s = sin(angle);
  yiq.yz = mat2(c, s, -s, c) * yiq.yz;
  return clamp(toRGB * yiq, 0.0, 1.0);
}

// Interleaved gradient noise: cheap, evenly spread thresholds (blue-noise-like dots).
float ign(vec2 cell) {
  return fract(52.9829189 * fract(dot(cell, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uDot);
  vec2 frag = (cell + 0.5) * uDot;
  vec2 uv = frag / uResolution;
  uv.y = 1.0 - uv.y;

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  p = rot(uAngle) * p;

  // Pointer stir: a soft swirl around the cursor.
  vec2 toPointer = (uv - uPointer.xy) * vec2(aspect, 1.0);
  float near = exp(-dot(toPointer, toPointer) * 9.0) * uPointer.z * uStir;
  p += near * 0.22 * vec2(-toPointer.y, toPointer.x) / (length(toPointer) + 0.08);

  // Fold field.
  vec2 q = p * uScale;
  float amplitude = 0.16 * uWarp;
  for (int i = 0; i < MAX_LAYERS; i++) {
    if (float(i) >= uLayers) break;
    float fi = float(i);
    q = rot(2.39996 + uSeed * 0.37) * q;
    float freq = 1.3 + fi * 0.21 * uSpread;
    float phase = uTime * (0.05 + 0.017 * fi) + uSeed * 1.7 + fi * 0.9;
    q += amplitude * vec2(sin(q.y * freq + phase), cos(q.x * freq - phase * 0.8));
    amplitude *= 0.88;
  }
  // Undo the accumulated rotation so the corners stay where they were promised.
  for (int i = 0; i < MAX_LAYERS; i++) {
    if (float(i) >= uLayers) break;
    q = rot(-(2.39996 + uSeed * 0.37)) * q;
  }
  q = rot(-uAngle) * (q / uScale);
  vec2 g = clamp(q / vec2(aspect, 1.0) + 0.5, 0.0, 1.0);

  // Colours breathe toward each other; a tide carries the next hues outward.
  float breathe = sin(uTime * 0.21) * uDrift;
  float tideDistance = length((uv - uTide.xy) * vec2(aspect, 1.0));
  float inTide = 1.0 - smoothstep(uTide.z - 0.18, uTide.z, tideDistance);
  float hue = uHueBase + inTide * uTide.w;
  vec3 a = hueShift(uColorA, hue + breathe);
  vec3 b = hueShift(uColorB, hue - breathe);
  vec3 highlight = mix(mix(a, b, 0.5), vec3(1.0), 0.28);

  // Four corners: TL = a, TR = highlight, BR = b, BL = background.
  vec3 top = mix(a, highlight, g.x);
  vec3 bottom = mix(uBackground, b, g.x);
  vec3 color = mix(top, bottom, smoothstep(0.0, 1.0, g.y));

  // Stipple: per-channel quantisation with a per-dot threshold.
  float threshold = ign(cell + uSeed * 13.0);
  float steps = max(uLevels - 1.0, 1.0);
  vec3 stippled = floor(color * steps + threshold) / steps;

  // Intro: colour develops out of the page, dot by dot.
  float developed = step(threshold, uIntro * 1.02);
  gl_FragColor = vec4(mix(uBackground, stippled, developed), 1.0);
}
`;
