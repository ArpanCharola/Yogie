/**
 * All lighting is analytic: three soft boxes in a black studio, looked up by reflection direction.
 * This replaces a baked environment map. It is sharper on flat plastic, costs no texture, and keeps
 * the scene usable on machines without a GPU.
 */
const STUDIO = /* glsl */ `
  float softbox(vec2 p, vec2 c, vec2 h, float a, float blur) {
    p -= c;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    vec2 q = abs(p) - h;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return smoothstep(blur, -blur, d);
  }
  float studio(vec3 d) {
    vec2 p = d.xy / (abs(d.z) + 0.35);
    float key = softbox(p, vec2(0.70, 0.30), vec2(0.050, 0.80), 0.42, 0.010);
    float second = softbox(p, vec2(0.80, 0.30), vec2(0.010, 0.80), 0.42, 0.008);
    float strip = softbox(p, vec2(1.45, 0.0), vec2(0.10, 1.4), 0.0, 0.08);
    float top = softbox(p, vec2(0.0, 1.55), vec2(1.6, 0.30), 0.0, 0.25);
    float low = softbox(p, vec2(-0.2, -1.5), vec2(1.2, 0.25), 0.0, 0.3);
    float left = softbox(p, vec2(-1.35, 0.2), vec2(0.18, 1.2), 0.0, 0.2);
    return key * 0.85 + second * 0.6 + strip * 0.95 + top * 0.9 + low * 0.35 + left * 0.8;
  }
`;

const VARYINGS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormalW;
`;

export const BASIC_VERTEX = /* glsl */ `
  ${VARYINGS}
  void main() {
    vUv = uv;
    vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

/** Thin line of half-width w around value v, antialiased in screen space. */
const LINE = /* glsl */ `
  float line(float v, float w) {
    float f = max(fwidth(v), 0.0001);
    return 1.0 - smoothstep(w, w + f, abs(v));
  }
  float fill(float d) {
    float f = max(fwidth(d), 0.0001);
    return 1.0 - smoothstep(-0.5 * f, 0.5 * f, d);
  }
`;

/** The clear front of the lid: glare, moulded edges, the four tabs that hold the booklet. */
export const LID_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  ${VARYINGS}
  ${STUDIO}
  ${LINE}
  void main() {
    vec2 p = vLocal.xy;
    vec2 half_ = vec2(71.0, 62.5);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 n = normalize(vNormalW);
    float side = gl_FrontFacing ? 1.0 : -1.0;
    n *= side;
    vec2 e = half_ - abs(p);
    float edge = min(e.x, e.y);
    vec2 dir = e.x < e.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    float bevel = 1.0 - smoothstep(0.5, 1.5, edge);
    vec3 bent = normalize(n + vec3(dir * 0.9 * bevel, 0.0));
    float fres = 0.40 + 0.60 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
    float light = studio(reflect(-v, bent));
    float glare = light * mix(fres, 0.75, bevel);

    float lines = 0.55 * line(edge - 0.35, 0.28);
    lines += 0.22 * line(edge - 2.3, 0.12);
    // Hinge side: the lid stops at a full-height ridge beside the booklet.
    lines += 0.30 * line(p.x + 55.4, 0.22);
    lines += 0.12 * line(p.x + 57.0, 0.15);

    float tabs = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 c = vec2(i < 2 ? -24.0 : 40.0, (i == 0 || i == 2) ? 61.0 : -61.0);
      float d = length((p - c) * vec2(0.72, 1.0)) - 5.2;
      tabs += fill(d) * 0.10 + 0.38 * line(d, 0.16);
    }
    float a = glare * 0.62 + lines + tabs * (1.0 - bevel);
    a = clamp(a, 0.0, 0.96) * uOpacity;
    gl_FragColor = vec4(vec3(a), a);
  }
