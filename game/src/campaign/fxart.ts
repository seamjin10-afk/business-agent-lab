// Drawn pieces for the boss scenes (bossfx.ts): floors, walls, creatures and props, each shaded and lit, so the scenes
// stand on a real stage the way the wine-bottle entrance does. Plain canvas 2D; every size is in pixels the caller passes.

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function glow(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function polyPath(c: Ctx, p: number[][]) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
/** A smooth closed blob through points (quadratic curves through the midpoints). */
export function smoothPath(c: Ctx, p: number[][]) {
  const n = p.length, mid = (i: number) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  c.beginPath(); const m0 = mid(0); c.moveTo(m0[0], m0[1]);
  for (let i = 1; i <= n; i++) { const m = mid(i); c.quadraticCurveTo(p[i % n][0], p[i % n][1], m[0], m[1]); }
  c.closePath();
}
export const rgb = (c: number[], k = 1, a = 1) => `rgba(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)},${a})`;

// ---------------------------------------------------------------- floors and walls

export interface FloorTone { far: string; near: string; lit: string; dark: string; joint: string; edge: string }
export const FLOOR_PURPLE: FloorTone = { far: "34,12,38", near: "62,30,66", lit: "255,215,250", dark: "10,2,14", joint: "8,2,10", edge: "230,180,240" };
export const FLOOR_SEWER: FloorTone = { far: "16,20,14", near: "40,44,34", lit: "200,230,180", dark: "4,6,3", joint: "3,4,2", edge: "150,190,130" };

/** Flagstones laid staggered from the far edge FY to the bottom, in perspective: each a slightly different shade, dark joints.
 *  Returns the perspective scale at a screen y (1 at the bottom). */
export function stoneFloor(c: Ctx, W: number, H: number, FY: number, B: number, fa: number, tone: FloorTone = FLOOR_PURPLE, cx = W / 2) {
  const fg = c.createLinearGradient(0, FY - 30 * B, 0, H); fg.addColorStop(0, `rgba(${tone.far},0)`); fg.addColorStop(0.12, `rgba(${tone.far},${0.88 * fa})`); fg.addColorStop(1, `rgba(${tone.near},${0.96 * fa})`);
  c.fillStyle = fg; c.fillRect(0, FY - 30 * B, W, H - FY + 30 * B);
  const vy0 = FY - (H - FY) * 0.6, sc = (y: number) => (y - vy0) / (H - vy0), rows = 8;
  const ys = [...Array(rows + 1)].map((_, i) => FY + (H - FY) * Math.pow(i / rows, 1.6));
  for (let i = 0; i < rows; i++) {
    const y0 = ys[i], y1 = ys[i + 1], sw = 230 * B, off = (i % 2) * 0.5;
    for (let j = -9; j <= 9; j++) {
      const xa = cx + (j + off) * sw, xb = xa + sw, q = [[cx + (xa - cx) * sc(y0), y0], [cx + (xb - cx) * sc(y0), y0], [cx + (xb - cx) * sc(y1), y1], [cx + (xa - cx) * sc(y1), y1]];
      if (q[1][0] < 0 && q[2][0] < 0 || q[0][0] > W && q[3][0] > W) continue;
      const h = ((i * 7 + j * 13 + 40) % 9) / 9; c.fillStyle = `rgba(${h > 0.5 ? tone.lit : tone.dark},${(0.03 + 0.05 * Math.abs(h - 0.5)) * fa})`; polyPath(c, q); c.fill();
      c.strokeStyle = `rgba(${tone.joint},${0.6 * fa})`; c.lineWidth = 2.2 * B * sc(y1); c.beginPath(); c.moveTo(q[0][0], q[0][1]); c.lineTo(q[3][0], q[3][1]); c.stroke();
    }
    c.strokeStyle = `rgba(${tone.joint},${0.6 * fa})`; c.lineWidth = 2.2 * B * sc(y1); c.beginPath(); c.moveTo(0, y1); c.lineTo(W, y1); c.stroke();
    c.strokeStyle = `rgba(${tone.edge},${0.07 * fa})`; c.lineWidth = 1.2 * B; c.beginPath(); c.moveTo(0, y1 + 2 * B * sc(y1)); c.lineTo(W, y1 + 2 * B * sc(y1)); c.stroke();
  }
  return sc;
}

/** A wall of dressed stone blocks from the top down to FY, darker at the top, with a little moss in the joints. */
export function blockWall(c: Ctx, W: number, FY: number, B: number, fa: number, stone: number[], seed = 3) {
  const g = c.createLinearGradient(0, 0, 0, FY); g.addColorStop(0, rgb(stone, 0.35, fa)); g.addColorStop(1, rgb(stone, 0.8, fa)); c.fillStyle = g; c.fillRect(0, 0, W, FY);
  const bh = 46 * B, bw = 110 * B;
  for (let row = 0; row * bh < FY; row++) {
    const y = FY - (row + 1) * bh, off = (row % 2) * bw * 0.5;
    for (let x = -off; x < W; x += bw) {
      const h = (((row * 31 + Math.round(x / bw) * 17 + seed * 7) % 11) + 11) % 11 / 11;
      c.fillStyle = `rgba(${h > 0.5 ? "255,255,240" : "0,0,0"},${(0.025 + 0.05 * Math.abs(h - 0.5)) * fa})`; c.fillRect(x + 2 * B, y + 2 * B, bw - 4 * B, bh - 4 * B);
      c.fillStyle = `rgba(255,255,230,${0.05 * fa})`; c.fillRect(x + 2 * B, y + 2 * B, bw - 4 * B, 2 * B);   // the lit top edge of each block
    }
    c.fillStyle = `rgba(0,0,0,${0.45 * fa})`; c.fillRect(0, y - 1 * B, W, 3 * B);
  }
}

// ---------------------------------------------------------------- creatures

/** A rat in side view, facing +x: s is half its body length. Fur colour, a pink tail swinging, legs scurrying (ph). */
export function rat(c: Ctx, s: number, ph: number, fur: number[], eye = "#9dff6a") {
  const leg = Math.sin(ph) * 0.34, leg2 = Math.sin(ph + Math.PI) * 0.34;
  c.lineCap = "round";
  // the tail, thick at the root and thin at the tip, swinging as it runs
  let px = -s * 0.95, py = -s * 0.02;
  for (let i = 1; i <= 7; i++) {
    const u = i / 7, x = -s * (0.95 + 2.1 * u), y = -s * 0.02 + Math.sin(u * 2.6 + ph * 0.55) * s * 0.32 * u;
    c.strokeStyle = `rgba(${Math.round(lerp(150, 175, u))},${Math.round(lerp(105, 125, u))},${Math.round(lerp(100, 120, u))},1)`; c.lineWidth = Math.max(0.8, s * 0.15 * (1 - u * 0.85));
    c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y;
  }
  c.strokeStyle = rgb(fur, 0.4); c.lineWidth = Math.max(1, s * 0.13);   // the far legs
  c.beginPath(); c.moveTo(-s * 0.5, s * 0.2); c.lineTo(-s * 0.5 - leg * s, s * 0.62); c.moveTo(s * 0.42, s * 0.16); c.lineTo(s * 0.42 - leg2 * s, s * 0.58); c.stroke();
  const bg = c.createLinearGradient(0, -s * 0.5, 0, s * 0.45); bg.addColorStop(0, rgb(fur, 1.2)); bg.addColorStop(0.55, rgb(fur, 0.85)); bg.addColorStop(1, rgb(fur, 0.5));
  c.fillStyle = bg;
  c.beginPath(); c.ellipse(-s * 0.15, 0, s * 0.85, s * 0.42, -0.06, 0, TAU); c.fill();     // body
  c.beginPath(); c.ellipse(-s * 0.58, s * 0.03, s * 0.5, s * 0.41, 0, 0, TAU); c.fill();   // haunch
  c.beginPath(); c.moveTo(s * 0.35, -s * 0.36); c.quadraticCurveTo(s * 1.0, -s * 0.32, s * 1.45, s * 0.07); c.quadraticCurveTo(s * 0.95, s * 0.3, s * 0.35, s * 0.3); c.closePath(); c.fill();   // head
  c.strokeStyle = rgb(fur, 0.65); c.lineWidth = Math.max(1, s * 0.14);   // the near legs and pink feet
  c.beginPath(); c.moveTo(-s * 0.55, s * 0.25); c.lineTo(-s * 0.55 + leg * s, s * 0.64); c.moveTo(s * 0.38, s * 0.22); c.lineTo(s * 0.38 + leg2 * s, s * 0.62); c.stroke();
  c.fillStyle = "rgba(205,140,140,.9)"; c.beginPath(); c.ellipse(-s * 0.55 + leg * s + s * 0.06, s * 0.66, s * 0.1, s * 0.05, 0, 0, TAU); c.ellipse(s * 0.38 + leg2 * s + s * 0.06, s * 0.64, s * 0.1, s * 0.05, 0, 0, TAU); c.fill();
  c.fillStyle = rgb(fur, 0.7); c.beginPath(); c.ellipse(s * 0.5, -s * 0.38, s * 0.21, s * 0.18, -0.3, 0, TAU); c.fill();   // ear
  c.fillStyle = "rgba(215,135,145,.85)"; c.beginPath(); c.ellipse(s * 0.52, -s * 0.37, s * 0.12, s * 0.1, -0.3, 0, TAU); c.fill();
  c.fillStyle = eye; c.beginPath(); c.arc(s * 0.92, -s * 0.1, Math.max(0.9, s * 0.08), 0, TAU); c.fill();   // the eye, catching the warp light
  c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(s * 0.9, -s * 0.13, Math.max(0.4, s * 0.025), 0, TAU); c.fill();
  c.fillStyle = "#d98a95"; c.beginPath(); c.arc(s * 1.43, s * 0.06, Math.max(0.6, s * 0.055), 0, TAU); c.fill();   // nose
  c.strokeStyle = "rgba(215,205,185,.35)"; c.lineWidth = Math.max(0.8, s * 0.05);   // light along the back
  c.beginPath(); c.ellipse(-s * 0.15, 0, s * 0.83, s * 0.4, -0.06, Math.PI * 1.12, Math.PI * 1.86); c.stroke();
  if (s > 12) { c.strokeStyle = "rgba(230,220,200,.45)"; c.lineWidth = 1; c.beginPath();   // whiskers
    for (const d of [-0.06, 0.04, 0.13]) { c.moveTo(s * 1.3, s * 0.05); c.quadraticCurveTo(s * 1.6, s * (d - 0.02), s * 1.95, s * (d * 2.2)); } c.stroke(); }
}

/** A warpstone shard: a jagged green crystal, lit from inside, pulsing (p 0..1). */
export function warpstone(c: Ctx, x: number, y: number, s: number, p: number) {
  glow(c, x, y - s * 0.4, s * 5, "90,255,70", 0.22 + 0.15 * p);
  const pts = [[0, -1.6], [0.42, -0.7], [0.62, 0.1], [0.3, 0.5], [-0.35, 0.48], [-0.6, -0.1], [-0.38, -0.9]].map(([a, b]) => [x + a * s, y + b * s]);
  const g = c.createLinearGradient(x - s, y - s, x + s, y + s); g.addColorStop(0, "#d9ffb0"); g.addColorStop(0.4, "#5fe03a"); g.addColorStop(1, "#14500c");
  c.fillStyle = g; polyPath(c, pts); c.fill();
  c.strokeStyle = "rgba(230,255,200,.8)"; c.lineWidth = Math.max(1, s * 0.05); c.stroke();
  c.fillStyle = "rgba(240,255,220,.55)"; polyPath(c, [pts[0], pts[1], [x, y - s * 0.3], pts[6]]); c.fill();   // the lit facet
  c.fillStyle = "rgba(5,40,5,.45)"; polyPath(c, [pts[2], pts[3], [x, y - s * 0.3], pts[1]]); c.fill();   // the facet in shadow
}

/** A greenskin charging at you (front view), feet at the origin, about 4.4 s tall: legs pumping, a leather-and-iron jerkin,
 *  one arm swinging a cleaver or spear overhead, a crude shield on the other, a tusked head under an iron cap.
 *  kind 0 orc, 1 goblin (smaller, hooded, long nose). Far away (detail false) only the silhouette is drawn. */
export function greenskin(c: Ctx, s: number, ph: number, skin: number[], kind: number, weapon: number, detail: boolean, shade = 1) {
  const run = Math.sin(ph), hood = kind === 1, k = shade;
  const sk = (m: number) => rgb(skin, m * k);
  // legs
  c.fillStyle = rgb([40, 34, 26], k);
  for (const d of [-1, 1]) { const lift = Math.max(0, d * run) * s * 0.35; c.beginPath(); c.moveTo(d * s * 0.15, -s * 1.5); c.lineTo(d * s * 0.62, -s * 1.5); c.lineTo(d * s * 0.55, -lift); c.lineTo(d * s * 0.2, -lift); c.closePath(); c.fill(); }
  // torso
  const tw = hood ? 0.8 : 1.0;
  const tg = c.createLinearGradient(-s, -s * 3.1, s, -s * 1.4); tg.addColorStop(0, rgb([92, 70, 44], k)); tg.addColorStop(1, rgb([42, 30, 20], k));
  c.fillStyle = tg; c.beginPath(); c.moveTo(-s * 0.85 * tw, -s * 1.45); c.lineTo(s * 0.85 * tw, -s * 1.45); c.lineTo(s * 1.15 * tw, -s * 3.05); c.lineTo(-s * 1.15 * tw, -s * 3.05); c.closePath(); c.fill();
  if (hood) { c.fillStyle = rgb([30, 26, 34], k); c.beginPath(); c.moveTo(-s * 1.2, -s * 1.3); c.lineTo(s * 1.2, -s * 1.3); c.lineTo(s * 0.95, -s * 3.2); c.lineTo(-s * 0.95, -s * 3.2); c.closePath(); c.fill(); }   // a night goblin's black robe
  // the off arm with a round shield
  c.fillStyle = sk(0.75); c.beginPath(); c.ellipse(-s * 1.25 * tw, -s * 2.55, s * 0.28, s * 0.55, 0.3, 0, TAU); c.fill();
  if (!hood || weapon === 2) { const sg = c.createRadialGradient(-s * 1.45, -s * 2.4, 0, -s * 1.3, -s * 2.3, s * 0.85); sg.addColorStop(0, rgb([150, 100, 50], k)); sg.addColorStop(1, rgb([70, 42, 20], k));
    c.fillStyle = sg; c.beginPath(); c.arc(-s * 1.3, -s * 2.3, s * 0.8, 0, TAU); c.fill(); c.strokeStyle = rgb([50, 46, 42], k); c.lineWidth = Math.max(1, s * 0.12); c.stroke();
    if (detail) { c.fillStyle = rgb([170, 30, 20], k); c.beginPath(); c.moveTo(-s * 1.75, -s * 2.4); c.lineTo(-s * 0.85, -s * 2.4); c.lineTo(-s * 1.3, -s * 1.8); c.closePath(); c.fill(); } }   // a crude red fang painted on it
  // the weapon arm raised, swinging with the run
  const sw = run * 0.35, ax = s * 1.25 * tw, ay = -s * 2.9, hx = ax + Math.cos(-1.2 + sw) * s * 1.2, hy = ay + Math.sin(-1.2 + sw) * s * 1.2;
  c.strokeStyle = sk(0.8); c.lineWidth = Math.max(1, s * 0.42); c.lineCap = "round"; c.beginPath(); c.moveTo(ax, ay); c.lineTo(hx, hy); c.stroke();
  if (weapon === 1) { c.strokeStyle = rgb([90, 66, 40], k); c.lineWidth = Math.max(1, s * 0.13); c.beginPath(); c.moveTo(hx, hy + s * 1.4); c.lineTo(hx, hy - s * 2.2); c.stroke();
    c.fillStyle = rgb([170, 170, 160], k); c.beginPath(); c.moveTo(hx, hy - s * 2.9); c.lineTo(hx + s * 0.2, hy - s * 2.2); c.lineTo(hx - s * 0.2, hy - s * 2.2); c.closePath(); c.fill(); }   // a spear
  else { c.strokeStyle = rgb([70, 50, 30], k); c.lineWidth = Math.max(1, s * 0.16); c.beginPath(); c.moveTo(hx, hy + s * 0.2); c.lineTo(hx + s * 0.25, hy - s * 0.7); c.stroke();
    const bg = c.createLinearGradient(hx, hy - s * 1.6, hx + s, hy - s * 0.6); bg.addColorStop(0, rgb([205, 205, 195], k)); bg.addColorStop(1, rgb([90, 88, 84], k));
    c.fillStyle = bg; c.beginPath(); c.moveTo(hx + s * 0.15, hy - s * 0.55); c.lineTo(hx + s * 0.25, hy - s * 1.7); c.lineTo(hx + s * 1.05, hy - s * 1.45); c.lineTo(hx + s * 0.85, hy - s * 0.65); c.closePath(); c.fill(); }   // a cleaver
  // the head
  const hyc = -s * 3.5, hr = hood ? s * 0.62 : s * 0.78;
  if (hood) {   // pointed black hood, a long nose and red eyes in its shadow
    c.fillStyle = rgb([24, 20, 28], k); c.beginPath(); c.moveTo(-hr * 1.25, hyc + hr * 0.7); c.quadraticCurveTo(-hr * 1.1, hyc - hr * 1.2, 0, hyc - hr * 2.4); c.quadraticCurveTo(hr * 1.1, hyc - hr * 1.2, hr * 1.25, hyc + hr * 0.7); c.closePath(); c.fill();
    c.fillStyle = sk(0.85); c.beginPath(); c.ellipse(0, hyc + hr * 0.2, hr * 0.75, hr * 0.62, 0, 0, TAU); c.fill();
    c.fillStyle = sk(0.7); c.beginPath(); c.moveTo(-hr * 0.15, hyc); c.lineTo(hr * 0.15, hyc); c.lineTo(0, hyc + hr * 0.75); c.closePath(); c.fill();
  } else {
    for (const d of [-1, 1]) { c.fillStyle = sk(0.65); c.beginPath(); c.moveTo(d * hr * 0.75, hyc - hr * 0.1); c.lineTo(d * hr * 1.7, hyc - hr * 0.7); c.lineTo(d * hr * 0.85, hyc + hr * 0.25); c.closePath(); c.fill(); }   // ears
    const hg = c.createRadialGradient(-hr * 0.3, hyc - hr * 0.4, 0, 0, hyc, hr * 1.3); hg.addColorStop(0, sk(1.15)); hg.addColorStop(1, sk(0.6));
    c.fillStyle = hg; c.beginPath(); c.ellipse(0, hyc - hr * 0.1, hr * 0.82, hr * 0.78, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, hyc + hr * 0.42, hr, hr * 0.58, 0, 0, TAU); c.fill();   // skull and the heavy jaw
    c.fillStyle = rgb([80, 78, 74], k); c.beginPath(); c.ellipse(0, hyc - hr * 0.45, hr * 0.9, hr * 0.55, 0, Math.PI, 0); c.fill();   // iron cap
    if (detail) { c.fillStyle = rgb([200, 200, 190], k * 0.9); c.beginPath(); c.moveTo(-hr * 0.1, hyc - hr * 0.95); c.lineTo(0, hyc - hr * 1.6); c.lineTo(hr * 0.1, hyc - hr * 0.95); c.fill();
      c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.ellipse(-hr * 0.3, hyc - hr * 0.7, hr * 0.3, hr * 0.12, -0.3, 0, TAU); c.fill(); }
  }
  // eyes, and for an orc the tusks
  c.fillStyle = "#ff3a1c"; c.beginPath(); c.ellipse(-hr * 0.32, hyc - hr * 0.08, hr * 0.15, hr * 0.07, 0.25, 0, TAU); c.ellipse(hr * 0.32, hyc - hr * 0.08, hr * 0.15, hr * 0.07, -0.25, 0, TAU); c.fill();
  if (detail && !hood) { c.fillStyle = "#e8dcb8"; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * hr * 0.5, hyc + hr * 0.6); c.lineTo(d * hr * 0.4, hyc + hr * 0.15); c.lineTo(d * hr * 0.28, hyc + hr * 0.62); c.closePath(); c.fill(); }
    c.strokeStyle = "#140404"; c.lineWidth = Math.max(1, hr * 0.07); c.beginPath(); c.moveTo(-hr * 0.55, hyc + hr * 0.55); c.quadraticCurveTo(0, hyc + hr * 0.75, hr * 0.55, hyc + hr * 0.55); c.stroke(); }
}

