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
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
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
  gl_FragColor = vec4(color, 1.0);
}
`

/** A soft morning sky for Daylight. */
const light = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.95, 0.94, 0.99), vec3(0.68, 0.80, 0.98), smoothstep(0.1, 1.0, uv.y));
  color += vec3(0.10, 0.06, 0.02) * exp(-3.0 * length(p - vec2(wide * 0.85, 0.95)));
  float cloud = fbm(p * vec2(2.2, 3.6) + vec2(t * 0.02, 0.0) + 0.6 * fbm(p * 3.0 - t * 0.012));
  float body = smoothstep(0.45, 0.75, cloud);
  color = mix(color, mix(vec3(0.89, 0.90, 0.98), vec3(1.0), smoothstep(0.55, 0.8, cloud)), body * 0.85);
  gl_FragColor = vec4(color, 1.0);
}
`

/** A clear night: stars, a moving aurora and far hills. */
const dark = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(0.055, 0.080, 0.14), vec3(0.010, 0.016, 0.040), uv.y);

  for (int layer = 0; layer < 2; layer++) {
    float grid = layer == 0 ? 28.0 : 55.0;
    vec2 cell = floor(p * grid), f = fract(p * grid) - 0.5;
    float seed = hash(cell + float(layer) * 31.0);
    if (seed > 0.88) {
      vec2 at = vec2(hash(cell + 1.3), hash(cell + 2.9)) - 0.5;
      float twinkle = 0.65 + 0.35 * sin(t * (1.0 + 3.0 * hash(cell + 4.0)) + seed * 40.0);
      color += vec3(0.8, 0.86, 1.0) * smoothstep(0.09, 0.0, length(f - at * 0.7)) * twinkle * (layer == 0 ? 0.9 : 0.55);
    }
  }

  // The aurora hangs in curtains.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    float base = 0.66 + 0.13 * n + 0.12 * (fbm(vec2(p.x * 1.6 + t * 0.04 + n * 7.0, n)) - 0.5);
    float above = uv.y - base;
    float curtain = smoothstep(-0.02, 0.02, above) * exp(-max(above, 0.0) * 8.0);
    float streak = 0.35 + 0.65 * noise(vec2(p.x * 26.0 + t * 0.3 + n * 3.0, t * 0.1));
    color += mix(vec3(0.05, 0.55, 0.40), vec3(0.25, 0.20, 0.65), clamp(above * 7.0 + n * 0.4, 0.0, 1.0)) * curtain * streak * 0.55;
  }

  float far = 0.14 + 0.09 * fbm(vec2(p.x * 2.4, 2.0));
  float near = 0.07 + 0.07 * fbm(vec2(p.x * 4.0, 8.0));
  color = mix(color, vec3(0.030, 0.050, 0.085), smoothstep(far + 0.003, far, uv.y));
  color = mix(color, vec3(0.012, 0.020, 0.038), smoothstep(near + 0.003, near, uv.y));
  gl_FragColor = vec4(color, 1.0);
}
`

/** A warm sky with a low sun, drifting clouds and golden fields. */
const sunlight = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;
  vec3 color = mix(vec3(1.0, 0.86, 0.55), vec3(0.62, 0.80, 0.96), smoothstep(0.22, 0.95, uv.y));

  vec2 sun = vec2(wide * 0.78, 0.86);
  float d = length(p - sun);
  color += vec3(1.0, 0.72, 0.30) * exp(-4.5 * d) * 0.65;
  vec2 to = p - sun;
  float beams = noise(vec2(atan(to.y, to.x) * 9.0 + t * 0.12, 1.0));
  color += vec3(1.0, 0.85, 0.5) * beams * exp(-2.4 * d) * 0.18;
  color = mix(color, vec3(1.0, 0.98, 0.86), smoothstep(0.075, 0.062, d));

  float cloud = fbm(p * vec2(2.4, 4.2) + vec2(t * 0.025, 0.0) + 0.7 * fbm(p * 3.2 - t * 0.015));
  float body = smoothstep(0.47, 0.74, cloud) * smoothstep(0.3, 0.6, uv.y);
  color = mix(color, mix(vec3(0.98, 0.80, 0.55), vec3(1.0, 0.97, 0.90), smoothstep(0.52, 0.8, cloud)), body * 0.9);

  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float hill = 0.20 - 0.065 * n + 0.07 * fbm(vec2(p.x * (1.7 + n) + n * 5.0, n));
    if (uv.y < hill) {
      vec3 grass = mix(vec3(0.86, 0.66, 0.30), vec3(0.62, 0.40, 0.12), n / 2.0);
      // Stalks of grain, bending in the wind.
      float sway = sin(t * 1.3 + p.x * 9.0) * 0.012 * (hill - uv.y) * 8.0;
      float stalks = noise(vec2((p.x + sway) * (90.0 - n * 18.0), uv.y * 22.0));
      color = grass * (0.82 + 0.36 * stalks);
    }
  }
  gl_FragColor = vec4(color, 1.0);
}
`

/** A storm: rolling clouds, slanting rain and, now and then, a bolt. The flash is gentle. */
const lightning = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float wide = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * wide, uv.y);
  float t = u_time;

  float strike = floor(t / 7.0);
  float since = mod(t, 7.0) - 1.0;
  float flash = since > 0.0 ? exp(-since * 4.0) * smoothstep(0.0, 0.08, since) : 0.0;
  float x = (0.2 + 0.6 * hash(vec2(strike, 3.0))) * wide;

  float churn = fbm(p * 2.2 + vec2(t * 0.05, -t * 0.02) + 1.4 * fbm(p * 3.1 - t * 0.04));
  vec3 color = mix(vec3(0.020, 0.015, 0.075), vec3(0.16, 0.12, 0.34), churn * smoothstep(0.1, 0.9, uv.y) * 1.35);
  color += vec3(0.40, 0.34, 0.75) * flash * churn * exp(-2.0 * abs(p.x - x)) * smoothstep(0.3, 1.0, uv.y);

  float path = x + (fbm(vec2(uv.y * 7.0, strike * 9.0)) - 0.5) * 0.42 + (noise(vec2(uv.y * 40.0, strike)) - 0.5) * 0.025;
  float bolt = 0.0022 / (abs(p.x - path) + 0.0015);
  float reach = smoothstep(0.2, 0.32, uv.y);
  color += vec3(0.85, 0.80, 1.0) * min(bolt, 1.2) * flash * reach;

  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 q = vec2(p.x + uv.y * 0.16, uv.y);
    q *= vec2(55.0 + 45.0 * n, 5.0 + 3.0 * n);
    q.y += t * (7.0 + 3.0 * n);
    float column = floor(q.x);
    q.y += hash(vec2(column, n)) * 20.0;
    float drop = step(0.86, hash(vec2(column, floor(q.y)))) * smoothstep(0.5, 0.0, abs(fract(q.x) - 0.5)) * fract(q.y);
    color += vec3(0.45, 0.50, 0.80) * drop * (0.22 - 0.08 * n);
  }

  float ridge = 0.08 + 0.09 * fbm(vec2(p.x * 3.0, 4.0));
  color = mix(color, vec3(0.012, 0.010, 0.035) + vec3(0.1, 0.09, 0.2) * flash, smoothstep(ridge + 0.003, ridge, uv.y));
  gl_FragColor = vec4(color, 1.0);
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
  gl_FragColor = vec4(color, 1.0);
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
  }
  gl_FragColor = vec4(color, 1.0);
}
`

export const SCENES: Record<(typeof THEMES)[number]['id'], string> = { light, dark, sunlight, ocean, lightning, armour, cricket }