`;

/** Side walls of the case. aSize is the face size in mm, so edges keep a constant width. */
export const WALL_VERTEX = /* glsl */ `
  attribute vec2 aSize;
  varying vec2 vSize;
  ${VARYINGS}
  void main() {
    vUv = uv;
    vSize = aSize;
    vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const WALL_FRAGMENT = /* glsl */ `
  varying vec2 vSize;
  ${VARYINGS}
  ${STUDIO}
  ${LINE}
  void main() {
    vec2 m = vUv * vSize;
    vec2 e = min(m, vSize - m);
    float edge = min(e.x, e.y);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    float light = studio(reflect(-v, n));
    float c = 0.055 + light * 0.30 + 0.42 * line(edge - 0.25, 0.3);
    gl_FragColor = vec4(vec3(min(c, 0.95)), 1.0);
  }
`;

/** Black tray: ribbed bar by the hinge, moulded recess and the toothed hub. */
export const TRAY_FRAGMENT = /* glsl */ `
  ${VARYINGS}
  ${STUDIO}
  ${LINE}
  void main() {
    vec2 p = vLocal.xy;
    vec3 v = normalize(cameraPosition - vWorld);
    vec2 q = p - vec2(7.5, 0.0);
    float r = length(q);
    vec2 rd = q / max(r, 0.001);
    vec3 n = normalize(vNormalW);
    // The recess is a shallow dish: its rim faces the centre on one side and the light on the other.
    float rim = smoothstep(58.5, 60.0, r) * (1.0 - smoothstep(61.0, 62.6, r));
    float step2 = smoothstep(21.0, 21.8, r) * (1.0 - smoothstep(22.2, 23.2, r));
    n = normalize(n + vec3(-rd * 0.9 * rim + rd * 0.8 * step2, 0.0));
    float light = studio(reflect(-v, n));
    float c = 0.030 + light * 0.10 + rim * 0.05 + step2 * 0.05;
    c += r < 58.5 ? 0.012 : 0.0;

    float ribs = 0.5 + 0.5 * cos(p.y * 6.2831 / 2.1);
    float bar = smoothstep(-68.2, -67.8, p.x) * (1.0 - smoothstep(-59.2, -58.8, p.x)) * step(abs(p.y), 58.0);
    c = mix(c, 0.045 + 0.17 * pow(ribs, 3.0), bar);
    c += 0.12 * line(p.x + 57.5, 0.2);

    float ang = atan(q.y, q.x);
    float teeth = smoothstep(-0.2, 0.2, cos(ang * 12.0));
    float hub = 1.0 - smoothstep(7.0, 7.3, r);
    float inner = 1.0 - smoothstep(3.0, 3.4, r);
    c = mix(c, 0.10 + 0.16 * teeth, hub);
    c = mix(c, 0.03, inner);
    c += 0.3 * line(r - 7.2, 0.18);
    gl_FragColor = vec4(vec3(c), 1.0);
  }
`;

/** Booklet: cover on the front (grey until held), plain paper on the back. */
export const COVER_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uColour;
  uniform float uHasMap;
  uniform vec3 uShadow; // disc centre in case millimetres, and strength
  ${VARYINGS}
  void main() {
    vec2 e = min(vUv, 1.0 - vUv) * 120.0;
    float inset = mix(0.62, 1.0, smoothstep(0.0, 2.2, min(e.x, e.y)));
    if (!gl_FrontFacing) {
      gl_FragColor = vec4(vec3(0.80 * inset), 1.0);
      return;
    }
    vec3 c = mix(vec3(0.09), texture2D(uMap, vUv).rgb, uHasMap);
    float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(g), c, uColour);
    float d = length(vLocal.xy - uShadow.xy);
    float shade = 1.0 - uShadow.z * (1.0 - smoothstep(54.0, 78.0, d));
    gl_FragColor = vec4(c * inset * shade, 1.0);
  }