/** A greenskin war totem: a pole, a crossbar, a tattered cloth with a crude moon-and-fang glyph, a skull on top; waving. */
export function totem(c: Ctx, x: number, y: number, h: number, ph: number, cloth: number[]) {
  c.strokeStyle = "#2a1c10"; c.lineWidth = Math.max(1.5, h * 0.035); c.lineCap = "round";
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(ph) * h * 0.03, y - h); c.stroke();
  const tx = x + Math.sin(ph) * h * 0.03, ty = y - h, cw = h * 0.42;
  c.beginPath(); c.moveTo(tx - cw * 0.55, ty + h * 0.1); c.lineTo(tx + cw * 0.55, ty + h * 0.1); c.stroke();
  const pts: number[][] = []; const n = 6;   // the cloth, wavy and torn along the bottom
  for (let i = 0; i <= n; i++) pts.push([tx - cw * 0.5 + (i / n) * cw, ty + h * 0.1 + Math.sin(ph * 2 + i) * h * 0.012]);
  for (let i = n; i >= 0; i--) pts.push([tx - cw * 0.5 + (i / n) * cw + Math.sin(ph * 2.3 + i) * h * 0.03, ty + h * (0.48 + (i % 2) * 0.08) + Math.sin(ph * 2 + i * 1.3) * h * 0.02]);
  const g = c.createLinearGradient(tx - cw / 2, 0, tx + cw / 2, 0); g.addColorStop(0, rgb(cloth, 0.6)); g.addColorStop(0.5, rgb(cloth, 1)); g.addColorStop(1, rgb(cloth, 0.55));
  c.fillStyle = g; polyPath(c, pts); c.fill();
  c.fillStyle = "rgba(230,220,160,.85)"; c.beginPath(); c.arc(tx, ty + h * 0.28, h * 0.09, 0.5, Math.PI * 2 - 0.5); c.arc(tx + h * 0.04, ty + h * 0.28, h * 0.07, Math.PI * 2 - 0.6, 0.6, true); c.fill();   // a crescent moon
  c.fillStyle = "#e8dcc0"; c.beginPath(); c.ellipse(tx, ty - h * 0.02, h * 0.055, h * 0.065, 0, 0, TAU); c.fill();   // the skull on top
  c.fillStyle = "#1a1008"; c.beginPath(); c.arc(tx - h * 0.02, ty - h * 0.025, h * 0.013, 0, TAU); c.arc(tx + h * 0.02, ty - h * 0.025, h * 0.013, 0, TAU); c.fill();
}

