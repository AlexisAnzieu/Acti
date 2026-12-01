import type { LandmarkKind, PlantKind, Scene } from "./scenes";

// Everything is drawn in a strip 180 units high, whatever the screen size.
export const VIEW_HEIGHT = 180;
const HORIZON = 96;
const SHORE = 22; // how far down a lake reaches, below the horizon
const RAIL = 146;
const VERGE = 155;

// How fast each distance scrolls, compared to the track.
const FAR_SPEED = 0.1;
const MID_SPEED = 0.4;
const BLEND = 130;

const ENGINE = 70;
const COUPLING = 5;
/** Length of the two locomotives added in Jasper. */
export const EXTRA_LENGTH = 2 * (ENGINE + COUPLING);

/** A landscape and where it begins along the track. */
export type Stop = { scene: Scene; start: number };

export type Frame = {
  width: number;
  /** Distance travelled along the track. */
  distance: number;
  /** Nose of the locomotive, in screen units. */
  head: number;
  /** How far the reader pulls the train away from its place. */
  pull: number;
  /** End of the last landscape. */
  end: number;
  /** 0: one locomotive, 1: three. */
  extraEngines: number;
  stops: Stop[];
};

type RGB = [number, number, number];
type Ctx = CanvasRenderingContext2D;

const rgbCache: Record<string, RGB> = {};
const rgb = (hex: string): RGB => {
  if (!rgbCache[hex]) {
    const value = parseInt(hex.slice(1), 16);
    rgbCache[hex] = [value >> 16, (value >> 8) & 255, value & 255];
  }
  return rgbCache[hex];
};
const css = ([r, g, b]: RGB) => `rgb(${r | 0},${g | 0},${b | 0})`;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Stable pseudo-random number between 0 and 1. */
const hash = (n: number, salt = 0) => {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

type Blend = { a: Scene; b: Scene; t: number };

/** Which landscapes are found at a given place, and in which proportion. */
const blendAt = (stops: Stop[], end: number, m: number): Blend => {
  let i = 0;
  while (i < stops.length - 1 && stops[i + 1].start <= m) i++;
  const here = stops[i];
  const next = stops[i + 1];
  const previous = stops[i - 1];
  const length = (next ? next.start : Math.max(end, here.start + 600)) - here.start;
  if (next) {
    const half = Math.min(BLEND, length / 2);
    const d = m - next.start;
    if (d > -half) return { a: here.scene, b: next.scene, t: smooth((d + half) / (2 * half)) };
  }
  if (previous) {
    const half = Math.min(BLEND, (here.start - previous.start) / 2);
    const d = m - here.start;
    if (d < half) return { a: previous.scene, b: here.scene, t: smooth((d + half) / (2 * half)) };
  }
  return { a: here.scene, b: here.scene, t: 0 };
};

type NumericKey = {
  [K in keyof Scene]-?: Scene[K] extends number ? K : never;
}[keyof Scene];
type ColorKey = "skyTop" | "skyLow" | "light" | "sun" | "far" | "mid" | "ground" | "front" | "waterColor";

const num = ({ a, b, t }: Blend, key: NumericKey) => mix(a[key], b[key], t);
const col = ({ a, b, t }: Blend, key: ColorKey) => mixRgb(rgb(a[key]), rgb(b[key]), t);

const hills = (x: number) =>
  0.55 + 0.27 * Math.sin(x * 0.0131) + 0.18 * Math.sin(x * 0.031 + 1.3);

const PEAK = 38;
const peaks = (x: number) => {
  const i = Math.floor(x / PEAK);
  const height = (n: number) => (n % 2 === 0 ? 0.6 + 0.4 * hash(n, 3) : 0.18 + 0.32 * hash(n, 4));
  return mix(height(i), height(i + 1), x / PEAK - i);
};

export const drawFrame = (ctx: Ctx, frame: Frame) => {
  const { width: W, distance, head, pull, end, stops, extraEngines } = frame;
  const now = blendAt(stops, end, distance);
  const light = col(now, "light");
  const night = num(now, "night");

  const lit = (color: RGB): RGB => [
    (color[0] * light[0]) / 255,
    (color[1] * light[1]) / 255,
    (color[2] * light[2]) / 255,
  ];
  const paint: Record<string, string> = {};
  const c = (hex: string) => paint[hex] || (paint[hex] = css(lit(rgb(hex))));

  // Place along the track seen at a given abscissa of the screen.
  const placeAt = (x: number) => distance + x - head;
  const at = (x: number) => blendAt(stops, end, placeAt(x));

  // Sampled once: the five layers below all need it.
  const STEP = 5;
  const samples: Blend[] = [];
  for (let x = -STEP; x <= W + STEP; x += STEP) samples.push(at(x));
  const sampleAt = (x: number) =>
    samples[Math.min(samples.length - 1, Math.max(0, Math.round((x + STEP) / STEP)))];

  const acrossGradient = (key: ColorKey) => {
    const gradient = ctx.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i <= 14; i++) {
      gradient.addColorStop(i / 14, css(lit(col(sampleAt((W * i) / 14), key))));
    }
    return gradient;
  };

  const fillBelow = (top: (x: number, blend: Blend) => number, bottom: number) => {
    ctx.beginPath();
    ctx.moveTo(-STEP, bottom);
    samples.forEach((blend, i) => {
      const x = (i - 1) * STEP;
      ctx.lineTo(x, top(x, blend));
    });
    ctx.lineTo(W + STEP, bottom);
    ctx.closePath();
    ctx.fill();
  };

  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const poly = (fill: string, ...points: number[]) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  const oval = (x: number, y: number, rx: number, ry: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const line = (stroke: string, w: number, ...points: number[]) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  };
  const glow = (alpha: number, draw: () => void) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };

  /* ---------------------------------------------------------------- Sky */

  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 10);
  sky.addColorStop(0, css(col(now, "skyTop")));
  sky.addColorStop(1, css(col(now, "skyLow")));
  rect(0, 0, W, VIEW_HEIGHT, "#000");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, VIEW_HEIGHT);

  glow(clamp01((night - 0.4) / 0.6), () => {
    const count = Math.ceil(W / 22);
    for (let i = 0; i < count; i++) {
      const size = 0.5 + hash(i, 1) * 0.8;
      oval(hash(i, 2) * W, hash(i, 5) * 78, size, size, "#FFFFFF");
    }
    oval(W * 0.86, 28, 10, 10, "#FBF6DC");
    oval(W * 0.86 + 4, 25, 8.5, 8.5, css(mixRgb(rgb("#0B1533"), rgb("#2A3A6E"), 0.3)));
  });

  const sunY = num(now, "sunY");
  const sunColor = css(col(now, "sun"));
  glow(0.28, () => oval(W * 0.74, sunY, 26, 26, sunColor));
  oval(W * 0.74, sunY, 15, 15, sunColor);

  glow(num(now, "clouds") * 0.85, () => {
    const spacing = 170;
    const offset = distance * 0.05;
    for (let i = Math.floor(offset / spacing) - 1; i * spacing - offset < W + 80; i++) {
      const x = i * spacing - offset + hash(i, 6) * 90;
      const y = 16 + hash(i, 7) * 34;
      const s = 0.7 + hash(i, 8) * 0.6;
      const fill = css(mixRgb(rgb("#FFFFFF"), col(now, "skyLow"), 0.35));
      oval(x, y, 24 * s, 4.5 * s, fill);
      oval(x - 7 * s, y - 4 * s, 10 * s, 6 * s, fill);
      oval(x + 7 * s, y - 3 * s, 8 * s, 5 * s, fill);
    }
  });

  /* ----------------------------------------------------------- Horizon */

  const farOffset = distance * FAR_SPEED;
  const farTop = (x: number, blend: Blend) => {
    const X = x + farOffset;
    return HORIZON + 4 - num(blend, "farHeight") * mix(hills(X), peaks(X), num(blend, "farSharp"));
  };
  ctx.fillStyle = acrossGradient("far");
  fillBelow(farTop, HORIZON + 30);

  // Snow: from the ridge down to a jagged line.
  ctx.fillStyle = c("#F7FAFB");
  ctx.beginPath();
  samples.forEach((blend, i) => {
    const x = (i - 1) * STEP;
    ctx.lineTo(x, farTop(x, blend));
  });
  for (let i = samples.length - 1; i >= 0; i--) {
    const x = (i - 1) * STEP;
    const top = farTop(x, samples[i]);
    const snow = num(samples[i], "farSnow");
    const height = HORIZON + 4 - top;
    const X = x + farOffset;
    const jag = 5 * Math.abs(((X / 11) % 2) - 1);
    const depth = snow > 0.02 ? Math.max(0, (height - 34 + 10 * snow) * 0.62 * snow + (height > 34 ? jag : 0)) : 0;
    ctx.lineTo(x, top + depth);
  }
  ctx.closePath();
  ctx.fill();

  /* ------------------------------------------------------------ Plants */

  const windows = (x: number, y: number, w: number, h: number, seed: number) => {
    for (let row = 0; row * 6 + 6 < h; row++) {
      for (let k = 0; k * 4 + 4 < w; k++) {
        const on = hash(seed * 31 + row * 7 + k, 9) < 0.55;
        if (night > 0.3 && on) {
          glow(night, () => rect(x + 2 + k * 4, y + 3 + row * 6, 1.8, 2.8, "#FFD873"));
        } else {
          rect(x + 2 + k * 4, y + 3 + row * 6, 1.8, 2.8, c(on ? "#D5E6EA" : "#B4CAD2"));
        }
      }
    }
  };

  const plant = (kind: PlantKind, x: number, y: number, s: number, seed: number) => {
    const r = hash(seed, 11);
    switch (kind) {
      case "pine": {
        const h = (26 + r * 16) * s;
        const w = h * 0.36;
        const fill = c(r < 0.5 ? "#2F5F4E" : "#3C7058");
        rect(x - 0.8 * s, y - h * 0.15, 1.6 * s, h * 0.15, c("#5B4636"));
        poly(fill, x, y - h, x - w * 0.55, y - h * 0.5, x + w * 0.55, y - h * 0.5);
        poly(fill, x, y - h * 0.75, x - w * 0.8, y - h * 0.28, x + w * 0.8, y - h * 0.28);
        poly(fill, x, y - h * 0.5, x - w, y - h * 0.08, x + w, y - h * 0.08);
        break;
      }
      case "bare":
      case "burnt": {
        const h = (22 + r * 14) * s;
        const stroke = c(kind === "burnt" ? "#2E2926" : "#7A6858");
        line(stroke, 1.5 * s, x, y, x + (r - 0.5) * 3, y - h);
        if (kind === "bare" || r > 0.4) {
          line(stroke, 0.9 * s, x, y - h * 0.4, x - 5 * s, y - h * 0.7);
          line(stroke, 0.9 * s, x, y - h * 0.5, x + 5 * s, y - h * 0.82);
          line(stroke, 0.8 * s, x, y - h * 0.68, x - 3.5 * s, y - h * 0.95);
        }
        break;
      }
      case "birch": {
        const h = (24 + r * 12) * s;
        oval(x, y - h * 0.68, h * 0.2, h * 0.36, c(r < 0.5 ? "#B9D66B" : "#A5CB62"));
        line(c("#F0EEE6"), 1.5 * s, x, y, x, y - h * 0.75);
        break;
      }
      case "leafy": {
        const h = (20 + r * 12) * s;
        rect(x - 1 * s, y - h * 0.4, 2 * s, h * 0.4, c("#6B4F3A"));
        const fill = c(r < 0.5 ? "#5E9A4C" : "#74AC55");
        oval(x, y - h * 0.68, h * 0.34, h * 0.36, fill);
        oval(x - h * 0.2, y - h * 0.52, h * 0.22, h * 0.22, fill);
        oval(x + h * 0.2, y - h * 0.52, h * 0.22, h * 0.22, fill);
        break;
      }
      case "bush":
        oval(x, y - 2 * s, (5 + r * 4) * s, (2.5 + r * 2) * s, c(r < 0.5 ? "#8A8B4F" : "#A0925A"));
        break;
      case "tower": {
        const h = (24 + r * 46) * s;
        const w = 15 + hash(seed, 12) * 10;
        rect(x - w / 2, y - h, w, h + 4, c(["#8FB0BE", "#6F93A6", "#A7BDC4", "#5F8197"][Math.floor(r * 3.99)]));
        if (s > 0.5) windows(x - w / 2, y - h, w, h, seed);
        break;
      }
      case "house": {
        const w = 20 * s;
        const h = 11 * s;
        rect(x - w / 2, y - h, w, h, c(["#F3EBDD", "#DB93D4", "#FFBC5C", "#9FC3C9"][Math.floor(r * 3.99)]));
        poly(c("#6B4A45"), x - w * 0.6, y - h, x, y - h - 9 * s, x + w * 0.6, y - h);
        rect(x - 1.5 * s, y - 6 * s, 3.5 * s, 6 * s, c("#4A3A38"));
        const pane = night > 0.25 ? "#FFD873" : c("#5E7F8C");
        rect(x + 4 * s, y - 8 * s, 3.5 * s, 3.5 * s, pane);
        rect(x - 7.5 * s, y - 8 * s, 3.5 * s, 3.5 * s, pane);
        break;
      }
    }
  };

  const pick = (list: [PlantKind, number][], roll: number): PlantKind | null => {
    let sum = 0;
    for (let i = 0; i < list.length; i++) {
      sum += list[i][1];
      if (roll < sum) return list[i][0];
    }
    return null;
  };

  const groundTop = (blend: Blend) => HORIZON + SHORE * num(blend, "water");

  const plantRow = (
    key: "midPlants" | "plants",
    speed: number,
    spacing: number,
    salt: number,
    place: (x: number, blend: Blend, n: number) => [number, number],
  ) => {
    const offset = distance * speed;
    const origin = speed === 1 ? head : 0;
    const first = Math.floor((offset - origin - 40) / spacing);
    const last = Math.ceil((offset - origin + W + 40) / spacing);
    for (let n = first; n <= last; n++) {
      const x = (n + hash(n, salt) * 0.8) * spacing - offset + origin;
      const blend = sampleAt(x);
      const roll = hash(n, salt + 1);
      const [y, s] = place(x, blend, n);
      const a = pick(blend.a[key], roll);
      const b = pick(blend.b[key], roll);
      if (a && a === b) plant(a, x, y, s, n + salt);
      else {
        // One landscape shrinks into the ground while the next one grows.
        if (a && blend.t < 0.5) plant(a, x, y, s * (1 - blend.t * 2), n + salt);
        if (b && blend.t > 0.5) plant(b, x, y, s * (blend.t * 2 - 1), n + salt);
      }
    }
  };

  /* --------------------------------------------------- Middle distance */

  const midOffset = distance * MID_SPEED;
  const midTop = (x: number, blend: Blend) =>
    HORIZON + 2 - num(blend, "midHeight") * hills((x + midOffset) * 1.7 + 400);

  ctx.fillStyle = acrossGradient("mid");
  fillBelow(midTop, HORIZON + SHORE + 4);
  plantRow("midPlants", MID_SPEED, 11, 21, (x, blend, n) => {
    const y = midTop(x, blend) + 2;
    return [y, 0.42 + hash(n, 23) * 0.2 + (pick(blend.a.midPlants, 0) === "tower" ? 0.35 : 0)];
  });

  /* --------------------------------------------------------- Landmarks */

  const person = (x: number, y: number, color: string, hat = false, stride = 0) => {
    line(c("#2A3B3A"), 1.6, x, y - 5, x - 1.5 - stride, y);
    line(c("#2A3B3A"), 1.6, x, y - 5, x + 1.5 + stride, y);
    rect(x - 2, y - 11, 4, 6.5, c(color));
    oval(x, y - 13, 1.9, 2, c("#E8B48F"));
    if (hat) {
      rect(x - 3.4, y - 14.8, 6.8, 1.2, c("#1E1B1A"));
      rect(x - 1.8, y - 17, 3.6, 2.6, c("#1E1B1A"));
    }
  };

  const quadruped = (x: number, y: number, s: number, color: string, kind: "deer" | "coyote" | "bear") => {
    const fill = c(color);
    const big = kind === "bear";
    // Facing the train that comes towards them.
    ctx.save();
    ctx.translate(x * 2, 0);
    ctx.scale(-1, 1);
    const legs = kind === "deer" ? 8 : 4.5;
    [-5.5, -3.5, 3.5, 5.5].forEach((dx) => rect(x + dx * s - s, y - legs * s, (big ? 2.6 : 1.5) * s, legs * s, fill));
    oval(x, y - (legs + 2.5) * s, 8 * s, (big ? 5 : 3.4) * s, fill);
    if (kind === "deer") {
      line(fill, 2.8 * s, x + 6 * s, y - 11 * s, x + 9.5 * s, y - 17 * s);
      oval(x + 11 * s, y - 18 * s, 3 * s, 1.7 * s, fill);
      poly(fill, x + 8 * s, y - 18 * s, x + 7.5 * s, y - 22 * s, x + 10 * s, y - 19 * s);
      oval(x - 8 * s, y - 12 * s, 1.5 * s, 1.5 * s, c("#FFFFFF"));
    } else {
      oval(x + 9 * s, y - (big ? 9 : 9.5) * s, (big ? 3.8 : 3) * s, (big ? 3.2 : 2) * s, fill);
      oval(x + (big ? 12 : 12) * s, y - (big ? 8 : 9) * s, (big ? 2 : 2) * s, (big ? 1.5 : 1) * s, c(big ? "#8A6A50" : color));
      poly(fill, x + 6.5 * s, y - 10 * s, x + 7 * s, y - 14 * s, x + 9 * s, y - 11 * s);
      if (!big) line(fill, 2.4 * s, x - 7 * s, y - 7 * s, x - 12 * s, y - 4 * s);
    }
    ctx.restore();
  };

  type Plane = "sky" | "mid" | "back" | "front";
  const landmarkPlane: Record<LandmarkKind, Plane> = {
    montreal: "mid", cnTower: "mid", neonBridge: "mid", waterfall: "mid", freight: "back",
    station: "back", cabin: "back", barn: "back", silos: "back", containers: "back",
    deer: "front", coyote: "front", bear: "front", people: "front", amish: "front",
    ambulance: "front", runners: "front", plane: "sky",
  };

  const landmark = (kind: LandmarkKind, x: number, seed: number) => {
    const y = HORIZON + 16;
    const frontY = VIEW_HEIGHT - 5;
    switch (kind) {
      case "montreal": {
        // The mountain and its cross.
        const base = HORIZON + 4;
        ctx.fillStyle = c("#5F8F63");
        ctx.beginPath();
        ctx.moveTo(x - 110, base);
        ctx.bezierCurveTo(x - 55, base - 4, x - 45, base - 46, x, base - 48);
        ctx.bezierCurveTo(x + 40, base - 46, x + 60, base - 6, x + 115, base);
        ctx.fill();
        line(c("#F4F6F5"), 1.6, x, base - 48, x, base - 62);
        line(c("#F4F6F5"), 1.6, x - 4.5, base - 57, x + 4.5, base - 57);
        break;
      }
      case "cnTower": {
        const base = HORIZON + 4;
        poly(c("#C9D2D4"), x - 4, base, x - 1.4, base - 62, x + 1.4, base - 62, x + 4, base);
        oval(x, base - 60, 8, 3.2, c("#E6ECEC"));
        rect(x - 5.5, base - 63, 11, 3, c("#9FB0B5"));
        line(c("#C9D2D4"), 1.2, x, base - 62, x, base - 88);
        glow(night, () => {
          oval(x, base - 60, 8, 2, "#DB93D4");
          oval(x, base - 88, 1.6, 1.6, "#FF6B6B");
        });
        break;
      }
      case "neonBridge": {
        const base = HORIZON + 6;
        const neon = night > 0.4 ? "#4DFF7C" : c("#8FBF9C");
        glow(0.2 * night, () => oval(x, base - 30, 70, 46, "#4DFF7C"));
        rect(x - 100, base - 4, 200, 3, c("#DDE7E2"));
        for (let i = 1; i <= 7; i++) {
          line(neon, 0.9, x, base - 64 + i * 2, x - i * 13, base - 4);
          line(neon, 0.9, x, base - 64 + i * 2, x + i * 13, base - 4);
        }
        poly(neon, x, base - 74, x - 3, base + 8, x + 3, base + 8);
        rect(x - 100, base - 5, 200, 1.4, neon);
        break;
      }
      case "waterfall": {
        const top = HORIZON - 30;
        poly(c("#4C5F62"), x - 62, HORIZON + 8, x - 38, top + 8, x - 20, top - 6, x + 18, top - 3, x + 36, top + 10, x + 60, HORIZON + 8);
        poly(c("#EAF6FA"), x - 5, top - 4, x + 6, top - 3, x + 10, HORIZON + 8, x - 9, HORIZON + 8);
        const shift = (distance * 0.6) % 9;
        for (let i = 0; i < 5; i++) {
          line(c("#B9DDEB"), 0.9, x - 4 + i * 2.4, top + shift + i * 3, x - 5 + i * 3, top + 12 + shift + i * 3);
        }
        oval(x, HORIZON + 8, 16, 4, c("#F5FBFD"));
        break;
      }
      case "freight": {
        // Runs the other way, hence the extra offset.
        const shift = (head - x) * 0.35;
        for (let i = -7; i <= 7; i++) {
          const wx = x + i * 40 - shift;
          const color = ["#B5523B", "#2C7A7B", "#FFBC5C", "#6B7F8C"][Math.floor(hash(i, 14) * 3.99)];
          if (i === -7) {
            rect(wx - 18, y - 17, 36, 15, c("#C23B32"));
            rect(wx - 15, y - 14, 6, 5, c("#2A3B3A"));
          } else {
            rect(wx - 18, y - 13, 36, 11, c(color));
            for (let k = 0; k < 5; k++) rect(wx - 14 + k * 7, y - 13, 0.8, 11, c("#3B3F3E"));
          }
          rect(wx - 21, y - 2, 42, 1.6, c("#2A3B3A"));
          oval(wx - 11, y, 2, 2, c("#2A3B3A"));
          oval(wx + 11, y, 2, 2, c("#2A3B3A"));
        }
        break;
      }
      case "station": {
        rect(x - 70, y - 22, 140, 24, c("#D9C7A8"));
        poly(c("#8A5A4A"), x - 78, y - 22, x - 62, y - 36, x + 62, y - 36, x + 78, y - 22);
        rect(x - 12, y - 44, 24, 24, c("#E6D7BC"));
        poly(c("#8A5A4A"), x - 16, y - 44, x, y - 56, x + 16, y - 44);
        oval(x, y - 34, 5, 5, c("#FFFFFF"));
        line(c("#2A3B3A"), 1, x, y - 34, x, y - 37.5);
        line(c("#2A3B3A"), 1, x, y - 34, x + 2.6, y - 34);
        const pane = night > 0.25 ? "#FFD873" : c("#5E7F8C");
        for (let i = 0; i < 4; i++) {
          rect(x - 62 + i * 12, y - 17, 6, 9, pane);
          rect(x + 20 + i * 12, y - 17, 6, 9, pane);
        }
        break;
      }
      case "cabin": {
        rect(x - 20, y - 13, 40, 15, c("#B5523B"));
        poly(c("#4F3A36"), x - 25, y - 13, x - 15, y - 25, x + 15, y - 25, x + 25, y - 13);
        rect(x - 4, y - 10, 7, 12, c("#3B2A28"));
        rect(x + 8, y - 10, 7, 6, night > 0.25 ? "#FFD873" : c("#CFE2E4"));
        line(c("#4A4A48"), 1.4, x + 34, y + 2, x + 34, y - 20);
        rect(x + 27, y - 23, 14, 6, c("#F4F6F5"));
        break;
      }
      case "barn": {
        rect(x - 18, y - 16, 36, 18, c("#A8402F"));
        poly(c("#5B3A34"), x - 21, y - 16, x - 12, y - 28, x + 12, y - 28, x + 21, y - 16);
        rect(x - 6, y - 10, 12, 12, c("#F3EBDD"));
        line(c("#A8402F"), 1.4, x - 6, y - 10, x + 6, y + 2);
        line(c("#A8402F"), 1.4, x + 6, y - 10, x - 6, y + 2);
        rect(x + 24, y - 30, 10, 32, c("#C9D2D4"));
        oval(x + 29, y - 30, 5, 4, c("#9FB0B5"));
        break;
      }
      case "silos": {
        for (let i = 0; i < 6; i++) {
          const sx = x - 56 + i * 19;
          const h = 26 + hash(i, 15) * 10;
          rect(sx, y - h, 16, h + 2, c(i % 2 ? "#C5CFD2" : "#D8DFE0"));
          rect(sx + 11, y - h, 5, h + 2, c("#A3B1B6"));
          poly(c("#8E9FA5"), sx - 1, y - h, sx + 8, y - h - 8, sx + 17, y - h);
        }
        rect(x + 62, y - 56, 18, 58, c("#E7DCC4"));
        poly(c("#8A5A4A"), x + 60, y - 56, x + 71, y - 66, x + 82, y - 56);
        line(c("#8E9FA5"), 1.6, x - 46, y - 46, x + 64, y - 48);
        break;
      }
      case "containers": {
        const colors = ["#B5523B", "#2C7A7B", "#FFBC5C", "#3F6FA0", "#DB93D4", "#E1F65A", "#8A8F8E"];
        for (let column = 0; column < 3; column++) {
          const stack = 2 + Math.floor(hash(seed + column, 16) * 4);
          for (let row = 0; row < stack; row++) {
            const cx = x - 48 + column * 32;
            const cy = y - 9 - row * 10.5;
            rect(cx, cy, 31, 10, c(colors[Math.floor(hash(seed + column * 5 + row, 17) * 6.99)]));
            for (let k = 1; k < 6; k++) rect(cx + k * 5.2, cy + 1, 0.7, 8, "rgba(15,46,45,.28)");
          }
        }
        break;
      }
      case "deer":
        quadruped(x, frontY, 0.95, "#A8744A", "deer");
        break;
      case "coyote":
        quadruped(x, frontY, 0.9, "#9C8A72", "coyote");
        break;
      case "bear":
        quadruped(x, frontY, 1.35, "#3B2A22", "bear");
        break;
      case "people":
        ["#DB93D4", "#2C7A7B", "#FFBC5C", "#F4F6F5", "#B5523B"].forEach((color, i) =>
          person(x - 44 + i * 21 + hash(seed + i, 18) * 8, frontY - 1, color, false, i % 2 ? 1.6 : 0),
        );
        break;
      case "amish":
        [0, 1, 2, 3].forEach((i) => person(x - 15 + i * 9, frontY - 1, i % 2 ? "#3A4A6B" : "#2B2B33", true));
        break;
      case "runners":
        ["#E1F65A", "#FF7A6B", "#DB93D4", "#3F9FD0", "#FFBC5C", "#F4F6F5", "#2C7A7B"].forEach((color, i) =>
          person(
            x - 70 + i * 22 + hash(seed + i, 19) * 9,
            frontY - 2 + (i % 3),
            color,
            false,
            2.4 * Math.abs(Math.sin(distance * 0.05 + i)),
          ),
        );
        break;
      case "ambulance": {
        // Slow change of side, only while scrolling: no flashing.
        const side = 0.5 + 0.5 * Math.sin(distance * 0.03);
        glow(0.15 + 0.35 * side, () => oval(x - 1, frontY - 21, 20, 13, "#FF5A4F"));
        glow(0.15 + 0.35 * (1 - side), () => oval(x + 8, frontY - 21, 20, 13, "#4F86FF"));
        rect(x - 20, frontY - 19, 30, 15, c("#FFFFFF"));
        poly(c("#FFFFFF"), x + 10, frontY - 4, x + 10, frontY - 15, x + 17, frontY - 15, x + 22, frontY - 9, x + 22, frontY - 4);
        poly(c("#5E7F8C"), x + 11.5, frontY - 9, x + 11.5, frontY - 13.5, x + 16, frontY - 13.5, x + 19, frontY - 9);
        rect(x - 20, frontY - 10, 42, 2.4, "#E0473C");
        rect(x - 9, frontY - 17, 2.4, 7, "#E0473C");
        rect(x - 11.3, frontY - 14.7, 7, 2.4, "#E0473C");
        oval(x - 11, frontY - 3, 3.4, 3.4, c("#22302F"));
        oval(x + 13, frontY - 3, 3.4, 3.4, c("#22302F"));
        rect(x - 4, frontY - 22, 5, 3, "#FF5A4F");
        rect(x + 3, frontY - 22, 5, 3, "#4F86FF");
        break;
      }
      case "plane": {
        // The flight back to Montreal, against the direction of the train.
        const py = 34;
        oval(x, py, 13, 2.4, "#FFFFFF");
        poly("#FFFFFF", x + 2, py, x + 8, py + 7, x + 4, py + 7, x - 4, py);
        poly("#FFFFFF", x + 12, py, x + 15, py - 6, x + 11, py - 6, x + 8, py);
        rect(x + 14, py - 0.7, 116, 1.4, "rgba(255,255,255,.5)");
        break;
      }
    }
  };

  const visible: { kind: LandmarkKind; x: number; seed: number; plane: Plane }[] = [];
  stops.forEach((stop, i) => {
    const stopEnd = stops[i + 1] ? stops[i + 1].start : Math.max(end, stop.start + 600);
    stop.scene.landmarks.forEach((item, k) => {
      const plane = landmarkPlane[item.kind];
      const speed = plane === "mid" ? MID_SPEED : plane === "sky" ? 0.6 : 1;
      const place = mix(stop.start, stopEnd, item.at);
      const x = head + (place - distance) * speed;
      const margin = item.kind === "freight" ? 420 : 160;
      if (x < -margin || x > W + margin) return;
      // Distant landmarks fade with their landscape, since they scroll slower.
      if (plane === "mid" || plane === "sky") {
        const blend = sampleAt(x);
        if (blend.a !== stop.scene && blend.b !== stop.scene) return;
      }
      visible.push({ kind: item.kind, x, seed: i * 13 + k, plane });
    });
  });
  const drawLandmarks = (plane: Plane) =>
    visible.forEach((item) => {
      if (item.plane !== plane) return;
      if (plane === "mid" || plane === "sky") {
        // Rise from behind the hills rather than popping up.
        const blend = sampleAt(item.x);
        const own = blend.a.landmarks.some((l) => l.kind === item.kind) ? 1 - blend.t : 0;
        const other = blend.b.landmarks.some((l) => l.kind === item.kind) ? blend.t : 0;
        glow(clamp01((own + other) * 1.6), () => landmark(item.kind, item.x, item.seed));
      } else landmark(item.kind, item.x, item.seed);
    });

  drawLandmarks("sky");
  drawLandmarks("mid");

  /* ------------------------------------------------- Lake, then ground */

  ctx.fillStyle = acrossGradient("waterColor");
  fillBelow((_, blend) => (num(blend, "water") > 0.01 ? HORIZON + 2 : HORIZON + SHORE + 4), HORIZON + SHORE + 6);
  {
    const spacing = 26;
    const offset = distance * 0.7;
    for (let n = Math.floor(offset / spacing) - 2; n * spacing - offset < W + 30; n++) {
      const x = (n + hash(n, 31)) * spacing - offset;
      const blend = sampleAt(x);
      const depth = num(blend, "water") * SHORE;
      if (depth < 5) continue;
      const y = HORIZON + 4 + hash(n, 32) * (depth - 5);
      const ice = num(blend, "ice");
      if (hash(n, 33) < ice * 0.75) oval(x, y, 9 + hash(n, 34) * 12, 1.2 + hash(n, 35) * 1.6, c("#EEF5F7"));
      else glow(0.5, () => rect(x, y, 8 + hash(n, 34) * 10, 0.9, c("#FFFFFF")));
    }
  }

  ctx.fillStyle = acrossGradient("ground");
  fillBelow((_, blend) => groundTop(blend), VIEW_HEIGHT);

  drawLandmarks("back");
  const isTaken = (x: number) =>
    visible.some((item) => item.plane === "back" && Math.abs(item.x - x) < (item.kind === "freight" ? 300 : 72));
  plantRow("plants", 1, 17, 41, (x, blend, n) => {
    const top = groundTop(blend) + 4;
    return [top + hash(n, 43) * Math.max(0, HORIZON + SHORE + 4 - top), isTaken(x) ? 0.001 : 1];
  });

  /* ------------------------------------------------------------- Track */

  rect(0, RAIL + 1, W, VERGE - RAIL + 1, c("#8B8078"));
  {
    const spacing = 9;
    const shift = (((head - distance) % spacing) + spacing) % spacing;
    for (let x = shift - spacing; x < W; x += spacing) rect(x, RAIL + 2, 4.5, 3, c("#4F3F36"));
  }
  rect(0, RAIL, W, 1.8, c("#3A4546"));

  /* ------------------------------------------------------------- Train */

  const INK = c("#0F2E2D");
  const STEEL = c("#D9E0E1");
  const RIB = c("#B2BEC1");
  const BAND = c("#2B5486");
  const floor = RAIL - 5;
  const glass = night > 0.15 ? css(mixRgb(lit(rgb("#24414F")), rgb("#FFD873"), clamp01(night * 1.2))) : c("#24414F");

  const wheel = (x: number) => {
    const r = 3.4;
    oval(x, RAIL - r, r, r, INK);
    const angle = (distance + pull) / r;
    line(RIB, 0.9, x - Math.cos(angle) * r * 0.7, RAIL - r - Math.sin(angle) * r * 0.7, x + Math.cos(angle) * r * 0.7, RAIL - r + Math.sin(angle) * r * 0.7);
  };
  const bogie = (x: number) => {
    rect(x - 7, floor - 0.5, 14, 2.6, INK);
    wheel(x - 4.5);
    wheel(x + 4.5);
  };

  const CAR = 86;
  type Car = "baggage" | "coach" | "dome" | "diner" | "sleeper" | "tail";
  const car = (kind: Car, right: number) => {
    const x = right - CAR;
    const top = floor - 22;
    rect(x - 4, floor - 4, 6, 2, INK);
    bogie(x + 15);
    bogie(x + CAR - 15);
    if (kind === "dome" || kind === "tail") {
      const dx = kind === "tail" ? x + 24 : x + 30;
      ctx.beginPath();
      ctx.moveTo(dx, top + 1);
      ctx.bezierCurveTo(dx + 3, top - 10, dx + 8, top - 9, dx + 16, top - 9);
      ctx.bezierCurveTo(dx + 26, top - 9, dx + 30, top - 9, dx + 34, top + 1);
      ctx.closePath();
      ctx.fillStyle = night > 0.15 ? glass : c("#8CC0D0");
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      [10, 17, 24].forEach((k) => line(STEEL, 1, dx + k, top - 8.5, dx + k, top));
    }
    ctx.beginPath();
    if (kind === "tail") {
      ctx.moveTo(x + CAR, top);
      ctx.lineTo(x + 14, top);
      ctx.bezierCurveTo(x + 2, top, x, top + 10, x, floor);
      ctx.lineTo(x + CAR, floor);
    } else ctx.rect(x, top, CAR, 22);
    ctx.closePath();
    ctx.fillStyle = STEEL;
    ctx.fill();
    ctx.save();
    ctx.clip();
    rect(x, top + 5, CAR, 8.5, BAND);
    for (let k = 0; k < 4; k++) rect(x, top + 15.5 + k * 1.8, CAR, 0.7, RIB);
    rect(x, top + 2, CAR, 0.7, RIB);
    if (kind === "baggage") {
      rect(x + 14, top + 4, 15, 18, c("#C3CDCF"));
      rect(x + 57, top + 4, 15, 18, c("#C3CDCF"));
    } else {
      const count = kind === "diner" ? 6 : kind === "sleeper" ? 9 : 8;
      const size = (CAR - 18) / count;
      for (let k = 0; k < count; k++) rect(x + 9 + k * size, top + 6.2, size - 2.4, 6, glass);
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  };

  const engine = (right: number) => {
    const x = right - ENGINE;
    const top = floor - 24;
    rect(x - 4, floor - 4, 6, 2, INK);
    bogie(x + 14);
    bogie(x + ENGINE - 15);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + ENGINE - 17, top);
    ctx.lineTo(x + ENGINE - 10, top + 9);
    ctx.lineTo(x + ENGINE - 1, top + 11);
    ctx.lineTo(x + ENGINE, floor + 1);
    ctx.lineTo(x, floor + 1);
    ctx.closePath();
    ctx.fillStyle = c("#7C8F90");
    ctx.fill();
    ctx.save();
    ctx.clip();
    rect(x, top + 13, ENGINE, 4, c("#FFBC5C"));
    rect(x, top + 20, ENGINE, 8, c("#4A5C5E"));
    for (let k = 0; k < 6; k++) rect(x + 6 + k * 5, top + 4, 2.6, 6, c("#5A6C6E"));
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    poly(glass, x + ENGINE - 16.5, top + 2, x + ENGINE - 12, top + 8.5, x + ENGINE - 16.5, top + 8.5);
    rect(x + ENGINE - 26, top + 3, 7, 5.5, glass);
    rect(x + 22, top - 2.4, 9, 2.4, INK);
    oval(x + ENGINE - 2.5, top + 14.5, 1.7, 1.7, "#FFF6C9");
  };

  const front = head + pull;
  let right = front;
  if (extraEngines > 0.001) {
    // The two reinforcements back up onto the train from the right.
    const away = (1 - extraEngines) * (W - head + 40);
    engine(front + away + ENGINE * 2 + COUPLING * 2);
    engine(front + away + ENGINE + COUPLING);
  }
  const nose = front + (extraEngines > 0.98 ? EXTRA_LENGTH : 0);
  engine(right);
  right -= ENGINE + COUPLING;
  (["baggage", "coach", "dome", "diner", "sleeper", "sleeper", "dome", "diner", "sleeper", "sleeper", "sleeper", "tail"] as Car[]).forEach((kind) => {
    if (right > -10) car(kind, right);
    right -= CAR + COUPLING;
  });

  glow(night * 0.5, () => {
    const y = floor - 9.5;
    const beam = ctx.createLinearGradient(nose, 0, nose + 190, 0);
    beam.addColorStop(0, "rgba(255,246,201,.9)");
    beam.addColorStop(1, "rgba(255,246,201,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(nose - 2, y - 1);
    ctx.lineTo(nose + 190, y - 16);
    ctx.lineTo(nose + 190, y + 18);
    ctx.lineTo(nose - 2, y + 1);
    ctx.fill();
  });

  /* ------------------------------------------------------- Foreground */

  ctx.fillStyle = acrossGradient("front");
  ctx.fillRect(0, VERGE, W, VIEW_HEIGHT - VERGE);
  {
    const spacing = 7;
    const offset = distance - head;
    for (let n = Math.floor(offset / spacing) - 1; n * spacing - offset < W + 10; n++) {
      const x = (n + hash(n, 51)) * spacing - offset;
      const blend = sampleAt(x);
      if (hash(n, 52) > num(blend, "flowers") * 0.8) continue;
      const y = VERGE + 4 + hash(n, 53) * 19;
      const grown = blend.t < 0.5 ? blend.a : blend.b;
      line(css(lit(mixRgb(col(blend, "front"), rgb("#2F5F2E"), 0.35))), 1, x, y, x + 1, y - 5);
      if (grown.blooming) {
        // Roses and purple tulips of Vancouver.
        oval(x + 1, y - 6, 1.9, 2.5, c(hash(n, 54) < 0.5 ? "#8E4FB0" : hash(n, 55) < 0.5 ? "#E85D8A" : "#FFBC5C"));
      }
    }
  }
  drawLandmarks("front");
};