`;

/**
 * Aluminium disc with black screen print. The light sectors depend on the screen angle, not on the
 * disc angle, so they stay put while the print turns underneath, as on a real CD.
 */
export const DISC_VERTEX = /* glsl */ `
  varying vec2 vArm;
  ${VARYINGS}
  void main() {
    vUv = uv;
    vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vArm = (w - modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const DISC_FRAGMENT = /* glsl */ `
  uniform sampler2D uPrint;
  uniform sampler2D uPrintNext;
  uniform float uMix;
  uniform float uOpacity;
  varying vec2 vArm;
  ${VARYINGS}
  ${LINE}
  const float PI = 3.14159265;
  float sector(float a, float c, float w) {
    float d = mod(a - c + PI * 0.5, PI) - PI * 0.5;
    return exp(-(d * d) / (w * w));
  }
  void main() {
    float r = length(vLocal.xy);
    float a = atan(vArm.y, vArm.x);
    // Tilting the disc swings the highlights, twice as fast as the disc itself moves.
    float swing = vNormalW.x * 1.6 - vNormalW.y * 1.1;
    float s1 = sector(a, 0.92 + swing, 0.30);
    float s2 = sector(a, 1.62 + swing * 1.2, 0.09);
    float s3 = sector(a, 0.30 + swing * 0.8, 0.12);
    float s4 = sector(a, 2.45 + swing, 0.20);
    float metal = 0.30 + 0.62 * s1 + 0.26 * s2 + 0.22 * s3 + 0.16 * s4;
    metal *= 0.93 + 0.07 * smoothstep(22.0, 58.0, r);
    metal += 0.018 * sin(r * 1.9) * sin(r * 0.37);

    vec4 print = mix(texture2D(uPrint, vUv), texture2D(uPrintNext, vUv), uMix);
    float inked = 0.035 + 0.13 * s1 + 0.05 * s2 + 0.04 * s3;
    float white = print.g / max(print.a, 0.01);
    float c = mix(metal, mix(inked, 0.95, white), print.a);
    float alpha = 1.0;

    // Mirror band and clear hub.
    float band = 1.0 - smoothstep(22.4, 22.7, r);
    c = mix(c, 0.16 + 0.55 * s1 + 0.3 * s3, band);
    float clear = 1.0 - smoothstep(18.6, 18.9, r);
    float hubLight = 0.12 + 0.35 * s1 + 0.2 * s2;
    c = mix(c, hubLight, clear);
    alpha = mix(alpha, 0.62, clear);
    float rings = line(r - 18.7, 0.12) * 0.5 + line(r - 16.6, 0.25) * 0.35 + line(r - 11.0, 0.12) * 0.22;
    c += rings * (0.45 + 0.8 * s1);

    // Clear outer lip catches the light all the way round.
    float lip = smoothstep(58.6, 58.9, r);
    c = mix(c, 0.22 + 0.7 * s1 + 0.4 * s4, lip);
    c += 0.5 * line(r - 59.7, 0.25) + 0.45 * line(r - 7.8, 0.2);

    alpha *= uOpacity;
    gl_FragColor = vec4(vec3(clamp(c, 0.0, 1.0)) * alpha, alpha);
  }
`;

/** Ring of 60 ticks around the disc: passed ones white, the rest dim. Twelve o'clock is zero. */
export const TICKS_FRAGMENT = /* glsl */ `
  uniform float uRatio;
  uniform float uOpacity;
  ${VARYINGS}
  void main() {
    vec2 p = vLocal.xy;
    float r = length(p);
    float turn = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
    float n = turn * 60.0;
    float i = floor(n + 0.5);
    float across = abs(n - i) / 60.0 * 6.2831853 * r;
    float major = mod(i, 15.0) < 0.5 ? 1.0 : 0.0;
    float f = max(fwidth(p.x) + fwidth(p.y), 0.0001) * 0.6;
    float inner = 63.4;
    float outer = mix(66.0, 68.2, major);
    float m = (1.0 - smoothstep(0.24, 0.24 + f, across))
      * smoothstep(inner - f, inner, r) * (1.0 - smoothstep(outer, outer + f, r));
    float on = (mod(i, 60.0) / 60.0) <= uRatio + 0.0005 ? 1.0 : 0.38;
    float a = m * on * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vec3(a), a);
  }
`;

/** One printed spine, cut from an atlas of uGrid columns and rows. Shared by the shelf and the open case. */
const SPINE_SAMPLE = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  vec3 spinePrint(float index, vec2 along) {
    float col = floor(index / uGrid.y);
    float row = index - col * uGrid.y;
    vec2 uv = vec2((along.x + col) / uGrid.x, 1.0 - (row + 1.0 - along.y) / uGrid.y);
    return texture2D(uAtlas, uv).rgb;
  }
  vec3 spineInk(float index, vec2 along) {
    vec3 c = spinePrint(index, along);
    return vec3(dot(c, vec3(0.2126, 0.7152, 0.0722)));
  }
  vec3 spineFace(vec2 face, float index, float light) {
    vec3 c = spineInk(index, vec2(1.0 - face.y, face.x));
    vec2 e = min(face, 1.0 - face) * vec2(10.4, 125.0);
    float edge = min(e.x, e.y);
    c *= mix(0.55, 1.0, smoothstep(0.1, 1.1, edge));
    c += 0.30 * line(edge - 0.2, 0.18) + light * 0.10;
    return c;
  }
`;

export const SPINE_FRAGMENT = /* glsl */ `
  uniform float uIndex;
  uniform float uBlank;
  ${VARYINGS}
  ${STUDIO}
  ${LINE}
  ${SPINE_SAMPLE}
  void main() {
    vec3 v = normalize(cameraPosition - vWorld);
    float light = studio(reflect(-v, normalize(vNormalW)));
    gl_FragColor = vec4(mix(min(spineFace(vUv, uIndex, light), 1.0), vec3(1.0), uBlank), 1.0);
  }
`;

export const SHELF_VERTEX = /* glsl */ `
  attribute float aIndex;
  varying float vIndex;
  varying vec3 vNormalL;
  ${VARYINGS}
  void main() {
    vUv = uv;
    vIndex = aIndex;
    vNormalL = normal;
    vLocal = position;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const SHELF_FRAGMENT = /* glsl */ `
  uniform float uPlaying; // index of the case whose song is in the player, -1 for none
  uniform float uPlayed; // how far that song is, 0 to 1
  uniform float uActive; // index under the pointer or focus, -1 for none
  uniform vec3 uLamp; // x, y in stage pixels and reach
  varying float vIndex;
  varying vec3 vNormalL;
  ${VARYINGS}
  ${STUDIO}
  ${LINE}
  ${SPINE_SAMPLE}
  void main() {
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 c;
    if (vNormalL.z > 0.5) {
      float light = studio(reflect(-v, normalize(vNormalW)));
      c = spineFace(vUv, vIndex, light);
      if (abs(vIndex - uPlaying) < 0.5) {
        // Only the small cover is printed in colour, so the whole spine can show it.
        c = mix(c, spinePrint(vIndex, vec2(1.0 - vUv.y, vUv.x)), 0.92);
        float ink = 1.0 - step(0.5, spineInk(vIndex, vec2(0.6, 0.06)).r);
        float done = step(1.0 - uPlayed, vUv.y);
        c = mix(c, vec3(mix(1.0 - ink, ink, done)), fill(vUv.x - 0.085) * done);
      }
      if (abs(vIndex - uActive) < 0.5) {
        vec2 e = min(vUv, 1.0 - vUv) * vec2(10.4, 125.0);
        float ground = spineInk(vIndex, vec2(0.6, 0.06)).r;
        c = mix(c, vec3(1.0 - step(0.5, ground)), line(min(e.x, e.y) - 0.55, 0.28));
      }
    } else {
      // Sides fall away into the shelf.
      float depth = smoothstep(-34.0, 0.0, vLocal.z);
      c = vec3(0.02 + 0.20 * depth * depth);
    }
    // A soft lamp follows the pointer along the shelf.
    vec2 off = (vWorld.xy - uLamp.xy) / uLamp.z;
    float lamp = 0.70 + 0.30 * exp(-dot(off, off));
    gl_FragColor = vec4(min(c, 1.0) * lamp, 1.0);
  }
`;