/** Mountain range silhouette with snow caps catching a light colour; peaks as [x 0..1, height 0..1] pairs. */
export function mountains(c: Ctx, W: number, base: number, hgt: number, peaks: number[][], body: string, snow: string, fa: number) {
  c.save(); c.globalAlpha = fa;
  c.fillStyle = body; c.beginPath(); c.moveTo(0, base); for (const [x, y] of peaks) c.lineTo(x * W, base - y * hgt); c.lineTo(W, base); c.closePath(); c.fill();
  c.fillStyle = snow;
  for (let i = 1; i < peaks.length - 1; i++) { const [x, y] = peaks[i], [xa, ya] = peaks[i - 1], [xb, yb] = peaks[i + 1]; if (y < ya || y < yb) continue;
    const px = x * W, py = base - y * hgt, d = hgt * y * 0.22;
    c.beginPath(); c.moveTo(px, py); c.lineTo(lerp(px, xa * W, 0.25), py + d * 0.9); c.lineTo(lerp(px, xa * W, 0.12), py + d * 0.7); c.lineTo(px, py + d); c.lineTo(lerp(px, xb * W, 0.15), py + d * 0.75); c.lineTo(lerp(px, xb * W, 0.28), py + d * 0.95); c.closePath(); c.fill(); }
  c.restore();
}

/** The outline of a charging greenskin added to the current path (one fill for a whole rank): feet at (x, y), about 4.6 s
 *  tall, hunched, one arm swinging a jagged cleaver, a spear or a ragged banner, the other a shield or a second blade.
 *  kind 0 orc, 1 goblin (hooded, smaller), weapon 0 cleaver · 1 spear · 2 two blades · 3 banner. */
export function greenskinPath(c: Ctx, x: number, y: number, s: number, ph: number, kind: number, weapon: number) {
  const run = Math.sin(ph), q = (p: number[][]) => { c.moveTo(x + p[0][0] * s, y + p[0][1] * s); for (let i = 1; i < p.length; i++) c.lineTo(x + p[i][0] * s, y + p[i][1] * s); c.closePath(); };
  const el = (cx: number, cy: number, rx: number, ry: number, a = 0) => { c.moveTo(x + (cx + rx * Math.cos(a)) * s, y + (cy + rx * Math.sin(a)) * s); c.ellipse(x + cx * s, y + cy * s, rx * s, ry * s, a, 0, TAU); };
  const g = kind === 1, w = g ? 0.8 : 1;
  for (const d of [-1, 1]) { const lift = Math.max(0, d * run) * 0.4; q([[d * 0.12, -1.55], [d * 0.7, -1.5], [d * 0.62 + d * run * 0.15, -lift], [d * 0.2 + d * run * 0.15, -lift]]); }   // legs
  q([[-0.75 * w, -1.45], [0.75 * w, -1.45], [1.4 * w, -3.0], [0.9 * w, -3.35], [-0.9 * w, -3.35], [-1.4 * w, -3.0]]);   // hunched torso, broad shoulders
  if (!g) { q([[0.95, -3.2], [1.7, -3.7], [1.35, -3.0]]); q([[-0.95, -3.2], [-1.7, -3.7], [-1.35, -3.0]]); }   // spiked pauldrons
  if (g) { q([[-0.62, -3.0], [0.62, -3.0], [0.08, -4.75], [-0.05, -4.75]]); el(0, -3.35, 0.5, 0.42); }   // a goblin's pointed hood
  else { el(0.05, -3.45, 0.62, 0.58); el(0.08, -3.12, 0.78, 0.42); q([[-0.35, -3.9], [-0.55, -4.45], [-0.12, -3.98]]); q([[0.35, -3.9], [0.6, -4.45], [0.15, -3.98]]); }   // head, jaw, horned helm
  const sw = run * 0.4, ax = 1.25 * w, ay = -3.0, a0 = -1.25 + sw, hx = ax + Math.cos(a0) * 1.35, hy = ay + Math.sin(a0) * 1.35, nx = -Math.sin(a0) * 0.24, ny = Math.cos(a0) * 0.24;
  q([[ax + nx, ay + ny], [hx + nx, hy + ny], [hx - nx, hy - ny], [ax - nx, ay - ny]]);   // the weapon arm, raised
  if (weapon === 1) q([[hx - 0.06, hy + 1.6], [hx + 0.06, hy + 1.6], [hx + 0.06, hy - 2.3], [hx + 0.15, hy - 2.35], [hx, hy - 3.0], [hx - 0.15, hy - 2.35], [hx - 0.06, hy - 2.3]]);   // spear
  else if (weapon === 3) { q([[hx - 0.07, hy + 2], [hx + 0.07, hy + 2], [hx + 0.07, hy - 4], [hx - 0.07, hy - 4]]);
    const f = Math.sin(ph * 0.7); q([[hx, hy - 3.8], [hx + 1.6, hy - 3.7 + f * 0.1], [hx + 1.45, hy - 2.9], [hx + 1.7, hy - 2.4], [hx + 1.1, hy - 2.6], [hx + 0.9, hy - 1.9], [hx + 0.6, hy - 2.5], [hx, hy - 2.3]]);   // a ragged banner
    q([[hx - 0.35, hy - 4.3], [hx, hy - 3.9], [hx + 0.35, hy - 4.3], [hx + 0.2, hy - 3.8], [hx - 0.2, hy - 3.8]]); }   // horns on the pole
  else q([[hx, hy + 0.15], [hx + 0.2, hy - 0.5], [hx + 0.3, hy - 1.75], [hx + 0.75, hy - 1.55], [hx + 0.95, hy - 1.75], [hx + 1.15, hy - 1.3], [hx + 0.95, hy - 0.95], [hx + 1.0, hy - 0.6], [hx + 0.3, hy - 0.45]]);   // a jagged cleaver
  const bx = -1.25 * w, by = -2.9;
  if (weapon === 2) { const b0 = -1.9 - sw, ex = bx + Math.cos(b0) * 1.3, ey = by + Math.sin(b0) * 1.3; q([[bx, by - 0.2], [ex, ey - 0.2], [ex, ey + 0.2], [bx, by + 0.2]]); q([[ex, ey], [ex - 0.35, ey - 1.4], [ex - 0.85, ey - 1.1], [ex - 0.25, ey + 0.1]]); }
  else { q([[bx + 0.2, by - 0.15], [bx - 0.3, by + 0.6], [bx - 0.05, by + 0.75], [bx + 0.35, by + 0.05]]); el(bx - 0.25, by + 0.55, 0.78, 0.78); }   // shield arm
}

/** A whole rank of charging greenskins as one backlit silhouette: a thin edge lit by the sky behind them, the body dark. */
export function greenskinRank(c: Ctx, list: { x: number; y: number; s: number; ph: number; kind: number; weapon: number }[], body: string, rim: string, edge = 2.5) {
  const o = (g: { s: number }) => Math.min(edge, Math.max(0.5, g.s * 0.03));   // a thin lit edge, never a thick outline
  // filled in small batches: one path with thousands of overlapping figures is very slow to fill (user report 2026-12-10)
  const CH = 24;
  for (let i = 0; i < list.length; i += CH) {
    const part = list.slice(i, i + CH);
    c.fillStyle = rim; c.beginPath(); for (const g of part) greenskinPath(c, g.x - o(g) * 0.6, g.y - o(g), g.s, g.ph, g.kind, g.weapon); c.fill();
  }
  for (let i = 0; i < list.length; i += CH) {
    const part = list.slice(i, i + CH);
    c.fillStyle = body; c.beginPath(); for (const g of part) greenskinPath(c, g.x, g.y, g.s, g.ph, g.kind, g.weapon); c.fill();
  }
}

/** A crude greenskin war banner on the ridge, as a backlit silhouette: pole, horns, skull, a long ragged cloth. */
export function warBanner(c: Ctx, x: number, y: number, h: number, ph: number, body: string, rim: string) {
  const draw = (dx: number, dy: number) => {
    c.beginPath(); const p = (px: number, py: number) => [x + dx + px * h, y + dy + py * h];
    const pole = [[-0.012, 0], [0.012, 0], [0.012 + Math.sin(ph) * 0.02, -1], [-0.012 + Math.sin(ph) * 0.02, -1]].map(([a, b]) => p(a, b));
    c.moveTo(pole[0][0], pole[0][1]); pole.slice(1).forEach(([a, b]) => c.lineTo(a, b)); c.closePath();
    const tx = Math.sin(ph) * 0.02, cl: number[][] = [[tx, -0.95]];
    for (let i = 1; i <= 5; i++) cl.push([tx + i * 0.07, -0.95 + Math.sin(ph * 2 + i) * 0.015]);
    for (let i = 5; i >= 0; i--) cl.push([tx + i * 0.07 + Math.sin(ph * 2.2 + i) * 0.03, -0.45 - (i % 2) * 0.12 + Math.sin(ph * 1.7 + i) * 0.02]);
    const cp = cl.map(([a, b]) => p(a, b)); c.moveTo(cp[0][0], cp[0][1]); cp.slice(1).forEach(([a, b]) => c.lineTo(a, b)); c.closePath();
    const hn = [[tx - 0.12, -1.12], [tx, -1.0], [tx + 0.12, -1.12], [tx + 0.05, -0.98], [tx - 0.05, -0.98]].map(([a, b]) => p(a, b));
    c.moveTo(hn[0][0], hn[0][1]); hn.slice(1).forEach(([a, b]) => c.lineTo(a, b)); c.closePath();
    const [sx, sy] = p(tx, -1.02); c.moveTo(sx + h * 0.045, sy); c.ellipse(sx, sy, h * 0.045, h * 0.05, 0, 0, TAU);
    c.fill();
  };
  c.fillStyle = rim; draw(-h * 0.006, -h * 0.008); c.fillStyle = body; draw(h * 0.002, h * 0.002);
}

/** A skull lying on the ground (s = its half-width), lit from the given side. */
export function skull(c: Ctx, x: number, y: number, s: number, rot: number, lit: number[]) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const g = c.createRadialGradient(-s * 0.3, -s * 0.4, 0, 0, 0, s * 1.3); g.addColorStop(0, rgb(lit, 1)); g.addColorStop(1, rgb(lit, 0.35));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, -s * 0.15, s, s * 0.85, 0, 0, TAU); c.fill(); c.fillRect(-s * 0.55, s * 0.4, s * 1.1, s * 0.45);
  c.fillStyle = "rgba(8,2,2,.75)"; c.fillRect(-s * 1.2, s * 0.25, s * 2.4, s);   // half sunk in the dirt
  c.fillStyle = "rgba(10,2,2,.9)"; c.beginPath(); c.ellipse(-s * 0.4, -s * 0.05, s * 0.25, s * 0.22, 0, 0, TAU); c.ellipse(s * 0.4, -s * 0.05, s * 0.25, s * 0.22, 0, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(0, s * 0.18); c.lineTo(-s * 0.1, s * 0.38); c.lineTo(s * 0.1, s * 0.38); c.closePath(); c.fill();
  c.restore();
}

