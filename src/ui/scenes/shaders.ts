/**
 * One moving picture for each look, worked out pixel by pixel on the graphics chip.
 * `uv` runs from the bottom left (0, 0) to the top right (1, 1); `p` is the same but keeps circles round.
 */
import type { THEMES } from '../themes.ts'

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  /* Turning each layer hides the square grid the noise is built on. */
  mat2 turn = mat2(1.62, 1.18, -1.18, 1.62);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = turn * p + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
/* How thick a cloud is at a point, the edges curling slowly. */
float cloudAt(vec2 p, float t) {
  return fbm(p + vec2(t, 0.0) + 0.65 * vec2(fbm(p * 1.4 - t * 0.6), fbm(p * 1.4 + 4.0 + t * 0.4)));
}
/* A grain of noise finer than one colour step, so that gradients show no bands. */
void finish(vec3 color) {
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy * 0.7 + fract(u_time)) - 0.5) / 160.0, 1.0);
}
`

/** Underwater: light from the surface, moving caustics on the sand, rays and bubbles. */
const ocean = `${HEAD}
/* The bright net that waves throw: the borders between drifting cells. */
float net(vec2 p, float t) {
  vec2 cell = floor(p), f = fract(p);
  float nearest = 8.0, next = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 seed = vec2(hash(cell + o), hash(cell + o + 17.3));
      vec2 r = o + 0.5 + 0.42 * sin(t + 6.2831 * seed) - f;
      float d = dot(r, r);
      if (d < nearest) { next = nearest; nearest = d; } else if (d < next) { next = d; }
    }
  }
  return next - nearest;
}
float caustic(vec2 p, float t) {
  p += 0.55 * vec2(noise(p * 0.7 + t * 0.21), noise(p * 0.7 - t * 0.17 + 5.0));
  float one = 1.0 - smoothstep(0.0, 0.42, net(p, t));
  float two = 1.0 - smoothstep(0.0, 0.42, net(p * 1.37 + 3.1, -t * 1.2));
  return one * one * 0.65 + two * two * 0.45;
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.004, 0.055, 0.11), vec3(0.015, 0.25, 0.37), smoothstep(0.1, 0.75, uv.y));
  color = mix(color, vec3(0.16, 0.62, 0.70), smoothstep(0.72, 1.05, uv.y));

  // The moving surface seen from below.
  float near = 0.14 / max(1.16 - uv.y, 0.05);
  float surface = caustic(vec2((p.x - wide * 0.5) * near * 22.0, near * 15.0 - t * 0.25), t * 0.9);
  color += vec3(0.45, 0.85, 0.9) * surface * smoothstep(0.74, 1.0, uv.y) * 0.5;

  // Rays falling from the sun.
  vec2 from = p - vec2(wide * 0.68, 1.32);
  float angle = atan(from.x, -from.y);
  float rays = noise(vec2(angle * 13.0 + t * 0.22, 0.5)) * noise(vec2(angle * 29.0 - t * 0.15, 3.5));
  color += vec3(0.35, 0.74, 0.78) * rays * smoothstep(0.05, 1.0, uv.y) * 0.62;

  // Sand, further away towards its far edge, with the light net crawling over it.
  float edge = 0.23 + 0.025 * noise(vec2(p.x * 4.0, 1.0));
  if (uv.y < edge) {
    float depth = 0.11 / (edge + 0.035 - uv.y);
    vec2 floorAt = vec2((p.x - wide * 0.5) * depth, depth);
    float grain = fbm(floorAt * vec2(22.0, 30.0));
    vec3 sand = mix(vec3(0.07, 0.16, 0.17), vec3(0.25, 0.33, 0.27), grain);
    sand += vec3(0.45, 0.80, 0.72) * caustic(floorAt * 6.5, t * 0.8) * 0.5;
    color = mix(sand, color, smoothstep(edge - 0.09, edge, uv.y));
  }

  // Specks drifting in the water, near ones larger than far ones.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 drift = p * (34.0 + 30.0 * n) + vec2(t * (0.22 - 0.08 * n), sin(t * 0.3 + p.x * 4.0) * 0.35 + t * 0.12);
    vec2 cell = floor(drift), f = fract(drift) - 0.5;
    float speck = step(0.9, hash(cell + n * 7.0)) * smoothstep(0.16, 0.0, length(f - (vec2(hash(cell + 3.0), hash(cell + 5.0)) - 0.5) * 0.6));
    color += vec3(0.55, 0.8, 0.85) * speck * (0.3 - 0.12 * n);
  }

  // A school of small fish crossing, each with its own beat.
  for (int i = 0; i < 9; i++) {
    float n = float(i);
    float cross = fract(t * 0.028 + hash(vec2(n, 7.0)) * 0.13);
    vec2 at = vec2(cross * (wide + 0.5) - 0.25, 0.56 + 0.13 * hash(vec2(n, 3.0)) + 0.018 * sin(t * 1.7 + n * 2.0));
    vec2 q = (p - at) * vec2(1.0, 1.0);
    float size = 0.010 + 0.006 * hash(vec2(n, 11.0));
    float tail = q.x + size * 1.6;
    q.y += sin(t * 9.0 + n * 4.0) * size * 0.45 * smoothstep(size, -size * 2.0, q.x);
    float body = smoothstep(1.0, 0.75, length(q / vec2(size * 1.8, size * 0.7)));
    float fin = smoothstep(0.0015, 0.0, abs(q.y) - max(0.0, -tail) * 0.75) * step(-size * 1.0, tail) * step(tail, 0.0);
    float fish = max(body, fin);
    color = mix(color, vec3(0.012, 0.09, 0.13), fish * 0.75);
    color += vec3(0.5, 0.8, 0.85) * body * smoothstep(0.0, size * 0.6, q.y) * 0.18;
  }

  // Kelp swaying at both sides.
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float side = step(3.5, n);
    float x = mix(0.015 + 0.028 * mod(n, 4.0), wide - 0.015 - 0.028 * mod(n, 4.0), side);
    float tall = 0.22 + 0.30 * hash(vec2(n, 13.0));
    float up = uv.y / tall;
    if (up < 1.0) {
      float bend = sin(t * 0.8 + uv.y * 9.0 + n * 2.1) * 0.028 * up;
      float leaf = 0.010 * (1.0 - up * 0.7) * (0.65 + 0.35 * abs(sin(uv.y * 70.0 + n)));
      float blade = smoothstep(leaf, leaf * 0.5, abs(p.x - x - bend));
      color = mix(color, mix(vec3(0.010, 0.085, 0.060), vec3(0.04, 0.22, 0.14), up), blade * 0.92);
    }
  }

  // Bubbles rising.
  for (int i = 0; i < 16; i++) {
    float n = float(i);
    float size = 0.003 + 0.011 * pow(hash(vec2(n, 2.2)), 2.0);
    float rise = fract(hash(vec2(n, 5.1)) + t * (0.02 + size * 3.5));
    vec2 centre = vec2(hash(vec2(n, 9.4)) * wide + 0.012 * sin(t * 1.4 + n), rise * 1.1 - 0.05);
    float d = length(p - centre);
    float rim = smoothstep(size, size * 0.8, d) * smoothstep(size * 0.45, size * 0.85, d);
    float shine = smoothstep(size * 0.3, 0.0, length(p - centre - vec2(-size, size) * 0.35));
    color += vec3(0.55, 0.85, 0.92) * (rim * 0.45 + shine * 0.7);
  }

  color *= 1.0 - 0.25 * pow(abs(uv.x - 0.5) * 2.0, 3.0);
  finish(color);
}
`

/** A soft morning sky for Daylight: sunlit clouds, birds and hills fading into haze. */
const light = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.94, 0.93, 0.96), vec3(0.55, 0.72, 0.97), smoothstep(0.12, 1.0, uv.y));

  vec2 sun = vec2(wide * 0.86, 0.95);
  float d = length(p - sun);
  color += vec3(0.20, 0.15, 0.06) * exp(-2.6 * d) + vec3(0.25, 0.22, 0.15) * exp(-11.0 * d);

  // Two layers of cloud. The side facing the sun is bright, the far side in shade.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 q = p * vec2(1.6 + 0.9 * (1.0 - n), 3.4 + 1.6 * (1.0 - n)) + n * 5.3;
    float speed = t * (0.008 + 0.012 * n);
    float thick = cloudAt(q, speed);
    float lit = clamp(0.55 + (thick - cloudAt(q + normalize(sun - p) * 0.16, speed)) * 2.6, 0.0, 1.0);
    float body = smoothstep(0.42, 0.68, thick) * smoothstep(0.18, 0.45, uv.y);
    color = mix(color, mix(vec3(0.70, 0.75, 0.90), vec3(1.0, 0.99, 0.97), lit), body * (0.75 + 0.2 * n));
  }

  // Birds far off, their wings beating.
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    vec2 at = vec2(fract(t * 0.012 + n * 0.043) * (wide + 0.4) - 0.2, 0.74 + 0.035 * hash(vec2(n, 1.0)) + 0.008 * sin(t + n));
    vec2 q = p - at;
    float flap = 0.55 + 0.35 * sin(t * 5.0 + n * 2.0);
    float wing = abs(q.y - sqrt(abs(q.x) * 0.02) * flap + 0.008 * flap);
    color = mix(color, vec3(0.26, 0.32, 0.50), smoothstep(0.0028, 0.0008, wing) * step(abs(q.x), 0.017) * 0.8);
  }

  // Three ridges, each a little darker than the one behind it.
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float ridge = 0.17 - 0.052 * n + 0.09 * fbm(vec2(p.x * (1.5 + 0.6 * n) + n * 11.0, n));
    vec3 land = mix(vec3(0.76, 0.81, 0.93), vec3(0.60, 0.70, 0.84), n / 2.0);
    land = mix(land, vec3(0.92, 0.92, 0.96), smoothstep(ridge - 0.07, 0.0, uv.y) * 0.5);
    color = mix(color, land, smoothstep(ridge + 0.003, ridge - 0.001, uv.y));
  }
  finish(color);
}
`

