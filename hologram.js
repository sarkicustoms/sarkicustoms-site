// Sarki Customs hologram, drawn live on the visitor's GPU (WebGL 2).
// Browser version of github.com/sarkicustoms/sarkicustoms-hologram: same
// geometry, colors and timing as src/renderer.cpp there.
//
//   <span class="holo" data-hologram="full"><img src="still.webp" alt=""></span>
//
// data-hologram is "full" (code panel, ring, projector) or "ring" (only the ring
// and name). The <img> shows until the live version is ready, and stays if it
// can't run.
(() => {
  'use strict';

  const FONT_URL = new URL('fonts/hologram-mono.woff2', document.currentScript.src);
  const FONT = 'SarkiHologram, "DejaVu Sans Mono", monospace';
  const SECONDS_PER_TURN = 12;
  const HERO_YAW = -0.42; // resting angle, with the name centered
  const TAU = 2 * Math.PI;

  // The program on the front of the panel, and what it prints on the back.
  const CODE = String.raw`#include <iostream>
#include <string>

int main() {
  std::string name, item;

  std::cout << "SARKI CUSTOMS\n";
  std::cout << "Your name? ";
  std::getline(std::cin, name);

  std::cout << "What are you buying? ";
  std::getline(std::cin, item);

  std::cout << "Order placed: " << item << "\n";
  std::cout << "Thank you, " << name << "!\n";
}`.split('\n');
  const TERMINAL = [
    ['SARKI CUSTOMS', ''],
    ['Your name? ', 'Alex'],
    ['What are you buying? ', 'Custom build'],
    ['Order placed: Custom build', ''],
    ['Thank you, Alex!', ''],
  ];

  // World units; y is up and the spin axis is x = z = 0.
  const PANEL_W = 2.72, PANEL_H = 1.92;
  const PANEL_MARGIN = 0.2; // empty border in the texture, so glow can spill out
  const RING_R = 1.62;
  const RING_TEX_H = (TAU * RING_R) / 16;

  // ---------- Textures ----------

  // Linear light. Textures hold light / 2 so values up to 2 fit in 8 bits.
  const TEAL = [0.0070, 0.4793, 0.3813]; // #14b8a6
  const MINT = [0.2747, 0.9131, 0.7913]; // #8ff5e6
  const ICE = [0.7913, 1.0, 0.9647];     // #e6fffb
  const mix = (a, x, b = a, y = 0) => a.map((v, i) => v * x + b[i] * y);
  const css = (light) => {
    const c = light.map((v) => {
      const l = Math.min(1, v / 2);
      return Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
    });
    return `rgb(${c.join(',')})`;
  };

  const TOKEN = /#?\b(?:include|int)\b|#|"(?:\\.|[^"])*"|<\w+>|\w+|\s+|./g;
  function tokenColor(token) {
    if (/^#|^int$/.test(token)) return mix(TEAL, 1.3);
    if (/^(cout|cin|getline)$/.test(token)) return mix(ICE, 1.35);
    if (/^"|^<\w/.test(token)) return MINT;
    if (/^\w/.test(token)) return mix(TEAL, 1.15, MINT, 0.18);
    return mix(TEAL, 0.95);
  }

  function newCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    return [canvas, ctx];
  }

  /** One face of the panel. Drawn in the C++ version's units, 800 per world unit. */
  function paintPanel(width, title, paintText) {
    const fullW = PANEL_W + 2 * PANEL_MARGIN, fullH = PANEL_H + 2 * PANEL_MARGIN;
    const [canvas, ctx] = newCanvas(width, Math.round((width * fullH) / fullW));
    const w = PANEL_W * 800, h = PANEL_H * 800, header = 118;
    ctx.scale(canvas.width / (fullW * 800), canvas.height / (fullH * 800));
    ctx.translate(PANEL_MARGIN * 800, PANEL_MARGIN * 800);
    const rect = (x0, y0, x1, y1, light) => {
      ctx.fillStyle = css(light);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    /** Draws text with its baseline at y; returns the x after it. */
    const text = (x, y, em, string, light) => {
      ctx.font = `bold ${em}px ${FONT}`;
      ctx.fillStyle = css(light);
      ctx.fillText(string, x, y);
      return x + ctx.measureText(string).width;
    };

    rect(0, 0, w, h, mix(TEAL, 0.022));
    rect(0, 0, w, header, mix(TEAL, 0.122));
    rect(0, header, w, header + 4, mix(TEAL, 0.8));
    const border = mix(TEAL, 1.1), corner = mix(MINT, 1.2);
    for (const y of [0, h - 5]) rect(0, y, w, y + 5, border);
    for (const x of [0, w - 5]) rect(x, 0, x + 5, h, border);
    for (const x of [0, w - 190]) for (const y of [0, h - 15]) rect(x, y, x + 190, y + 15, corner);
    for (const x of [0, w - 15]) for (const y of [0, h - 190]) rect(x, y, x + 15, y + 190, corner);
    text(74, 0.5 * (header + 0.73 * 56), 56, title, MINT);
    paintText({ text, rect, w, h, header });
    return canvas;
  }

  const ADVANCE = 0.602, CAP_HEIGHT = 0.73; // font metrics, in ems

  const paintCode = (width) => paintPanel(width, 'purchase.cpp', ({ text, w, h, header }) => {
    const margin = 74, gutter = 3.2;
    const longest = Math.max(...CODE.map((line) => line.length));
    const pitch = (h - header - 68) / CODE.length;
    const em = Math.min((w - 2 * margin) / ((longest + gutter) * ADVANCE), pitch * 0.84);
    CODE.forEach((line, i) => {
      const y = header + 34 + pitch * (i + 0.5) + 0.5 * CAP_HEIGHT * em;
      const number = String(i + 1);
      text(margin + ADVANCE * em * (2 - number.length), y, em, number, mix(TEAL, 0.38));
      let x = margin + gutter * ADVANCE * em;
      for (const token of line.match(TOKEN) || []) x = text(x, y, em, token, tokenColor(token));
    });
  });

  const paintTerminal = (width) => paintPanel(width, 'sarki customs: order', ({ text, rect, w, h, header }) => {
    const margin = 100;
    const longest = Math.max(...TERMINAL.map((line) => line.join('').length));
    const em = Math.min(104, (w - 2 * margin) / (longest * ADVANCE));
    const pitch = (h - header - 120) / (TERMINAL.length + 1);
    let y = header + 60 + 0.5 * (pitch + CAP_HEIGHT * em);
    TERMINAL.forEach(([prompt, answer], i) => {
      const x = text(margin, y, em, prompt, i === 0 ? mix(ICE, 1.4) : mix(TEAL, 1.4));
      text(x, y, em, answer, mix(ICE, 1.35));
      y += pitch;
    });
    rect(margin, y - 0.76 * em, margin + 0.55 * em, y + 0.08 * em, mix(MINT, 1.2)); // cursor
  });

  /** The name twice around the ring, so one copy always comes past the viewer. */
  function paintRing(width) {
    const [canvas, ctx] = newCanvas(width, width / 16);
    const em = (0.3875 * width) / (TAU * RING_R);
    const step = ADVANCE * em;
    const put = (string, x, size, light) => {
      ctx.font = `bold ${size}px ${FONT}`;
      ctx.fillStyle = css(light);
      ctx.fillText(string, x, width / 32 + 0.365 * size);
    };
    for (const center of [0, 0.5, 1]) {
      const mid = (center - HERO_YAW / TAU) * width;
      put('SARKI', mid - 6.5 * step, em, mix(MINT, 1.35));
      put('CUSTOMS', mid - 0.5 * step, em, mix(TEAL, 1.6));
      put('<<', mid - 0.25 * width - 0.8 * step, 0.8 * em, mix(TEAL, 0.9));
    }
    return canvas;
  }

  // ---------- Shaders ----------

  const COMMON = `#version 300 es
precision highp float;
const float TAU = 6.2831853;
const float HALF_FOV = 0.236;
const vec3 TEAL = vec3(0.0070, 0.4793, 0.3813);
const vec3 MINT = vec3(0.2747, 0.9131, 0.7913);
const vec3 EYE = vec3(0.0, 1.15, 8.2);
const float BASE_Y = -0.84;
uniform vec2 uSize;
uniform float uYaw, uPhase;
uniform float uTargetY;
float gauss(float x, float s) { return exp(-0.5 * x * x / (s * s)); }
`;

  const SCENE_VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const sceneFragment = (full) => `${COMMON}
${full ? '#define FULL' : ''}
uniform sampler2D uRing, uFront, uBack;
out vec4 outColor;

const float RING_R = 1.62, RING_Y = -1.12, RING_H = 0.46, RING_TEX_H = ${RING_TEX_H.toFixed(5)};
const float BASE_R = 0.92;
const vec2 PANEL = vec2(2.72, 1.92);
const vec2 PANEL_TEX = vec2(${(PANEL_W + 2 * PANEL_MARGIN).toFixed(3)}, ${(PANEL_H + 2 * PANEL_MARGIN).toFixed(3)});
const float PANEL_Y = 0.50, PANEL_DEPTH = 0.06;

// A line of half-width w that keeps at least one pixel of softness.
float line(float d, float w, float px) { return 1.0 - smoothstep(w - px, w + px, abs(d)); }

// Blurred copy of a texture, from its smaller mip levels. size is in texture widths.
vec3 blurred(sampler2D tex, vec2 uv, float size) {
  vec2 dim = vec2(textureSize(tex, 0));
  float lod = log2(max(1.0, size * dim.x));
  vec2 o = 0.5 * size * vec2(1.0, dim.x / dim.y);
  return 0.5 * (textureLod(tex, uv + o, lod).rgb + textureLod(tex, uv - o, lod).rgb +
                textureLod(tex, uv + vec2(o.x, -o.y), lod).rgb + textureLod(tex, uv + vec2(-o.x, o.y), lod).rgb);
}

vec3 ringWall(vec3 p, float facing, float px) {
  p.y -= RING_Y;
  vec2 uv = vec2(atan(p.x, p.z) / TAU + 0.5, 0.5 - p.y / RING_TEX_H);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x);  // hide the seam where the angle wraps
  dy.x -= round(dy.x);
  vec3 c = 2.0 * textureGrad(uRing, uv, dx, dy).rgb;
  c += 0.22 * blurred(uRing, uv, 0.0025) + 0.16 * blurred(uRing, uv, 0.006);
  float rail = abs(p.y) - 0.5 * RING_H;
  c += TEAL * (0.09 * (1.0 - smoothstep(-px, px, rail)) + 1.5 * line(rail, 0.007, px) + 0.10 * exp(-abs(rail) * 26.0));
  return c * smoothstep(0.0, 0.35, facing);
}

vec3 projector(vec3 p, float px) {
  float r = length(p.xz) / BASE_R;
  px *= 2.2 / BASE_R;  // seen at a shallow angle
  float turn = atan(p.x, p.z) / TAU + 0.5;
  float v = 1.6 * line(r - 0.97, 0.012, px) + 1.1 * line(r - 0.60, 0.008, px) + 1.8 * line(r - 0.34, 0.014, px);
  float tick = abs(fract(turn * 72.0) - 0.5) / 72.0 * TAU * r;
  v += step(0.84, r) * step(r, 0.91) * line(tick, 0.007, px);
  v += step(fract(turn * 4.0 + 0.15), 0.7) * 1.3 * line(r - 0.73, 0.024, px);
  v += 0.9 * gauss(r, 0.20) + 0.05 * step(r, 0.97) + 0.10 * exp(-abs(r - 0.97) * 16.0);
  return 0.7 * (TEAL * v + MINT * 1.6 * gauss(r, 0.11));
}

#ifdef FULL
vec3 panel(vec3 o, vec3 d, float pixel) {
  vec3 light = vec3(0.0);
  float side = o.z > 0.0 ? 1.0 : -1.0;
  float dz = abs(d.z) < 1e-4 ? 1e-4 : d.z;

  // The near face, with fainter copies behind it that give the text depth.
  for (int i = 0; i < 5; i++) {
    float t = (side * PANEL_DEPTH * (1.0 - 0.3 * float(i)) - o.z) / dz;
    vec3 p = o + d * t;
    vec2 q = vec2(side * p.x, PANEL_Y - p.y);
    vec2 uv = 0.5 + q / PANEL_TEX;
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    float inside = step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5);
    float v = q.y / PANEL.y + 0.5;
    float scan = 0.88 + 0.12 * cos(p.y * TAU * 42.0) + 0.45 * gauss(1.0 - v - (fract(uPhase * 2.0) * 1.5 - 0.25), 0.035);
    float strength = i == 0 ? 1.0 : 0.09 - 0.015 * float(i);
    vec3 c = side > 0.0 ? textureGrad(uFront, uv, dx, dy).rgb : textureGrad(uBack, uv, dx, dy).rgb;
    light += 2.0 * c * (inside * strength * scan);
    if (i == 0) {
      vec3 g = side > 0.0 ? 0.20 * blurred(uFront, uv, 0.012) + 0.16 * blurred(uFront, uv, 0.035)
                          : 0.20 * blurred(uBack, uv, 0.012) + 0.16 * blurred(uBack, uv, 0.035);
      vec2 e = smoothstep(vec2(0.5), vec2(0.44), abs(uv - 0.5));
      light += g * e.x * e.y;
    }
  }

  // Glowing edge that keeps the panel visible when seen side-on.
  float dxs = abs(d.x) < 1e-4 ? 1e-4 : d.x;
  float t = ((o.x > 0.0 ? 0.5 : -0.5) * PANEL.x - o.x) / dxs;
  vec3 p = o + d * t;
  float soft = t * pixel / max(abs(d.x), 0.05);
  float in1 = 1.0 - smoothstep(PANEL_DEPTH - soft, PANEL_DEPTH + soft, abs(p.z));
  float in2 = 1.0 - smoothstep(-t * pixel, t * pixel, abs(p.y - PANEL_Y) - 0.5 * PANEL.y);
  float rim = smoothstep(0.55, 1.0, abs(p.z) / PANEL_DEPTH);
  light += (TEAL * (0.35 + 0.9 * rim) + MINT * 0.5 * rim) * (abs(d.x) * in1 * in2);
  return light;
}

// Projector light: a cone widening from the base to the top of the panel.
vec3 beam(vec3 o, vec3 d, float t0, float t1) {
  const int STEPS = 14;
  float dt = (t1 - t0) / float(STEPS), sum = 0.0;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < STEPS; i++) {
    vec3 p = o + d * (t0 + (float(i) + jitter) * dt);
    float h = (p.y - BASE_Y) / (PANEL_Y + 0.5 * PANEL.y - BASE_Y);
    if (h < 0.0 || h > 1.0) continue;
    float radius = 0.36 + 1.05 * h;
    float r = length(p.xz) / radius;
    float a = atan(p.x, p.z);
    float rays = 0.72 + 0.28 * cos(a * 14.0) * cos(a * 6.0 + 1.0);
    float shell = (1.0 - smoothstep(0.85, 1.15, r)) * (0.35 + 0.65 * r * r);
    sum += rays * shell * exp(-2.6 * h) * (1.0 - smoothstep(0.55, 1.0, h)) / (radius * radius);
  }
  return TEAL * (sum * dt * 0.231);
}
#endif

void main() {
  float pixel = 2.0 * HALF_FOV / uSize.x;
  vec2 s = (gl_FragCoord.xy - 0.5 * uSize) * pixel;
  vec3 f = normalize(vec3(0.0, uTargetY, 0.0) - EYE);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 d = normalize(f + r * s.x + cross(r, f) * s.y);
  // Spin the ray the other way instead of the hologram.
  float cy = cos(uYaw), sy = sin(uYaw);
  mat3 spin = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);
  vec3 o = spin * EYE;
  d = spin * d;

  // Light only adds up, so nothing needs sorting by depth.
  vec3 light = vec3(0.0);
  float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), c = dot(o.xz, o.xz) - RING_R * RING_R;
  float disc = b * b - a * c;
  float root = sqrt(max(disc, 0.0));
  float facing = root / (sqrt(a) * RING_R);
  float tn = (-b - root) / a, tf = (-b + root) / a;
  vec3 nearWall = ringWall(o + d * tn, facing, tn * pixel);
  vec3 farWall = ringWall(o + d * tf, facing, tf * pixel);
  if (disc > 0.0) light += nearWall + farWall * 0.04;
  float tb = (BASE_Y - o.y) / d.y;
  if (d.y < 0.0) light += projector(o + d * tb, tb * pixel);
#ifdef FULL
  light += panel(o, d, pixel);
  if (disc > 0.0) light += beam(o, d, tn, tf);
#endif

  // Very bright light drifts towards white, like a real emitter.
  float spill = 0.03 * max(light.r, max(light.g, light.b));
  light = 1.0 - exp(-1.35 * (light + spill * light / (0.4 + light)));
  vec3 srgb = mix(12.92 * light, 1.055 * pow(max(light, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, light));
  // Fade out at the canvas edge so the glow never ends in a hard line.
  vec2 edge = min(gl_FragCoord.xy, uSize - gl_FragCoord.xy) / uSize.y;
  srgb *= smoothstep(0.0, 0.06, min(edge.x, edge.y));
  // Premultiplied alpha: light covers the page only as far as it is bright.
  outColor = vec4(srgb, max(srgb.r, max(srgb.g, srgb.b)));
}`;

  // Short light streaks rising out of the projector, one point sprite each.
  const SPARK_COUNT = 30;
  const SPARK_VERTEX = `${COMMON}
out float vPower;
out vec2 vSigma;
float hash(int n) { return fract(sin(float(n) * 12.9898) * 43758.547); }
void main() {
  int i = gl_VertexID * 5;
  float life = fract(hash(i + 1) + uPhase * (1.0 + floor(hash(i + 2) * 3.0)));
  float r = (0.25 + 0.95 * hash(i + 3)) * (0.65 + 0.5 * life);
  float a = hash(i + 4) * TAU + uYaw;
  vec3 rel = vec3(r * sin(a), BASE_Y + life * 0.95, r * cos(a)) - EYE;
  vec3 f = normalize(vec3(0.0, uTargetY, 0.0) - EYE);
  vec3 right = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  gl_Position = vec4(vec2(dot(rel, right), dot(rel, cross(right, f)) * uSize.x / uSize.y) / (dot(rel, f) * HALF_FOV), 0.0, 1.0);
  float sx = max(0.6, 0.0011 * uSize.x);
  vSigma = vec2(sx, sx * (5.0 + 8.0 * hash(i + 5)));
  gl_PointSize = 6.0 * vSigma.y;
  vPower = 0.6 * min(1.0, 0.0011 * uSize.x / sx) * smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
}`;
  const SPARK_FRAGMENT = `${COMMON}
in float vPower;
in vec2 vSigma;
out vec4 outColor;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 6.0 * vSigma.y;
  float v = vPower * gauss(p.x, vSigma.x) * gauss(p.y, vSigma.y);
  vec3 c = pow(1.0 - exp(-1.35 * MINT * v), vec3(1.0 / 2.2));
  outColor = vec4(c, max(c.r, max(c.g, c.b)));
}`;

  // ---------- Drawing ----------

  function link(gl, vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`hologram shader: ${gl.getShaderInfoLog(shader)}`);
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`hologram shader: ${gl.getProgramInfoLog(program)}`);
    }
    const names = ['uSize', 'uYaw', 'uPhase', 'uTargetY', 'uRing', 'uFront', 'uBack'];
    return { program, at: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)])) };
  }

  function start(holder) {
    const full = holder.dataset.hologram === 'full';
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!gl) return;

    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const large = holder.clientWidth * Math.min(devicePixelRatio, 2) > 700;
    const images = [paintRing(Math.min(full && large ? 8192 : 4096, maxTexture))];
    if (full) {
      const width = Math.min(large ? 2048 : 1536, maxTexture);
      images.push(paintCode(width), paintTerminal(width));
    }

    let scene, sparks;
    function setup() {
      scene = link(gl, SCENE_VERTEX, sceneFragment(full));
      sparks = full && link(gl, SPARK_VERTEX, SPARK_FRAGMENT);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      images.forEach((image, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, unit === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (aniso) {
          gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT,
            Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        }
      });
      gl.useProgram(scene.program);
      gl.uniform1i(scene.at.uRing, 0);
      gl.uniform1i(scene.at.uFront, 1);
      gl.uniform1i(scene.at.uBack, 2);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    }
    setup();

    let turn = 0;
    function draw() {
      const scale = Math.min(devicePixelRatio || 1, 2, 1400 / Math.max(1, holder.clientWidth));
      const w = Math.max(1, Math.round(holder.clientWidth * scale));
      const h = Math.max(1, Math.round(holder.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // Slower while the text faces the visitor, faster in between.
      const yaw = HERO_YAW + TAU * turn - 0.3 * Math.sin(2 * TAU * turn);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      for (const pass of sparks ? [scene, sparks] : [scene]) {
        gl.useProgram(pass.program);
        gl.uniform2f(pass.at.uSize, w, h);
        gl.uniform1f(pass.at.uYaw, yaw);
        gl.uniform1f(pass.at.uPhase, turn);
        gl.uniform1f(pass.at.uTargetY, full ? -0.15 : -1.09);
        if (pass === scene) {
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
          gl.enable(gl.BLEND);
          gl.drawArrays(gl.POINTS, 0, SPARK_COUNT);
        }
      }
    }

    // Only animate while on screen, and hold still for visitors who ask for less motion.
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true, request = 0, last = 0;
    function frame(now) {
      request = 0;
      if (gl.isContextLost()) return;
      if (!reduced.matches) turn = (turn + Math.min(0.1, Math.max(0, now - last) / 1000) / SECONDS_PER_TURN) % 1;
      last = now;
      draw();
      if (!reduced.matches) wake();
    }
    function wake() {
      if (visible && !request) request = requestAnimationFrame(frame);
    }
    new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      wake();
    }).observe(holder);
    new ResizeObserver(wake).observe(holder);
    reduced.addEventListener('change', wake);
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      holder.classList.remove('is-live');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      setup();
      holder.classList.add('is-live');
      wake();
    });

    draw();
    holder.append(canvas);
    holder.classList.add('is-live');
  }

  async function init() {
    const holders = document.querySelectorAll('[data-hologram]');
    try {
      const font = new FontFace('SarkiHologram', `url(${FONT_URL})`, { weight: 'bold' });
      document.fonts.add(await font.load());
    } catch {
      return; // keep the still pictures
    }
    for (const holder of holders) {
      try {
        start(holder);
      } catch (error) {
        console.warn(error);
      }
    }
  }
  init();
})();