/** Blood running down a pane from (x, y): a stream len long that wanders a little, thick head, thin trail, a highlight. */
export function bloodRun(c: Ctx, x: number, y: number, len: number, w: number, seed: number) {
  if (len < 1) return;
  const n = Math.max(3, Math.round(len / (6 * Math.max(1, w / 6)))), L: number[][] = [], R: number[][] = [];
  for (let i = 0; i <= n; i++) { const u = i / n, yy = y + u * len, xx = x + Math.sin(seed + u * 5) * w * 0.6 * u, ww = w * (0.45 + 0.35 * Math.sin(seed * 3 + u * 9) ** 2) * (0.6 + 0.4 * u);
    L.push([xx - ww, yy]); R.unshift([xx + ww, yy]); }
  const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, "#6a0610"); g.addColorStop(0.45, "#c8141f"); g.addColorStop(1, "#520408");
  c.fillStyle = g; polyPath(c, [...L, ...R]); c.fill();
  const [hx, hy] = [(L[n][0] + R[0][0]) / 2, y + len]; c.beginPath(); c.ellipse(hx, hy, w * 1.05, w * 1.3, 0, 0, TAU); c.fill();   // the drop at its head
  c.strokeStyle = "rgba(255,120,120,.35)"; c.lineWidth = Math.max(1, w * 0.18); c.beginPath(); c.moveTo(L[0][0] + w * 0.35, y); for (let i = 1; i <= n; i++) c.lineTo(L[i][0] + w * 0.35, L[i][1]); c.stroke();
  c.fillStyle = "rgba(255,170,170,.45)"; c.beginPath(); c.ellipse(hx - w * 0.35, hy - w * 0.4, w * 0.25, w * 0.35, 0, 0, TAU); c.fill();
}

export const FLOOR_ROT: FloorTone = { far: "22,26,12", near: "46,48,24", lit: "210,230,150", dark: "6,8,2", joint: "4,5,2", edge: "170,200,110" };

/** The outline of Nurgle's plague bell, hanging point at the origin, s = a third of its height. */
function bellPath(c: Ctx, s: number) {
  c.beginPath(); c.moveTo(-0.32 * s, 0.38 * s);
  c.bezierCurveTo(-0.62 * s, 0.42 * s, -0.6 * s, 1.0 * s, -0.62 * s, 1.5 * s);
  c.bezierCurveTo(-0.64 * s, 1.85 * s, -0.95 * s, 2.0 * s, -1.05 * s, 2.18 * s);
  c.quadraticCurveTo(0, 2.36 * s, 1.05 * s, 2.18 * s);
  c.bezierCurveTo(0.95 * s, 2.0 * s, 0.64 * s, 1.85 * s, 0.62 * s, 1.5 * s);
  c.bezierCurveTo(0.6 * s, 1.0 * s, 0.62 * s, 0.42 * s, 0.32 * s, 0.38 * s);
  c.closePath();
}
/** Nurgle's plague bell: corroded bronze crusted with verdigris, a crack up from the lip, his three-orbed mark embossed, the
 *  clapper glimpsed inside the mouth as it swings. Drawn at the origin (its hanging point). */
export function plagueBell(c: Ctx, s: number, clap: number) {
  c.strokeStyle = "#3a2c14"; c.lineWidth = s * 0.1; c.beginPath(); c.arc(0, 0.18 * s, 0.2 * s, 0, TAU); c.stroke();   // the crown loop
  c.fillStyle = "rgba(4,6,2,.9)"; c.beginPath(); c.ellipse(clap * 0.25 * s, 2.2 * s, 0.98 * s, 0.17 * s, 0, 0, Math.PI); c.fill();   // the dark of the mouth
  c.fillStyle = "#2a2010"; c.beginPath(); c.arc(clap * 0.55 * s, 2.24 * s, 0.17 * s, 0, TAU); c.fill();   // the clapper
  bellPath(c, s);
  const g = c.createLinearGradient(-1.05 * s, 0, 1.05 * s, 0); g.addColorStop(0, "#2c1e0a"); g.addColorStop(0.3, "#9a7434"); g.addColorStop(0.42, "#d0a85a"); g.addColorStop(0.6, "#6e5024"); g.addColorStop(1, "#1e1406");
  c.fillStyle = g; c.fill();
  c.save(); bellPath(c, s); c.clip();
  for (const [x, y, r] of [[-0.45, 0.9, 0.5], [0.4, 1.7, 0.55], [-0.2, 2.0, 0.4], [0.5, 0.7, 0.35], [-0.7, 1.9, 0.45]]) glow(c, x * s, y * s, r * s, "90,150,90", 0.75);   // verdigris
  c.strokeStyle = "rgba(70,130,80,.5)"; c.lineWidth = s * 0.05; for (const x of [-0.5, -0.1, 0.25, 0.55]) { c.beginPath(); c.moveTo(x * s, 1.3 * s); c.quadraticCurveTo((x + 0.05) * s, 1.8 * s, (x - 0.03) * s, 2.3 * s); c.stroke(); }   // green streaks running down
  c.strokeStyle = "rgba(20,10,4,.6)"; c.lineWidth = s * 0.03; for (const x of [-0.3, 0.1, 0.4]) { c.beginPath(); c.moveTo(x * s, 0.5 * s); c.lineTo((x + 0.04) * s, 1.1 * s); c.stroke(); }   // grime
  c.strokeStyle = "#140c04"; c.lineWidth = s * 0.035; c.beginPath(); c.moveTo(0.22 * s, 2.3 * s); c.lineTo(0.3 * s, 1.95 * s); c.lineTo(0.2 * s, 1.75 * s); c.lineTo(0.28 * s, 1.5 * s); c.stroke();   // the crack
  for (const [x, y] of [[0, 1.02], [-0.19, 1.34], [0.19, 1.34]]) {   // Nurgle's mark: three orbs, embossed
    c.fillStyle = "rgba(30,20,8,.55)"; c.beginPath(); c.arc(x * s + s * 0.015, y * s + s * 0.02, 0.15 * s, 0, TAU); c.fill();
    const og = c.createRadialGradient(x * s - 0.05 * s, y * s - 0.05 * s, 0, x * s, y * s, 0.15 * s); og.addColorStop(0, "#e2c27a"); og.addColorStop(1, "#5a4018");
    c.fillStyle = og; c.beginPath(); c.arc(x * s, y * s, 0.14 * s, 0, TAU); c.fill(); }
  c.restore();
  c.strokeStyle = "#4a3414"; c.lineWidth = s * 0.08; c.beginPath(); c.ellipse(0, 2.2 * s, 1.03 * s, 0.13 * s, 0, 0.05, Math.PI - 0.05); c.stroke();   // the lip ring
  c.strokeStyle = "rgba(255,230,160,.45)"; c.lineWidth = s * 0.025; c.beginPath(); c.moveTo(-0.38 * s, 0.6 * s); c.quadraticCurveTo(-0.5 * s, 1.3 * s, -0.75 * s, 2.0 * s); c.stroke();   // the shine
}

/** A bloated fly: a dark green-sheened body and two flickering wings (ph). */
export function fly(c: Ctx, x: number, y: number, s: number, ph: number) {
  const up = Math.sin(ph) > 0;
  c.fillStyle = "rgba(200,220,180,.35)"; c.beginPath(); c.ellipse(x - s * 0.5, y - s * (up ? 0.7 : 0.2), s * 0.7, s * 0.3, up ? -0.6 : -0.2, 0, TAU); c.ellipse(x + s * 0.5, y - s * (up ? 0.7 : 0.2), s * 0.7, s * 0.3, up ? 0.6 : 0.2, 0, TAU); c.fill();
  c.fillStyle = "#10140a"; c.beginPath(); c.ellipse(x, y, s * 0.5, s * 0.75, 0, 0, TAU); c.fill();
  if (s > 2.5) { c.fillStyle = "rgba(120,170,80,.5)"; c.beginPath(); c.ellipse(x - s * 0.15, y - s * 0.2, s * 0.15, s * 0.3, 0, 0, TAU); c.fill(); c.fillStyle = "#6a1010"; c.beginPath(); c.arc(x - s * 0.22, y - s * 0.65, s * 0.18, 0, TAU); c.arc(x + s * 0.22, y - s * 0.65, s * 0.18, 0, TAU); c.fill(); }
}

export const FLOOR_ARCANE: FloorTone = { far: "12,12,34", near: "30,28,60", lit: "200,210,255", dark: "2,2,10", joint: "2,2,8", edge: "160,170,255" };

/** One tongue of fire: base w wide at (x, y), tip h above, swaying; white-hot at the root, colour, then gone. Use with "lighter". */
export function flameTongue(c: Ctx, x: number, y: number, w: number, h: number, sway: number, hue: number, a = 1) {
  if (h <= 1 || w <= 0.5) return;
  c.beginPath(); c.moveTo(x - w, y);
  c.bezierCurveTo(x - w * 1.1, y - h * 0.35, x + sway * 0.4 - w * 0.6, y - h * 0.65, x + sway, y - h);
  c.bezierCurveTo(x + sway * 0.4 + w * 0.5, y - h * 0.6, x + w * 1.1, y - h * 0.35, x + w, y); c.closePath();
  const g = c.createLinearGradient(0, y, 0, y - h); g.addColorStop(0, `hsla(${hue},100%,92%,${0.9 * a})`); g.addColorStop(0.3, `hsla(${hue},95%,65%,${0.75 * a})`); g.addColorStop(0.75, `hsla(${hue + 25},90%,50%,${0.35 * a})`); g.addColorStop(1, `hsla(${hue + 40},90%,50%,0)`);
  c.fillStyle = g; c.fill();
}

/** A feather (Tzeentch's iridescent blue-violet): a shaft, two vanes with barbs and a split or two; s = half its length. */
export function feather(c: Ctx, s: number, hue: number) {
  const vane = (side: number) => { c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(side * s * 0.38, -s * 0.7, side * s * 0.34, s * 0.3, side * s * 0.12, s * 0.85); c.lineTo(0, s * 0.8); c.closePath(); };
  for (const side of [-1, 1]) { vane(side); const g = c.createLinearGradient(0, -s, side * s * 0.3, s); g.addColorStop(0, `hsla(${hue},80%,72%,.95)`); g.addColorStop(0.5, `hsla(${hue + 40},75%,55%,.95)`); g.addColorStop(1, `hsla(${hue + 80},70%,45%,.9)`); c.fillStyle = g; c.fill(); }
  c.strokeStyle = `hsla(${hue + 20},60%,30%,.5)`; c.lineWidth = Math.max(0.6, s * 0.012);   // barbs
  for (let i = 1; i < 12; i++) { const y = -s + (i / 12) * s * 1.7, wv = Math.sin((i / 12) * Math.PI) * s * 0.33; c.beginPath(); c.moveTo(-wv, y - s * 0.08); c.lineTo(0, y); c.lineTo(wv, y - s * 0.08); c.stroke(); }
  c.strokeStyle = "rgba(0,0,10,.6)"; c.lineWidth = Math.max(0.8, s * 0.03); c.beginPath(); c.moveTo(s * 0.06, -s * 0.1); c.lineTo(s * 0.3, -s * 0.18); c.moveTo(-s * 0.05, s * 0.35); c.lineTo(-s * 0.26, s * 0.3); c.stroke();   // splits in the vanes
  c.strokeStyle = "rgba(240,235,255,.9)"; c.lineWidth = Math.max(0.8, s * 0.035); c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.04, 0, 0, s * 1.15); c.stroke();   // the shaft
}

/** A Norscan longship in side view, prow to the left, waterline at the origin; s = half its length. Dragon prow, curled stern,
 *  clinker planks, a row of painted shields, oars, a striped square sail with the eight-pointed star of Chaos. flash 0..1
 *  lights it up (lightning); burn 0..1 sets it alight (sinking scene). */