/** A clear night: the Milky Way, a moon, a moving aurora and mountains standing in mist. */
const dark = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.050, 0.078, 0.14), vec3(0.008, 0.012, 0.034), uv.y);

  // The Milky Way, a soft slanting river with dark lanes of dust.
  float across = (uv.y - 0.78) - (uv.x - 0.5) * 0.42;
  float river = exp(-across * across * 46.0);
  float dust = fbm(p * 7.0 + 3.0);
  color += vec3(0.14, 0.15, 0.24) * river * smoothstep(0.25, 0.85, fbm(p * 4.5)) * (1.0 - 0.7 * smoothstep(0.45, 0.7, dust));

  for (int layer = 0; layer < 3; layer++) {
    float grid = layer == 0 ? 24.0 : layer == 1 ? 52.0 : 110.0;
    vec2 cell = floor(p * grid), f = fract(p * grid) - 0.5;
    float seed = hash(cell + float(layer) * 31.0);
    if (seed > (layer == 2 ? 0.93 - river * 0.12 : 0.89)) {
      vec2 at = vec2(hash(cell + 1.3), hash(cell + 2.9)) - 0.5;
      float twinkle = 0.7 + 0.3 * sin(t * (0.8 + 2.2 * hash(cell + 4.0)) + seed * 40.0);
      vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.75, 0.84, 1.0), hash(cell + 8.0));
      vec2 r = f - at * 0.7;
      float star = smoothstep(layer == 2 ? 0.16 : 0.09, 0.0, length(r));
      if (layer == 0) star += 0.35 * (exp(-90.0 * abs(r.x) - 14.0 * abs(r.y)) + exp(-90.0 * abs(r.y) - 14.0 * abs(r.x)));
      color += tint * star * twinkle * (layer == 0 ? 0.85 : layer == 1 ? 0.55 : 0.28);
    }
  }

  // A star falls now and then.
  float turn = floor(t / 11.0);
  float since = mod(t, 11.0);
  if (since < 1.1) {
    vec2 from = vec2((0.2 + 0.7 * hash(vec2(turn, 1.0))) * wide, 0.93);
    vec2 way = normalize(vec2(-0.8, -0.45));
    vec2 q = p - (from + way * since * 0.55);
    float behind = dot(q, -way);
    float beside = abs(q.x * way.y - q.y * way.x);
    float tail = step(0.0, behind) * exp(-behind * 16.0) * smoothstep(0.0025, 0.0, beside);
    color += vec3(0.85, 0.9, 1.0) * tail * sin(since / 1.1 * 3.14159);
  }

  // The moon, with its grey seas and a halo.
  vec2 moonAt = vec2(wide * 0.80, 0.865);
  float m = length(p - moonAt) / 0.042;
  float seas = fbm((p - moonAt) * 48.0);
  vec3 face = vec3(0.92, 0.92, 0.88) * (0.78 + 0.32 * smoothstep(0.62, 0.38, seas)) * (1.0 - 0.28 * m * m * m);
  color += vec3(0.20, 0.26, 0.42) * exp(-1.7 * max(m - 1.0, 0.0)) * 0.55;
  color = mix(color, face, smoothstep(1.04, 0.96, m));

  // The aurora hangs in curtains.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    float base = 0.58 + 0.12 * n + 0.14 * (fbm(vec2(p.x * 1.6 + t * 0.03 + n * 7.0, n)) - 0.5);
    float above = uv.y - base;
    float curtain = smoothstep(-0.035, 0.03, above) * exp(-max(above, 0.0) * 8.0);
    float streak = 0.3 + 0.7 * fbm(vec2(p.x * 17.0 + t * 0.16 + n * 3.0, t * 0.05));
    color += mix(vec3(0.05, 0.58, 0.42), vec3(0.28, 0.20, 0.66), clamp(above * 7.0 + n * 0.4, 0.0, 1.0)) * curtain * streak * 0.55;
  }

  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float ridge = 0.19 - 0.055 * n + (0.16 - 0.03 * n) * (fbm(vec2(p.x * (1.8 + 0.7 * n) + n * 9.0, n)) - 0.35);
    vec3 rock = mix(vec3(0.050, 0.080, 0.135), vec3(0.008, 0.013, 0.028), n / 2.0);
    float mist = fbm(vec2(p.x * 2.2 - t * 0.014 * (n + 1.0), uv.y * 7.0 + n));
    rock += vec3(0.055, 0.085, 0.135) * smoothstep(ridge - 0.11, ridge - 0.02, uv.y) * 0.25 + vec3(0.06, 0.09, 0.14) * mist * smoothstep(ridge, 0.0, uv.y) * (1.0 - n * 0.4);
    color = mix(color, rock, smoothstep(ridge + 0.003, ridge - 0.001, uv.y));
  }
  finish(color);
}
`

/** A warm evening: sunlit clouds, blue hills, wind running over grain and seeds afloat. */
const sunlight = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(1.0, 0.82, 0.52), vec3(0.55, 0.74, 0.95), smoothstep(0.24, 0.98, uv.y));

  vec2 sun = vec2(wide * 0.78, 0.84);
  float d = length(p - sun);
  color += vec3(1.0, 0.70, 0.28) * exp(-5.0 * d) * 0.45;
  vec2 to = p - sun;
  float turn = atan(to.y, to.x);
  float beams = noise(vec2(turn * 9.0 + t * 0.10, 1.0)) * noise(vec2(turn * 23.0 - t * 0.07, 4.0));
  color += vec3(1.0, 0.86, 0.52) * beams * exp(-2.4 * d) * 0.20;
  color = mix(color, vec3(1.0, 0.98, 0.88), smoothstep(0.070, 0.056, d));
  color += vec3(1.0, 0.85, 0.55) * exp(-abs(to.y) * 120.0 - abs(to.x) * 5.0) * 0.28;

  vec2 q = p * vec2(2.0, 4.4);
  float thick = cloudAt(q, t * 0.014);
  float lit = clamp(0.5 + (thick - cloudAt(q + normalize(sun - p) * 0.18, t * 0.014)) * 3.2, 0.0, 1.0);
  float body = smoothstep(0.50, 0.76, thick) * smoothstep(0.30, 0.56, uv.y);
  color = mix(color, mix(vec3(0.86, 0.60, 0.52), vec3(1.0, 0.95, 0.82), lit), body * 0.9);

  float blue = 0.245 + 0.09 * (fbm(vec2(p.x * 2.1, 3.0)) - 0.4);
  color = mix(color, mix(vec3(0.66, 0.62, 0.72), vec3(0.98, 0.80, 0.60), smoothstep(blue - 0.07, 0.16, uv.y)), smoothstep(blue + 0.003, blue - 0.001, uv.y));

  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float hill = 0.20 - 0.062 * n + 0.07 * fbm(vec2(p.x * (1.7 + n) + n * 5.0, n));
    if (uv.y < hill) {
      vec3 grass = mix(vec3(0.88, 0.68, 0.30), vec3(0.58, 0.37, 0.11), n / 2.0);
      // Gusts run across the field, and the stalks lean with them.
      float gust = noise(vec2(p.x * 2.4 - t * 0.55, uv.y * 9.0 + n));
      float sway = (gust - 0.5) * 0.05 * (1.0 - (hill - uv.y) * 5.0);
      float stalks = noise(vec2((p.x + sway) * (110.0 - n * 24.0), uv.y * (30.0 - n * 6.0)));
      color = grass * (0.76 + 0.42 * stalks + 0.20 * smoothstep(0.45, 0.85, gust));
      color += vec3(0.35, 0.24, 0.06) * smoothstep(0.012, 0.0, hill - uv.y) * stalks;
    }
  }

  // Seeds afloat, catching the light.
  for (int i = 0; i < 18; i++) {
    float n = float(i);
    vec2 at = vec2(fract(hash(vec2(n, 2.0)) + t * (0.006 + 0.012 * hash(vec2(n, 4.0)))) * wide,
                   0.10 + 0.45 * hash(vec2(n, 6.0)) + 0.04 * sin(t * 0.5 + n * 2.7));
    float size = 0.002 + 0.007 * pow(hash(vec2(n, 8.0)), 3.0);
    color += vec3(1.0, 0.92, 0.66) * smoothstep(size, size * 0.2, length(p - at)) * (0.35 + 0.35 * sin(t * 1.3 + n));
  }
  finish(color);
}
`