export function longship(c: Ctx, s: number, ph: number, flash = 0, burn = 0) {
  const wood = (k: number) => rgb([60 + 120 * flash, 40 + 100 * flash, 26 + 80 * flash], k);
  // rigging behind the sail
  c.strokeStyle = `rgba(20,16,12,.9)`; c.lineWidth = Math.max(1, s * 0.008);
  c.beginPath(); c.moveTo(0, -s * 1.62); c.lineTo(-s * 1.05, -s * 0.3); c.moveTo(0, -s * 1.62); c.lineTo(s * 1.0, -s * 0.28); c.stroke();
  // mast and yard
  c.fillStyle = wood(0.7); c.fillRect(-s * 0.025, -s * 1.65, s * 0.05, s * 1.6); c.fillRect(-s * 0.62, -s * 1.5, s * 1.24, s * 0.035);
  // the sail: billowing, red and black stripes, the star of Chaos; torn along the foot
  const bil = Math.sin(ph) * s * 0.04;
  c.save(); c.beginPath(); c.moveTo(-s * 0.6, -s * 1.47);
  c.lineTo(s * 0.6, -s * 1.47); c.quadraticCurveTo(s * 0.7 + bil, -s * 0.95, s * 0.6, -s * 0.48);
  for (let i = 0; i <= 8; i++) c.lineTo(s * (0.6 - i * 0.15), -s * (0.48 + (i % 2) * 0.05 + (i === 3 ? 0.12 : 0)));
  c.quadraticCurveTo(-s * 0.7 + bil, -s * 0.95, -s * 0.6, -s * 1.47); c.closePath(); c.clip();
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? rgb([20 + 200 * flash, 18 + 180 * flash, 18 + 180 * flash]) : rgb([110 + 140 * flash, 14 + 60 * flash, 12 + 60 * flash]); c.fillRect(-s * 0.7 + i * s * 0.235, -s * 1.5, s * 0.24, s * 1.1); }
  const sg = c.createLinearGradient(-s * 0.6, 0, s * 0.6, 0); sg.addColorStop(0, "rgba(0,0,0,.45)"); sg.addColorStop(0.5, "rgba(255,255,255,.06)"); sg.addColorStop(1, "rgba(0,0,0,.5)"); c.fillStyle = sg; c.fillRect(-s * 0.7, -s * 1.5, s * 1.4, s * 1.1);
  c.strokeStyle = flash > 0.3 ? `rgba(255,${Math.round(220 - 160 * flash)},${Math.round(200 - 170 * flash)},.95)` : "rgba(200,170,120,.8)"; c.lineWidth = Math.max(1, s * 0.03); c.lineCap = "round";
  const sx = 0, sy = -s * 0.98, sr = s * 0.3;   // the eight-pointed star: eight arrows from a ring
  c.beginPath(); c.arc(sx, sy, sr * 0.28, 0, TAU); c.stroke();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x1 = sx + Math.cos(a) * sr * 0.28, y1 = sy + Math.sin(a) * sr * 0.28, x2 = sx + Math.cos(a) * sr, y2 = sy + Math.sin(a) * sr;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.moveTo(x2, y2); c.lineTo(x2 - Math.cos(a - 0.5) * sr * 0.2, y2 - Math.sin(a - 0.5) * sr * 0.2); c.moveTo(x2, y2); c.lineTo(x2 - Math.cos(a + 0.5) * sr * 0.2, y2 - Math.sin(a + 0.5) * sr * 0.2); c.stroke(); }
  if (burn > 0) { c.fillStyle = `rgba(10,4,2,${0.8 * burn})`; c.fillRect(-s * 0.7, -s * 1.5, s * 1.4, s * 1.1 * burn); }
  c.restore();
  // oars, raking down into the water
  c.strokeStyle = wood(0.55); c.lineWidth = Math.max(1, s * 0.012);
  for (let i = 0; i < 8; i++) { const x = -s * 0.65 + i * s * 0.19, sw = Math.sin(ph * 1.3 + i * 0.2) * s * 0.06; c.beginPath(); c.moveTo(x, -s * 0.05); c.lineTo(x - s * 0.18 + sw, s * 0.2); c.stroke(); }
  // the hull: a long crescent, dragon neck at the prow, a curl at the stern
  c.beginPath(); c.moveTo(-s * 1.0, -s * 0.16);
  c.quadraticCurveTo(-s * 0.7, s * 0.14, 0, s * 0.15); c.quadraticCurveTo(s * 0.7, s * 0.14, s * 1.0, -s * 0.14);
  c.quadraticCurveTo(s * 1.12, -s * 0.32, s * 1.04, -s * 0.48); c.quadraticCurveTo(s * 0.96, -s * 0.56, s * 0.95, -s * 0.44); c.quadraticCurveTo(s * 1.0, -s * 0.36, s * 0.9, -s * 0.12);
  c.quadraticCurveTo(0, -s * 0.06, -s * 0.9, -s * 0.12);
  c.quadraticCurveTo(-s * 1.08, -s * 0.36, -s * 1.12, -s * 0.62); c.lineTo(-s * 1.24, -s * 0.66); c.lineTo(-s * 1.3, -s * 0.6); c.lineTo(-s * 1.2, -s * 0.56); c.quadraticCurveTo(-s * 1.12, -s * 0.36, -s * 1.0, -s * 0.16); c.closePath();
  const hg = c.createLinearGradient(0, -s * 0.2, 0, s * 0.16); hg.addColorStop(0, wood(1.1)); hg.addColorStop(1, wood(0.45)); c.fillStyle = hg; c.fill();
  c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = Math.max(1, s * 0.01); for (const k of [0.0, 0.07]) { c.beginPath(); c.moveTo(-s * 0.95, -s * 0.08 + k * s); c.quadraticCurveTo(0, s * 0.02 + k * s, s * 0.95, -s * 0.06 + k * s); c.stroke(); }   // planks
  c.fillStyle = flash > 0.3 ? "rgba(255,240,200,.95)" : "rgba(230,40,20,.95)"; c.beginPath(); c.arc(-s * 1.22, -s * 0.62, Math.max(1, s * 0.02), 0, TAU); c.fill();   // the dragon's eye
  // the shields along the side
  const SH = [[20, 18, 18], [120, 20, 16], [180, 170, 140], [20, 18, 18], [120, 20, 16], [60, 50, 40], [120, 20, 16], [20, 18, 18]];
  for (let i = 0; i < 8; i++) { const x = -s * 0.7 + i * s * 0.2, y = -s * 0.1, r = s * 0.085, col = SH[i];
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); g.addColorStop(0, rgb([col[0] + 80 * flash + 30, col[1] + 80 * flash + 25, col[2] + 80 * flash + 20])); g.addColorStop(1, rgb([col[0] * 0.6 + 60 * flash, col[1] * 0.6 + 60 * flash, col[2] * 0.6 + 60 * flash]));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = "rgba(160,150,130,.8)"; c.beginPath(); c.arc(x, y, r * 0.25, 0, TAU); c.fill(); }
}

/** A branching lightning bolt from (x, y) down to about y1, seeded so it holds its shape while it flickers. */
export function lightning(c: Ctx, x: number, y: number, y1: number, seed: number, w: number, a: number) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const branch = (x0: number, y0: number, len: number, ang: number, width: number, depth: number) => {
    let px = x0, py = y0; const pts = [[px, py]];
    for (let d = 0; d < len;) { const st = len / 10; ang += (rnd() - 0.5) * 0.9; px += Math.cos(ang) * st; py += Math.sin(ang) * st; d += st; pts.push([px, py]);
      if (depth < 2 && rnd() < 0.22) branch(px, py, len * 0.4, ang + (rnd() < 0.5 ? -0.7 : 0.7), width * 0.5, depth + 1); }
    for (const [lw, col] of [[width * 4, `rgba(150,170,255,${0.25 * a})`], [width, `rgba(245,245,255,${a})`]] as [number, string][]) {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); pts.forEach(([qx, qy], i) => (i ? c.lineTo(qx, qy) : c.moveTo(qx, qy))); c.stroke(); }
  };
  c.save(); c.lineJoin = "round"; c.lineCap = "round"; branch(x, y, y1 - y, Math.PI / 2, w, 0); c.restore();
}

/** One swell of a stormy sea across the width at baseline y: a dark wave band with whitecaps along its crest. */
export function swell(c: Ctx, W: number, y: number, amp: number, len: number, ph: number, body: string, foam: number, bottom: number) {
  const ys = (x: number) => y + Math.sin(x / len + ph) * amp + Math.sin(x / (len * 0.43) + ph * 1.7) * amp * 0.35;
  c.beginPath(); c.moveTo(0, bottom); for (let x = 0; x <= W; x += 12) c.lineTo(x, ys(x)); c.lineTo(W, bottom); c.closePath(); c.fillStyle = body; c.fill();
  if (foam > 0) { c.strokeStyle = `rgba(220,230,240,${foam})`; c.lineWidth = Math.max(1, amp * 0.12);
    for (let x = 0; x <= W; x += 12) { const d = ys(x + 6) - ys(x); if (d < -amp * 0.12) { c.beginPath(); c.moveTo(x, ys(x) + 1); c.lineTo(x + 12, ys(x + 12) + 1); c.stroke(); } } }
  return ys;
}

/** One dragon wing from the shoulder at the origin: an arm bone to the wrist, four finger bones fanning out, membrane between
 *  them with a scalloped trailing edge, glowing where the low sun shines through. side 1 = reaching right; flap -1..1. */
function dragonWing(c: Ctx, s: number, flap: number, side: number, near: boolean) {
  const wx = side * s * 0.9, wy = -s * (0.55 + 0.45 * flap), tips = [[1.95, -0.55 - flap * 0.6], [1.75, 0.15 - flap * 0.2], [1.3, 0.55], [0.75, 0.62]].map(([a, b]) => [side * a * s, b * s]);
  c.beginPath(); c.moveTo(0, -s * 0.08); c.lineTo(wx, wy); c.lineTo(tips[0][0], tips[0][1]);
  for (let i = 1; i < tips.length; i++) { const a = tips[i - 1], b = tips[i]; c.quadraticCurveTo((a[0] + b[0]) / 2 - side * s * 0.05, (a[1] + b[1]) / 2 - s * 0.12, b[0], b[1]); }
  c.quadraticCurveTo(side * s * 0.35, s * 0.42, side * s * 0.1, s * 0.18); c.closePath();
  const g = c.createRadialGradient(wx, wy + s * 0.4, 0, wx, wy + s * 0.4, s * 1.6); g.addColorStop(0, near ? "rgba(255,120,60,.92)" : "rgba(200,80,40,.9)"); g.addColorStop(0.5, near ? "rgba(140,30,18,.95)" : "rgba(90,20,14,.95)"); g.addColorStop(1, "rgba(40,8,6,.98)");
  c.fillStyle = g; c.fill();
  c.strokeStyle = "rgba(255,170,90,.5)"; c.lineWidth = Math.max(1, s * 0.012); c.stroke();
  c.strokeStyle = near ? "#2a0c06" : "#1c0804"; c.lineCap = "round";
  c.lineWidth = Math.max(1.5, s * 0.06); c.beginPath(); c.moveTo(0, -s * 0.08); c.lineTo(wx, wy); c.stroke();   // the arm
  c.lineWidth = Math.max(1, s * 0.028); for (const [tx, ty] of tips) { c.beginPath(); c.moveTo(wx, wy); c.quadraticCurveTo((wx + tx) / 2, (wy + ty) / 2 - s * 0.08, tx, ty); c.stroke(); }   // the fingers
  c.fillStyle = "#e8d8b8"; c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + side * s * 0.05, wy - s * 0.16); c.lineTo(wx + side * s * 0.1, wy - s * 0.02); c.closePath(); c.fill();   // the wrist claw
}
/** A dragon in flight seen from below and to the side, heading left; s = half its body length. */
export function dragonFlying(c: Ctx, s: number, flap: number) {
  dragonWing(c, s, flap * 0.9, 1, false);   // the far wing behind the body
  // tail: long, tapering, a spade at the end
  c.beginPath(); c.moveTo(s * 0.5, -s * 0.12); c.bezierCurveTo(s * 1.4, -s * 0.05, s * 2.0, s * 0.4, s * 2.7, s * 0.25); c.lineTo(s * 2.95, s * 0.12); c.lineTo(s * 2.85, s * 0.38); c.lineTo(s * 2.65, s * 0.33);
  c.bezierCurveTo(s * 1.9, s * 0.5, s * 1.3, s * 0.12, s * 0.5, s * 0.12); c.closePath();
  const tg = c.createLinearGradient(0, -s * 0.2, 0, s * 0.4); tg.addColorStop(0, "#6a1a10"); tg.addColorStop(1, "#1a0604"); c.fillStyle = tg; c.fill();
  // body and neck, head pointing forward
  c.beginPath(); c.moveTo(s * 0.6, -s * 0.15); c.bezierCurveTo(s * 0.2, -s * 0.32, -s * 0.5, -s * 0.3, -s * 0.85, -s * 0.2);
  c.bezierCurveTo(-s * 1.2, -s * 0.12, -s * 1.45, -s * 0.28, -s * 1.7, -s * 0.3); c.lineTo(-s * 2.05, -s * 0.22); c.lineTo(-s * 1.75, -s * 0.12);
  c.bezierCurveTo(-s * 1.4, -s * 0.02, -s * 1.1, s * 0.1, -s * 0.7, s * 0.14); c.bezierCurveTo(-s * 0.2, s * 0.25, s * 0.3, s * 0.2, s * 0.6, s * 0.12); c.closePath();
  const bg = c.createLinearGradient(0, -s * 0.35, 0, s * 0.25); bg.addColorStop(0, "#8a2a16"); bg.addColorStop(0.5, "#4a120a"); bg.addColorStop(1, "#c86a3a"); c.fillStyle = bg; c.fill();   // the pale belly catches the light from below
  c.strokeStyle = "rgba(255,180,110,.45)"; c.lineWidth = Math.max(1, s * 0.01); c.stroke();
  c.fillStyle = "#e8d8b8"; for (let i = 0; i < 4; i++) { const x = -s * (1.6 - i * 0.1); c.beginPath(); c.moveTo(x, -s * 0.29); c.lineTo(x + s * 0.06, -s * 0.42); c.lineTo(x + s * 0.09, -s * 0.28); c.closePath(); c.fill(); }   // horns and the crest
  c.fillStyle = "#ffd060"; c.beginPath(); c.arc(-s * 1.78, -s * 0.22, Math.max(1, s * 0.022), 0, TAU); c.fill();
  // legs tucked under
  c.fillStyle = "#3a0e08"; c.beginPath(); c.ellipse(-s * 0.35, s * 0.2, s * 0.16, s * 0.07, 0.4, 0, TAU); c.ellipse(s * 0.35, s * 0.18, s * 0.18, s * 0.08, -0.3, 0, TAU); c.fill();
  dragonWing(c, s, flap, -1, true);   // the near wing in front
}

/** A dragon's head in profile facing left, s = its length: a long armoured snout, brow ridge, swept horns, frills, a jaw that
 *  opens (0..1), teeth, a burning slit eye, smoke from the nostrils. Origin at the back of the skull. */
export function dragonHead(c: Ctx, s: number, jaw: number, eye: number, ph: number) {
  const j = jaw * 0.32;
  // neck behind
  c.beginPath(); c.moveTo(s * 0.05, -s * 0.18); c.bezierCurveTo(s * 0.5, -s * 0.2, s * 0.9, s * 0.1, s * 1.3, s * 0.6); c.lineTo(s * 0.9, s * 0.9); c.bezierCurveTo(s * 0.6, s * 0.4, s * 0.3, s * 0.25, s * 0.0, s * 0.2); c.closePath();
  const ng = c.createLinearGradient(0, -s * 0.2, 0, s * 0.8); ng.addColorStop(0, "#7a2412"); ng.addColorStop(1, "#200604"); c.fillStyle = ng; c.fill();
  for (let i = 0; i < 6; i++) { const u = i / 6, x = s * (0.15 + u * 0.95), y = -s * 0.18 + u * u * s * 0.75; c.fillStyle = "#d8c4a0"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * 0.08, y - s * 0.14); c.lineTo(x + s * 0.12, y + s * 0.02); c.closePath(); c.fill(); }   // spines down the neck
  // lower jaw, swung open
  c.save(); c.translate(-s * 0.05, s * 0.08); c.rotate(j);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 0.95, -s * 0.02); c.quadraticCurveTo(-s * 1.0, s * 0.05, -s * 0.9, s * 0.09); c.quadraticCurveTo(-s * 0.4, s * 0.16, s * 0.05, s * 0.16); c.closePath();
  const jg = c.createLinearGradient(0, 0, 0, s * 0.16); jg.addColorStop(0, "#5a1a0e"); jg.addColorStop(1, "#c07040"); c.fillStyle = jg; c.fill();
  c.fillStyle = "#f0e6cc"; for (let i = 0; i < 7; i++) { const x = -s * (0.85 - i * 0.11); c.beginPath(); c.moveTo(x, -s * 0.01); c.lineTo(x + s * 0.025, -s * (0.07 + (i % 2) * 0.02)); c.lineTo(x + s * 0.05, -s * 0.01); c.closePath(); c.fill(); }
  c.restore();
  if (jaw > 0.05) { c.fillStyle = "rgba(255,140,40,.85)"; c.beginPath(); c.moveTo(-s * 0.05, s * 0.06); c.lineTo(-s * 0.9, s * 0.02); c.lineTo(-s * 0.85 * Math.cos(j), s * 0.02 + s * 0.85 * Math.sin(j)); c.closePath(); c.fill(); }   // the furnace glow inside
  // skull and upper jaw
  c.beginPath(); c.moveTo(s * 0.08, -s * 0.2); c.quadraticCurveTo(-s * 0.2, -s * 0.34, -s * 0.42, -s * 0.22); c.quadraticCurveTo(-s * 0.7, -s * 0.16, -s * 1.02, -s * 0.06);
  c.quadraticCurveTo(-s * 1.08, 0, -s * 1.0, s * 0.06); c.lineTo(-s * 0.05, s * 0.1); c.quadraticCurveTo(s * 0.12, s * 0.02, s * 0.08, -s * 0.2); c.closePath();
  const hg = c.createLinearGradient(0, -s * 0.34, 0, s * 0.1); hg.addColorStop(0, "#a8361c"); hg.addColorStop(0.6, "#5a160a"); hg.addColorStop(1, "#2a0804"); c.fillStyle = hg; c.fill();
  c.strokeStyle = "rgba(255,190,120,.5)"; c.lineWidth = Math.max(1, s * 0.008); c.stroke();
  c.save(); c.beginPath(); c.moveTo(s * 0.08, -s * 0.2); c.quadraticCurveTo(-s * 0.2, -s * 0.34, -s * 0.42, -s * 0.22); c.quadraticCurveTo(-s * 0.7, -s * 0.16, -s * 1.02, -s * 0.06); c.lineTo(-s * 1.0, s * 0.06); c.lineTo(-s * 0.05, s * 0.1); c.closePath(); c.clip();
  c.strokeStyle = "rgba(20,4,2,.22)"; c.lineWidth = Math.max(0.6, s * 0.003);   // fine overlapping scales, staggered
  for (let k = 0; k < 6; k++) for (let i = 0; i < 26; i++) { const x = -s * (1.0 - i * 0.042) + (k % 2) * s * 0.021, y = -s * (0.24 - k * 0.055); c.beginPath(); c.arc(x, y, s * 0.022, 0.25, Math.PI - 0.25); c.stroke(); }
  const shine = c.createLinearGradient(0, -s * 0.3, 0, -s * 0.1); shine.addColorStop(0, "rgba(255,200,150,.18)"); shine.addColorStop(1, "rgba(255,200,150,0)"); c.fillStyle = shine; c.fillRect(-s * 1.1, -s * 0.35, s * 1.3, s * 0.25);
  c.restore();
  c.fillStyle = "#f0e6cc"; for (let i = 0; i < 6; i++) { const x = -s * (0.95 - i * 0.12); c.beginPath(); c.moveTo(x, s * 0.06); c.lineTo(x + s * 0.025, s * (0.13 + (i % 2) * 0.03)); c.lineTo(x + s * 0.05, s * 0.07); c.closePath(); c.fill(); }   // upper teeth
  // brow ridge, horns sweeping back, cheek frill
  c.fillStyle = "#3a0e06"; c.beginPath(); c.moveTo(-s * 0.55, -s * 0.2); c.quadraticCurveTo(-s * 0.4, -s * 0.3, -s * 0.2, -s * 0.28); c.lineTo(-s * 0.3, -s * 0.2); c.closePath(); c.fill();
  for (const [x, y, l, a] of [[-0.15, -0.3, 0.7, -0.35], [0.0, -0.22, 0.55, -0.15], [-0.05, -0.05, 0.35, 0.25]]) {
    const hgr = c.createLinearGradient(x * s, y * s, (x + l) * s, (y + a * l) * s); hgr.addColorStop(0, "#e8d8b8"); hgr.addColorStop(1, "#5a4a30");
    c.fillStyle = hgr; c.beginPath(); c.moveTo(x * s, y * s - s * 0.04); c.quadraticCurveTo((x + l * 0.6) * s, (y + a * l * 0.4 - 0.08) * s, (x + l) * s, (y + a * l) * s); c.quadraticCurveTo((x + l * 0.5) * s, (y + a * l * 0.5 + 0.03) * s, x * s, y * s + s * 0.04); c.closePath(); c.fill(); }
  // the eye: gold, a black slit, glowing
  glow(c, -s * 0.42, -s * 0.16, s * 0.12, "255,200,60", 0.6 * eye);
  c.fillStyle = "#ffcc40"; c.beginPath(); c.ellipse(-s * 0.42, -s * 0.16, s * 0.045, s * 0.025, -0.15, 0, TAU); c.fill();
  c.fillStyle = "#1a0602"; c.beginPath(); c.ellipse(-s * 0.42, -s * 0.16, s * 0.008, s * 0.024, 0, 0, TAU); c.fill();
  // nostril with a curl of smoke
  c.fillStyle = "#140402"; c.beginPath(); c.ellipse(-s * 0.95, -s * 0.03, s * 0.025, s * 0.012, 0.3, 0, TAU); c.fill();
  for (let i = 0; i < 4; i++) glow(c, -s * (0.98 + i * 0.05) + Math.sin(ph + i) * s * 0.03, -s * (0.06 + i * 0.07), s * (0.04 + i * 0.025), "120,110,100", 0.35 * (1 - i / 4) * (1 - jaw));
}

/** A rocky crag silhouette rising from the bottom edge: jagged top, lit edge along the top from the given colour. */
export function crag(c: Ctx, pts: number[][], W: number, H: number, body: string, lit: string) {
  c.beginPath(); c.moveTo(pts[0][0] * W, H); for (const [x, y] of pts) c.lineTo(x * W, y * H); c.lineTo(pts[pts.length - 1][0] * W, H); c.closePath(); c.fillStyle = body; c.fill();
  c.strokeStyle = lit; c.lineWidth = 2; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H))); c.stroke();
}