/** A storm: heavy lit cloud, rain at three depths and, now and then, a forked bolt. */
const lightning = `${HEAD}
float fork(vec2 p, float x, float seed, float from, float lean) {
  float path = x + lean * (1.0 - p.y - from)
    + (fbm(vec2(p.y * 6.0, seed)) - 0.5) * 0.36 + (noise(vec2(p.y * 34.0, seed + 2.0)) - 0.5) * 0.028;
  float away = abs(p.x - path);
  return 0.0016 / (away + 0.0011) + 0.010 / (away + 0.04) * 0.45;
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;

  float strike = floor(t / 8.0);
  float since = mod(t, 8.0) - 1.0;
  // One flash and a soft afterglow. It never flickers quickly.
  float flash = since > 0.0 ? exp(-since * 3.6) * smoothstep(0.0, 0.07, since) : 0.0;
  flash += since > 0.42 ? 0.35 * exp(-(since - 0.42) * 6.0) * smoothstep(0.42, 0.52, since) : 0.0;
  float x = (0.2 + 0.6 * hash(vec2(strike, 3.0))) * wide;

  vec2 q = p * vec2(1.7, 2.6);
  float thick = cloudAt(q, t * 0.035);
  float under = cloudAt(q - vec2(0.0, 0.22), t * 0.035);
  vec3 color = mix(vec3(0.016, 0.014, 0.058), vec3(0.17, 0.14, 0.34), smoothstep(0.30, 0.82, thick) * smoothstep(0.05, 0.85, uv.y));
  color += vec3(0.10, 0.10, 0.20) * clamp((thick - under) * 2.4, 0.0, 1.0) * smoothstep(0.3, 1.0, uv.y);
  color += vec3(0.46, 0.40, 0.82) * flash * smoothstep(0.34, 0.8, thick) * exp(-1.7 * abs(p.x - x)) * smoothstep(0.3, 1.0, uv.y);

  float reach = smoothstep(0.17, 0.30, uv.y);
  float bolt = fork(p, x, strike * 9.0, 0.0, 0.0);
  bolt += 0.55 * fork(p, x, strike * 9.0 + 5.0, 0.35, 0.55) * smoothstep(0.66, 0.60, uv.y) * smoothstep(0.34, 0.45, uv.y);
  bolt += 0.45 * fork(p, x, strike * 9.0 + 8.0, 0.50, -0.6) * smoothstep(0.52, 0.46, uv.y) * smoothstep(0.24, 0.34, uv.y);
  color += vec3(0.86, 0.82, 1.0) * min(bolt, 1.25) * flash * reach;

  for (int i = 0; i < 3; i++) {
    float n = float(i);
    vec2 r = vec2(p.x + uv.y * 0.15, uv.y);
    r *= vec2(38.0 + 42.0 * n, 3.6 + 2.6 * n);
    r.y += t * (6.0 + 2.2 * n);
    float column = floor(r.x);
    r.y += hash(vec2(column, n)) * 20.0;
    float drop = step(0.84, hash(vec2(column, floor(r.y)))) * smoothstep(0.45, 0.0, abs(fract(r.x) - 0.5)) * pow(fract(r.y), 2.0);
    color += (vec3(0.42, 0.48, 0.76) + flash * 0.5) * drop * (0.30 - 0.075 * n);
  }

  float ridge = 0.08 + 0.09 * fbm(vec2(p.x * 3.0, 4.0)) + 0.012 * noise(vec2(p.x * 60.0, 1.0));
  color = mix(color, vec3(0.012, 0.010, 0.033) + vec3(0.035, 0.03, 0.08) * flash, smoothstep(ridge + 0.003, ridge - 0.001, uv.y));
  float haze = fbm(vec2(p.x * 2.0 - t * 0.05, uv.y * 8.0));
  color += vec3(0.09, 0.09, 0.19) * haze * smoothstep(0.24, 0.04, uv.y);
  finish(color);
}
`