/** A dressed stone block (falling, tumbling, piled): bevelled, lit from the upper left. w×h centred at the origin. */
export function stoneBlock(c: Ctx, w: number, h: number, stone: number[], seed: number) {
  const j = (k: number) => (((seed * 9301 + k * 49297) % 233280) / 233280 - 0.5) * 0.12;
  const p = [[-w / 2 * (1 + j(1)), -h / 2 * (1 + j(2))], [w / 2 * (1 + j(3)), -h / 2 * (1 + j(4))], [w / 2 * (1 + j(5)), h / 2 * (1 + j(6))], [-w / 2 * (1 + j(7)), h / 2 * (1 + j(8))]];
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, rgb(stone, 1.25)); g.addColorStop(1, rgb(stone, 0.55));
  c.fillStyle = g; polyPath(c, p); c.fill();
  c.strokeStyle = rgb(stone, 1.6, 0.5); c.lineWidth = Math.max(1, Math.min(w, h) * 0.06); c.beginPath(); c.moveTo(p[3][0], p[3][1]); c.lineTo(p[0][0], p[0][1]); c.lineTo(p[1][0], p[1][1]); c.stroke();
  c.strokeStyle = "rgba(0,0,0,.55)"; c.beginPath(); c.moveTo(p[1][0], p[1][1]); c.lineTo(p[2][0], p[2][1]); c.lineTo(p[3][0], p[3][1]); c.stroke();
}

/** A dwarf iron lantern on a wall bracket, lit (k 0..1) with a flickering flame and its warm glow. */
export function lantern(c: Ctx, x: number, y: number, s: number, k: number, fl: number) {
  c.strokeStyle = "#1c1814"; c.lineWidth = Math.max(1, s * 0.12); c.beginPath(); c.moveTo(x - s * 1.2, y - s * 1.4); c.lineTo(x, y - s * 1.4); c.lineTo(x, y - s * 1.05); c.stroke();   // bracket
  if (k > 0) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, s * 14, "255,170,80", 0.28 * k * fl); glow(c, x, y + s * 10, s * 10, "255,150,60", 0.12 * k); c.restore(); }
  c.fillStyle = "#2a241c"; polyPath(c, [[x - s * 0.55, y - s * 1.05], [x + s * 0.55, y - s * 1.05], [x + s * 0.4, y - s * 0.9], [x - s * 0.4, y - s * 0.9]]); c.fill();   // cap
  const g = c.createLinearGradient(0, y - s * 0.9, 0, y + s * 0.8); g.addColorStop(0, `rgba(255,${Math.round(180 + 60 * k)},${Math.round(90 + 80 * k)},${0.15 + 0.75 * k})`); g.addColorStop(1, `rgba(255,140,50,${0.1 + 0.6 * k})`);
  c.fillStyle = g; polyPath(c, [[x - s * 0.4, y - s * 0.9], [x + s * 0.4, y - s * 0.9], [x + s * 0.5, y + s * 0.8], [x - s * 0.5, y + s * 0.8]]); c.fill();
  if (k > 0) { c.fillStyle = `rgba(255,250,220,${k})`; c.beginPath(); c.ellipse(x, y + s * 0.15, s * 0.14, s * 0.32 * fl, 0, 0, TAU); c.fill(); }
  c.strokeStyle = "#1c1814"; c.lineWidth = Math.max(1, s * 0.08); for (const d of [-0.42, 0, 0.42]) { c.beginPath(); c.moveTo(x + d * s * 0.9, y - s * 0.9); c.lineTo(x + d * s * 1.15, y + s * 0.8); c.stroke(); }   // cage bars
  c.fillStyle = "#2a241c"; c.fillRect(x - s * 0.6, y + s * 0.8, s * 1.2, s * 0.18);
}

/** A dwarf rune (one of a few simple straight-line forms), glowing gold; s = its height. */
export function dwarfRune(c: Ctx, x: number, y: number, s: number, k: number, form = 0) {
  const F = [[[0, -0.5, 0, 0.5], [-0.3, -0.2, 0.3, 0.2], [0.3, -0.2, -0.3, 0.2]], [[0, -0.5, 0, 0.5], [0, -0.5, 0.35, -0.15], [0, 0, 0.35, 0.35]], [[-0.3, -0.5, -0.3, 0.5], [0.3, -0.5, 0.3, 0.5], [-0.3, 0, 0.3, 0]]][form % 3];
  c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, s * 1.2, "255,190,80", 0.35 * k); c.restore();
  c.save(); c.strokeStyle = `rgba(255,${Math.round(200 + 40 * k)},${Math.round(110 + 80 * k)},${k})`; c.lineWidth = Math.max(1.5, s * 0.09); c.lineCap = "round"; c.shadowColor = "rgba(255,170,60,.9)"; c.shadowBlur = s * 0.3;
  c.beginPath(); for (const [a, b, d, e] of F) { c.moveTo(x + a * s, y + b * s); c.lineTo(x + d * s, y + e * s); } c.stroke(); c.restore();
}

/** A dwarf of the shield wall from behind (bottom of the screen): a round shield with a bronze rim, boss and rune, a crested
 *  helm over it, an axe raised beside. Origin at the shield's centre, r its radius. */
export function dwarfShieldman(c: Ctx, r: number, ph: number, lit: number) {
  const l = (k: number) => Math.round(k * (0.4 + 0.6 * lit));
  c.strokeStyle = `rgb(${l(70)},${l(50)},${l(30)})`; c.lineWidth = Math.max(1.5, r * 0.07); c.lineCap = "round";   // axe haft and head, raised
  const ax = r * 0.75, ay = -r * 0.6 + Math.sin(ph) * r * 0.08; c.beginPath(); c.moveTo(ax, r * 0.4); c.lineTo(ax + r * 0.25, ay - r * 0.9); c.stroke();
  const bg = c.createLinearGradient(ax, ay - r * 1.2, ax + r * 0.7, ay - r * 0.6); bg.addColorStop(0, `rgb(${l(220)},${l(220)},${l(210)})`); bg.addColorStop(1, `rgb(${l(90)},${l(90)},${l(95)})`);
  c.fillStyle = bg; c.beginPath(); c.moveTo(ax + r * 0.22, ay - r * 0.75); c.quadraticCurveTo(ax + r * 0.75, ay - r * 1.15, ax + r * 0.7, ay - r * 0.55); c.quadraticCurveTo(ax + r * 0.5, ay - r * 0.62, ax + r * 0.28, ay - r * 0.55); c.closePath(); c.fill();
  // helm over the rim: a domed cap, a crest, cheek guards
  const hg = c.createRadialGradient(-r * 0.15, -r * 1.05, 0, 0, -r * 0.9, r * 0.5); hg.addColorStop(0, `rgb(${l(230)},${l(200)},${l(130)})`); hg.addColorStop(1, `rgb(${l(90)},${l(70)},${l(40)})`);
  c.fillStyle = hg; c.beginPath(); c.arc(0, -r * 0.82, r * 0.38, Math.PI, 0); c.fill();
  c.fillStyle = `rgb(${l(160)},${l(40)},${l(30)})`; c.beginPath(); c.moveTo(-r * 0.05, -r * 1.2); c.quadraticCurveTo(0, -r * 1.45, r * 0.12, -r * 1.2); c.closePath(); c.fill();
  // the shield: wood, a bronze rim and boss, a rune
  const sg = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r); sg.addColorStop(0, `rgb(${l(130)},${l(80)},${l(46)})`); sg.addColorStop(1, `rgb(${l(60)},${l(36)},${l(20)})`);
  c.fillStyle = sg; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.strokeStyle = `rgb(${l(210)},${l(160)},${l(80)})`; c.lineWidth = Math.max(2, r * 0.1); c.stroke();
  c.strokeStyle = `rgba(255,230,170,${0.35 * lit})`; c.lineWidth = Math.max(1, r * 0.03); c.beginPath(); c.arc(0, 0, r * 0.95, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
  const bb = c.createRadialGradient(-r * 0.06, -r * 0.06, 0, 0, 0, r * 0.2); bb.addColorStop(0, `rgb(${l(250)},${l(220)},${l(150)})`); bb.addColorStop(1, `rgb(${l(120)},${l(80)},${l(30)})`);
  c.fillStyle = bb; c.beginPath(); c.arc(0, 0, r * 0.18, 0, TAU); c.fill();
  c.strokeStyle = `rgb(${l(220)},${l(170)},${l(80)})`; c.lineWidth = Math.max(1.5, r * 0.06); c.beginPath(); c.moveTo(-r * 0.6, -r * 0.1); c.lineTo(-r * 0.3, -r * 0.45); c.moveTo(-r * 0.6, r * 0.1); c.lineTo(-r * 0.3, r * 0.45); c.moveTo(r * 0.6, -r * 0.1); c.lineTo(r * 0.3, -r * 0.45); c.moveTo(r * 0.6, r * 0.1); c.lineTo(r * 0.3, r * 0.45); c.stroke();
}

/** Clan Angrund's banner, after the reference the user gave (2026-12-10): a royal-blue field with a black edge, the top sagging
 *  in a curve, straight sides ending in a point; a red double-line chain border with knotted crossings down both sides and
 *  along the point; a great red hammer in the middle — a square face with an S-curl on the left, a flaring wedge on the
 *  right, a collar, a ringed haft with a twisted grip and a flared foot. Hangs from a gilt crossbar at the origin; w wide,
 *  h long; unfurl 0..1, wave = time for the stirring of the cloth, lit 0..1. */