/** Brushed red metal plates with gold seams, a moving shine and a blue power light. */
const armour = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;

  // Fine scratches run along the metal.
  float brush = noise(vec2(p.x * 6.0, p.y * 520.0)) * 0.6 + noise(vec2(p.x * 17.0, p.y * 230.0)) * 0.4;
  float curve = 0.5 + 0.5 * cos((uv.x - 0.5) * 3.0);
  vec3 color = mix(vec3(0.10, 0.008, 0.016), vec3(0.34, 0.025, 0.040), curve * uv.y + 0.15);
  color *= 0.82 + 0.34 * brush;

  // Plates: angled seams with a lit lower edge and a gold line.
  float fold = abs(p.x - wide * 0.5);
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    float seam = uv.y - (0.13 + 0.235 * n + (n < 1.5 ? 0.45 : -0.3) * min(fold, 0.22));
    color *= 1.0 - 0.75 * smoothstep(0.007, 0.0, abs(seam));
    color += vec3(0.42, 0.12, 0.10) * smoothstep(0.012, 0.0, abs(seam + 0.011));
    color += vec3(0.85, 0.58, 0.14) * smoothstep(0.0025, 0.0, abs(seam - 0.014));
  }

  // A shine that travels across the metal.
  float sweep = p.x + p.y * 0.5 - mod(t * 0.22, wide + 2.2) + 0.5;
  color += vec3(0.55, 0.22, 0.14) * exp(-sweep * sweep * 22.0) * (0.45 + 0.55 * brush);

  // The power light: rings around a bright heart.
  vec2 heart = p - vec2(wide * 0.5, 0.80);
  float d = length(heart);
  float beat = 0.85 + 0.15 * sin(t * 2.1);
  color = mix(color, vec3(0.05, 0.02, 0.03), smoothstep(0.115, 0.108, d));
  color += vec3(0.75, 0.52, 0.12) * smoothstep(0.006, 0.0, abs(d - 0.112));
  float spokes = smoothstep(0.35, 0.5, abs(fract(atan(heart.y, heart.x) * 10.0 / 6.2831) - 0.5));
  color += vec3(0.35, 0.85, 1.0) * smoothstep(0.012, 0.0, abs(d - 0.078)) * (0.35 + 0.65 * (1.0 - spokes)) * beat;
  color += vec3(0.75, 0.96, 1.0) * smoothstep(0.045, 0.02, d) * beat;
  color += vec3(0.20, 0.65, 0.95) * exp(-d * 9.0) * 0.45 * beat;
  // Rivets along the middle of each plate, and a second, slower reflection.
  vec2 rivet = vec2(fract(fold * 9.0) - 0.5, (uv.y - 0.245) * 9.0);
  float bump = length(vec2(rivet.x, mod(rivet.y + 0.5, 2.115) - 0.5));
  color *= 1.0 - 0.45 * smoothstep(0.16, 0.10, bump) * step(0.14, fold);
  color += vec3(0.45, 0.20, 0.14) * smoothstep(0.08, 0.02, length(vec2(rivet.x + 0.03, mod(rivet.y + 0.46, 2.115) - 0.5))) * step(0.14, fold);
  float glint = p.x - p.y * 0.35 - 0.6 - 0.35 * sin(t * 0.13);
  color += vec3(0.30, 0.06, 0.05) * exp(-glint * glint * 9.0) * curve;
  finish(color);
}
`

/** A night match: floodlights, a full crowd and striped grass, in red and black. */
const cricket = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.10, 0.015, 0.025), vec3(0.012, 0.012, 0.022), smoothstep(0.45, 1.0, uv.y));

  // The stands: rows of people, with flags and phone lights.
  float roof = 0.50 + 0.035 * cos((uv.x - 0.5) * 3.1);
  if (uv.y > 0.24 && uv.y < roof) {
    vec2 grid = vec2(p.x * 75.0, uv.y * 105.0);
    grid.x += mod(floor(grid.y), 2.0) * 0.5;
    vec2 seat = floor(grid);
    float who = hash(seat);
    vec3 shirt = who > 0.55 ? vec3(0.55, 0.03, 0.07) : who > 0.3 ? vec3(0.10, 0.09, 0.11) : vec3(0.42, 0.30, 0.10);
    float body = smoothstep(0.5, 0.2, length(fract(grid) - 0.5));
    color = mix(vec3(0.035, 0.015, 0.022), shirt * (0.6 + 0.5 * hash(seat + 3.0)), body);
    float lamp = step(0.985, hash(seat + 7.0)) * pow(0.5 + 0.5 * sin(t * 2.5 + who * 50.0), 6.0);
    color += vec3(1.0, 0.92, 0.75) * lamp * body;
    color *= 0.55 + 0.45 * smoothstep(0.24, 0.42, uv.y);
  }
  color += vec3(0.75, 0.55, 0.18) * smoothstep(0.004, 0.0, abs(uv.y - roof));

  // Grass, mown in stripes that run to the far side.
  if (uv.y < 0.24) {
    float depth = 0.12 / (0.27 - uv.y);
    float across = (p.x - wide * 0.5) * depth;
    float stripe = step(0.5, fract(across * 2.6));
    float blades = noise(vec2(across * 120.0, depth * 90.0));
    color = mix(vec3(0.020, 0.13, 0.050), vec3(0.035, 0.19, 0.065), stripe) * (0.8 + 0.4 * blades);
    color += vec3(0.22, 0.02, 0.03) * smoothstep(0.205, 0.215, uv.y) * smoothstep(0.24, 0.228, uv.y);
    color = mix(color, vec3(0.85, 0.85, 0.82), smoothstep(0.004, 0.0, abs(uv.y - 0.2)));
  }

  // Floodlights with their beams.
  for (int i = 0; i < 2; i++) {
    float side = float(i);
    vec2 lampAt = vec2(mix(0.1, wide - 0.1, side), 0.87);
    vec2 to = p - lampAt;
    float angle = atan(to.x, -to.y) + (side * 2.0 - 1.0) * 0.5;
    float beam = exp(-angle * angle * 9.0) * smoothstep(0.0, 0.2, -to.y) * exp(-length(to) * 2.2);
    color += vec3(0.55, 0.52, 0.45) * beam * (0.3 + 0.08 * noise(vec2(angle * 14.0, t * 0.4)));
    color += vec3(1.0, 0.93, 0.80) * exp(-length(to) * 22.0) * 0.9;
    vec2 bulbs = to * 62.0;
    float panel = step(abs(bulbs.x), 3.0) * step(abs(bulbs.y), 2.0);
    color += vec3(1.0, 0.97, 0.9) * panel * smoothstep(0.45, 0.1, length(fract(bulbs) - 0.5));
    color = mix(color, vec3(0.12, 0.11, 0.12), step(abs(to.x), 0.006) * step(to.y, -0.035) * step(roof, uv.y));
    // The glare a camera sees: a long streak and short spokes.
    color += vec3(1.0, 0.9, 0.75) * (exp(-abs(to.y) * 160.0 - abs(to.x) * 7.0) * 0.35 + exp(-abs(to.x) * 200.0 - abs(to.y) * 14.0) * 0.25);
  }
  // Haze drifting under the lights.
  float haze = fbm(vec2(p.x * 2.4 - t * 0.04, uv.y * 4.0 + t * 0.01));
  color += vec3(0.13, 0.10, 0.09) * haze * smoothstep(0.2, 0.55, uv.y) * smoothstep(1.0, 0.6, uv.y);
  finish(color);
}
`

/** Night on a clear grid: two slow ribbons of light, far points, and a floor running to the horizon. */
const nova = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.020, 0.030, 0.085), vec3(0.045, 0.058, 0.155), uv.y);

  for (int i = 0; i < 2; i++) {
    float n = float(i);
    float middle = 0.80 - 0.20 * n + 0.07 * sin(p.x * (2.6 - n) + t * (0.12 + 0.05 * n) + n * 2.0)
      + 0.10 * (fbm(vec2(p.x * 1.7 + t * 0.03, n * 7.0)) - 0.5);
    float off = uv.y - middle;
    float ribbon = exp(-off * off * (off > 0.0 ? 160.0 : 1500.0));
    float strands = 0.55 + 0.9 * noise(vec2(p.x * 26.0 + t * 0.2 * (n + 1.0), uv.y * 2.0));
    color += mix(vec3(0.05, 0.42, 0.55), vec3(0.34, 0.20, 0.68), n) * ribbon * strands * 0.42;
  }

  for (int i = 0; i < 26; i++) {
    float n = float(i);
    vec2 at = vec2(hash(vec2(n, 3.0)) * wide, 0.34 + 0.66 * hash(vec2(n, 5.0)));
    float size = 0.0016 + 0.0026 * pow(hash(vec2(n, 7.0)), 3.0);
    color += vec3(0.75, 0.85, 1.0) * smoothstep(size, size * 0.2, length(p - at)) * (0.35 + 0.3 * sin(t * 0.9 + n * 3.0));
  }

  float horizon = 0.30;
  if (uv.y < horizon) {
    float deep = horizon - uv.y;
    vec2 floorAt = vec2((p.x - wide * 0.5) / (deep + 0.02), 0.34 / (deep + 0.02) + t * 0.16);
    vec2 cell = abs(fract(floorAt * vec2(1.6, 1.0)) - 0.5);
    float grid = max(smoothstep(0.47, 0.5, cell.x), smoothstep(0.45, 0.5, cell.y));
    color += vec3(0.10, 0.34, 0.60) * grid * smoothstep(0.0, 0.22, deep) * 0.34;
  }
  color += vec3(0.20, 0.22, 0.62) * exp(-abs(uv.y - horizon) * 38.0) * 0.30;
  finish(color);
}
`

export const SCENES: Record<(typeof THEMES)[number]['id'], string> = { nova, light, dark, sunlight, ocean, lightning, armour, cricket }