export function angrundBanner(c: Ctx, w: number, h: number, unfurl: number, wave: number, lit: number) {
  const L = (k: number) => Math.round(Math.min(255, k * (0.45 + 0.55 * lit)));
  const gb = c.createLinearGradient(0, -h * 0.03, 0, h * 0.03); gb.addColorStop(0, `rgb(${L(255)},${L(225)},${L(140)})`); gb.addColorStop(1, `rgb(${L(140)},${L(95)},${L(30)})`);
  c.fillStyle = gb; c.fillRect(-w * 0.58, -h * 0.025, w * 1.16, h * 0.05);
  for (const d of [-1, 1]) { c.beginPath(); c.arc(d * w * 0.6, 0, h * 0.035, 0, TAU); c.fill(); }
  if (unfurl <= 0.01) return;
  const hh = h * unfurl;
  // a point on the cloth, by its place across (x from -0.5 to 0.5 of w) and down (y from 0 to 1 of the length), moved by the wind
  const P = (x: number, y: number) => [x * w + Math.sin(y * 4 - wave * 3 + x * 2) * w * 0.035 * y, h * 0.02 + y * hh];
  const outline = () => { c.beginPath(); const n = 12;
    for (let i = 0; i <= n; i++) { const x = -0.5 + i / n, y = 0.11 * (1 - (2 * x) ** 2); const [px, py] = P(x, y); i ? c.lineTo(px, py) : c.moveTo(px, py); }   // the top, sagging
    for (let i = 1; i <= 6; i++) { const [px, py] = P(0.5, 0.72 * i / 6); c.lineTo(px, py); }
    for (let i = 1; i <= 6; i++) { const [px, py] = P(0.5 - 0.5 * i / 6, 0.72 + 0.28 * i / 6); c.lineTo(px, py); }   // down to the point
    for (let i = 1; i <= 6; i++) { const [px, py] = P(-0.5 * i / 6, 1 - 0.28 * i / 6); c.lineTo(px, py); }
    for (let i = 5; i >= 0; i--) { const [px, py] = P(-0.5, 0.72 * i / 6); c.lineTo(px, py); } c.closePath(); };
  outline(); const fg = c.createLinearGradient(-w / 2, 0, w / 2, 0); fg.addColorStop(0, `rgb(${L(22)},${L(44)},${L(110)})`); fg.addColorStop(0.45, `rgb(${L(48)},${L(95)},${L(225)})`); fg.addColorStop(1, `rgb(${L(20)},${L(42)},${L(125)})`);
  c.fillStyle = fg; c.fill();
  c.save(); outline(); c.clip();
  const fold = c.createLinearGradient(-w / 2, 0, w / 2, hh); fold.addColorStop(0, "rgba(255,255,255,0)"); fold.addColorStop(0.35, "rgba(0,0,30,.28)"); fold.addColorStop(0.55, "rgba(255,255,255,.08)"); fold.addColorStop(0.8, "rgba(0,0,30,.22)"); fold.addColorStop(1, "rgba(0,0,30,0)");
  c.fillStyle = fold; c.fillRect(-w, 0, w * 2, h * 1.2);
  const red = `rgb(${L(216)},${L(92)},${L(52)})`, pale = `rgba(${L(250)},${L(185)},${L(160)},.9)`;
  // the chain border: two red lines in long links, knotted where the links meet
  if (unfurl > 0.3) {
    const k = Math.min(1, (unfurl - 0.3) / 0.4); c.globalAlpha = k; const m = 0.075, g = 0.022;
    const run = (pts: number[][]) => {   // a chain of long links along a polyline (banner units), crossing over at every joint
      const links: number[][][] = [];
      for (let q = 0; q < pts.length - 1; q++) { const [x0, y0] = pts[q], [x1, y1] = pts[q + 1], [ax, ay] = P(x0, y0), [bx, by] = P(x1, y1), n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (w * 0.4)));
        for (let i = 0; i < n; i++) links.push([P(lerp(x0, x1, i / n), lerp(y0, y1, i / n)), P(lerp(x0, x1, (i + 1) / n), lerp(y0, y1, (i + 1) / n))]); }
      const off = (a: number[], b: number[], d: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * d, dx / l * d]; };
      for (const [col, lw] of [[red, Math.max(1.4, w * 0.02)], [pale, Math.max(0.6, w * 0.007)]] as [string, number][]) {
        c.strokeStyle = col; c.lineWidth = lw; c.lineCap = "round"; c.beginPath();
        links.forEach(([a, b2], i) => {
          const e = 0.12, s0 = [lerp(a[0], b2[0], e), lerp(a[1], b2[1], e)], s1 = [lerp(a[0], b2[0], 1 - e), lerp(a[1], b2[1], 1 - e)], [ox, oy] = off(a, b2, g * w);
          for (const sd of [-1, 1]) { c.moveTo(s0[0] + ox * sd, s0[1] + oy * sd); c.lineTo(s1[0] + ox * sd, s1[1] + oy * sd); }
          if (i < links.length - 1) { const [na, nb] = links[i + 1], t0 = [lerp(na[0], nb[0], e), lerp(na[1], nb[1], e)], [px, py] = off(na, nb, g * w);   // the knot to the next link
            c.moveTo(s1[0] + ox, s1[1] + oy); c.lineTo(t0[0] - px, t0[1] - py); c.moveTo(s1[0] - ox, s1[1] - oy); c.lineTo(t0[0] + px, t0[1] + py); }
        });
        c.stroke(); }
    };
    run([[-0.5 + m, 0.03], [-0.5 + m, 0.72 - m * 0.4], [0, 1 - m * 1.2]]); run([[0.5 - m, 0.03], [0.5 - m, 0.72 - m * 0.4], [0, 1 - m * 1.2]]);
    c.globalAlpha = 1;
  }
  // the hammer
  if (unfurl > 0.45) {
    const k = Math.min(1, (unfurl - 0.45) / 0.4); c.globalAlpha = k;
    const R = (x0: number, y0: number, x1: number, y1: number) => { const [ax, ay] = P(x0, y0), [bx] = P(x1, y0), [, cy] = P(x0, y1); return [ax, ay, bx - ax, cy - ay]; };
    const box = (x0: number, y0: number, x1: number, y1: number) => { const [x, y, ww, hh2] = R(x0, y0, x1, y1); c.beginPath(); c.rect(x, y, ww, hh2); };
    const shape = (pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); };
    const paint = () => { c.fillStyle = red; c.fill(); c.strokeStyle = pale; c.lineWidth = Math.max(1, w * 0.012); c.stroke(); };
    shape([[-0.06, 0.23], [0.05, 0.23], [0.05, 0.37], [-0.06, 0.37]]); paint();   // the neck of the head
    shape([[0.05, 0.25], [0.21, 0.2], [0.23, 0.42], [0.05, 0.36]]); paint();       // the wedge, flaring to the right
    box(-0.235, 0.21, -0.095, 0.41); paint();                                       // the square face
    box(-0.26, 0.185, -0.215, 0.435); paint(); box(-0.115, 0.185, -0.07, 0.435); paint();   // its framing bars, standing proud of it
    box(0.045, 0.235, 0.075, 0.375); paint();                                       // the bar where the wedge joins
    c.strokeStyle = pale; c.lineWidth = Math.max(1, w * 0.013); c.lineCap = "round"; c.beginPath();   // the S-curl engraved in the face
    { const [sx, sy] = P(-0.165, 0.31), r = w * 0.032; c.arc(sx + r * 0.2, sy - r * 1.2, r, Math.PI * 1.05, Math.PI * 2.3); c.arc(sx - r * 0.2, sy + r * 1.2, r, Math.PI * 1.3, Math.PI * 0.05, true); } c.stroke();
    box(-0.08, 0.37, 0.07, 0.43); paint();                                          // the collar
    box(-0.04, 0.43, 0.035, 0.6); paint();                                          // the haft
    box(-0.06, 0.6, 0.055, 0.64); paint();                                          // a ring
    box(-0.045, 0.64, 0.04, 0.75); paint();                                         // the grip, twisted
    c.strokeStyle = pale; c.lineWidth = Math.max(0.8, w * 0.007); c.beginPath(); for (let q = 0; q < 5; q++) { const [ax, ay] = P(-0.045, 0.65 + q * 0.02), [bx, by] = P(0.04, 0.665 + q * 0.02); c.moveTo(ax, ay); c.lineTo(bx, by); } c.stroke();
    shape([[-0.04, 0.75], [0.035, 0.75], [0.09, 0.81], [-0.095, 0.81]]); paint();  // the flared foot
    box(-0.1, 0.81, 0.095, 0.83); paint();
    c.globalAlpha = 1;
  }
  c.restore();
  outline(); c.strokeStyle = "rgba(4,6,14,.95)"; c.lineWidth = Math.max(2, w * 0.03); c.stroke();   // the black edge
}

/** A colossal ancestor statue's pieces (front view): plinth, robe, chest, beard, crowned head, arms, a great hammer held
 *  upright. Each piece is drawn centred on its own origin so it can lie broken on the ground or fly back into place. */
export const STATUE_PIECES: { id: string; x: number; y: number; draw: (c: Ctx, u: number, stone: (k: number) => string) => void }[] = [
  { id: "plinth", x: 0, y: -0.06, draw: (c, u, s) => { c.fillStyle = s(0.8); c.fillRect(-0.55 * u, -0.06 * u, 1.1 * u, 0.12 * u); c.fillStyle = s(1.15); c.fillRect(-0.55 * u, -0.06 * u, 1.1 * u, 0.02 * u); } },
  { id: "robe", x: 0, y: -0.33, draw: (c, u, s) => { const g = c.createLinearGradient(-0.4 * u, 0, 0.4 * u, 0); g.addColorStop(0, s(1.1)); g.addColorStop(1, s(0.6)); c.fillStyle = g; polyPath(c, [[-0.3 * u, -0.21 * u], [0.3 * u, -0.21 * u], [0.4 * u, 0.21 * u], [-0.4 * u, 0.21 * u]]); c.fill();
      c.strokeStyle = s(0.45); c.lineWidth = Math.max(1, u * 0.01); for (const x of [-0.15, 0, 0.15]) { c.beginPath(); c.moveTo(x * u, -0.18 * u); c.lineTo(x * 1.3 * u, 0.2 * u); c.stroke(); } } },
  { id: "chest", x: 0, y: -0.7, draw: (c, u, s) => { const g = c.createLinearGradient(-0.4 * u, 0, 0.4 * u, 0); g.addColorStop(0, s(1.15)); g.addColorStop(1, s(0.6)); c.fillStyle = g; polyPath(c, [[-0.38 * u, -0.17 * u], [0.38 * u, -0.17 * u], [0.3 * u, 0.17 * u], [-0.3 * u, 0.17 * u]]); c.fill();
      c.fillStyle = s(0.85); c.fillRect(-0.32 * u, 0.06 * u, 0.64 * u, 0.06 * u); } },   // a broad belt
  { id: "armL", x: -0.42, y: -0.66, draw: (c, u, s) => { c.fillStyle = s(0.9); c.beginPath(); c.ellipse(0, 0, 0.09 * u, 0.2 * u, 0.15, 0, TAU); c.fill(); } },
  { id: "armR", x: 0.42, y: -0.66, draw: (c, u, s) => { c.fillStyle = s(0.75); c.beginPath(); c.ellipse(0, 0, 0.09 * u, 0.2 * u, -0.15, 0, TAU); c.fill(); } },
  { id: "hammer", x: 0.55, y: -0.62, draw: (c, u, s) => { c.fillStyle = s(0.7); c.fillRect(-0.025 * u, -0.45 * u, 0.05 * u, 0.9 * u); const g = c.createLinearGradient(-0.15 * u, 0, 0.15 * u, 0); g.addColorStop(0, s(1.2)); g.addColorStop(1, s(0.6)); c.fillStyle = g; c.fillRect(-0.15 * u, -0.55 * u, 0.3 * u, 0.16 * u); } },
  { id: "beard", x: 0, y: -0.78, draw: (c, u, s) => { const g = c.createLinearGradient(0, -0.16 * u, 0, 0.2 * u); g.addColorStop(0, s(1.1)); g.addColorStop(1, s(0.75)); c.fillStyle = g; polyPath(c, [[-0.17 * u, -0.16 * u], [0.17 * u, -0.16 * u], [0.12 * u, 0.12 * u], [0, 0.22 * u], [-0.12 * u, 0.12 * u]]); c.fill();
      c.strokeStyle = s(0.5); c.lineWidth = Math.max(1, u * 0.008); for (const x of [-0.08, -0.03, 0.03, 0.08]) { c.beginPath(); c.moveTo(x * u, -0.12 * u); c.lineTo(x * 0.6 * u, 0.15 * u); c.stroke(); } } },
  { id: "head", x: 0, y: -1.02, draw: (c, u, s) => { const g = c.createRadialGradient(-0.05 * u, -0.05 * u, 0, 0, 0, 0.16 * u); g.addColorStop(0, s(1.25)); g.addColorStop(1, s(0.65)); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 0.14 * u, 0.13 * u, 0, 0, TAU); c.fill();
      c.fillStyle = s(1.0); polyPath(c, [[-0.16 * u, -0.07 * u], [-0.12 * u, -0.2 * u], [-0.05 * u, -0.12 * u], [0, -0.22 * u], [0.05 * u, -0.12 * u], [0.12 * u, -0.2 * u], [0.16 * u, -0.07 * u]]); c.fill();   // a crown
      c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(-0.08 * u, -0.01 * u, 0.05 * u, 0.02 * u); c.fillRect(0.03 * u, -0.01 * u, 0.05 * u, 0.02 * u); } },
];
