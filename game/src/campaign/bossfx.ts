// Boss entrance and defeat scenes, drawn on a canvas frame by frame (after the Holy Grail War sim's xfx scenes).
// Each boss is shown by its symbol (a rat tide, a greenskin wave, axe wounds, a bursting wine bottle, black sails...)
// in beats: warning → impact → stillness → release → aftermath. Particles fall with gravity, the game screen behind
// greys, darkens and shakes, the text is staged letter by letter, a "속보" line gives the outcome, and the sound is
// synthesized on the spot (no audio files). Click: skip to the last tableau; click again (or at the end): close.

import { glow, blockWall, stoneFloor, FLOOR_SEWER, rat, warpstone, greenskinRank, greenskinPath, warBanner, mountains, skull, bloodRun, FLOOR_ROT, plagueBell, fly, smoothPath, FLOOR_ARCANE, flameTongue, feather, longship, lightning, swell, dragonFlying, dragonHead, crag, stoneBlock, lantern, dwarfRune, angrundBanner, STATUE_PIECES, polyPath } from "./fxart";
type Ctx = CanvasRenderingContext2D;
export interface V { c: Ctx; W: number; H: number; D: number; t: number; dt: number; idle: number; G: HTMLElement | null; o: HTMLElement; S: any; q: (s: string) => HTMLElement | null }
export interface Scene { T: number; hold?: boolean; card: number; html: (d: any) => string; init?: (v: V, d: any) => void; frame: (v: V, d: any) => void; sound?: (s: Snd, d: any) => void }

// ---------------------------------------------------------------- timing helpers
const cl = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const io = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const oc = (t: number) => 1 - Math.pow(1 - t, 3);
const pulse = (t: number, at: number, w: number) => Math.exp(-Math.pow((t - at) / w, 2));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rng = (sd: number) => { let s = sd % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const TAU = Math.PI * 2;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const chars = (s: string) => [...s].map(ch => `<span class="ch">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("");

// ---------------------------------------------------------------- sound (WebAudio, synthesized)
const SOUND_KEY = "owc-fx-sound";
export const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* private mode */ } };
let AC: AudioContext | null = null, NOISE: AudioBuffer | null = null;
function audio(): AudioContext | null {
  if (!soundOn()) return null;
  try {
    AC ||= new (window.AudioContext || (window as any).webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
    if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return AC;
  } catch { return null; }
}
export class Snd {
  a: AudioContext | null; out: GainNode | null = null; t0 = 0;
  constructor() { this.a = audio(); if (this.a) { this.out = this.a.createGain(); this.out.gain.value = 0.4; this.out.connect(this.a.destination); this.t0 = this.a.currentTime + 0.03; } }
  stop(fade = 0.3) { if (!this.a || !this.out) return; const n = this.a.currentTime, o = this.out; o.gain.cancelScheduledValues(n); o.gain.setValueAtTime(o.gain.value, n); o.gain.linearRampToValueAtTime(0, n + fade); setTimeout(() => o.disconnect(), fade * 1000 + 200); this.a = null; }
  private env(g: GainNode, T: number, vol: number, atk: number, dur: number) { g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(vol, T + atk); g.gain.exponentialRampToValueAtTime(0.0005, T + Math.max(dur, atk + 0.02)); }
  tone(at: number, f0: number, f1: number, dur: number, type: OscillatorType = "sine", vol = 0.4, atk = 0.005) {
    if (!this.a) return; const a = this.a, T = this.t0 + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, T); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), T + dur);
    this.env(g, T, vol, atk, dur); o.connect(g).connect(this.out!); o.start(T); o.stop(T + dur + 0.05);
  }
  noise(at: number, dur: number, kind: BiquadFilterType, f0: number, f1: number, vol = 0.4, atk = 0.005, q = 1) {
    if (!this.a || !NOISE) return; const a = this.a, T = this.t0 + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = NOISE; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, T); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + dur);
    this.env(g, T, vol, atk, dur); s.connect(f).connect(g).connect(this.out!); s.start(T, Math.random() * 1.5); s.stop(T + dur + 0.05);
  }
  voice(at: number, dur: number, type: OscillatorType, freq: number, k0: number, k1: number, vol: number, atk: number) {
    if (!this.a) return; const a = this.a, T = this.t0 + at, o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = type; o.frequency.value = freq; f.type = "lowpass"; f.frequency.setValueAtTime(k0, T); f.frequency.linearRampToValueAtTime(k1, T + dur * 0.6);
    this.env(g, T, vol, atk, dur); o.connect(f).connect(g).connect(this.out!); o.start(T); o.stop(T + dur + 0.05);
  }
  thud(at: number, vol = 0.8) { this.tone(at, 95, 32, 0.6, "sine", vol, 0.004); this.noise(at, 0.25, "lowpass", 400, 80, vol * 0.5); }
  slash(at: number) { this.noise(at, 0.22, "bandpass", 5200, 450, 0.7, 0.01, 1.2); this.thud(at + 0.06, 0.85); }
  crack(at: number) { this.noise(at, 0.08, "highpass", 3200, 2000, 0.5); this.tone(at, 1500 + Math.random() * 900, 800, 0.06, "square", 0.05); }
  boom(at: number) { this.tone(at, 80, 22, 1.6, "sine", 1, 0.005); this.noise(at, 1.8, "lowpass", 1400, 90, 0.8, 0.01); }
  skitter(at: number, dur: number, n = 90, vol = 0.14) { for (let i = 0; i < n; i++) this.noise(at + Math.random() * dur, 0.02, "bandpass", 2500 + Math.random() * 4500, 2500, vol * (0.4 + Math.random())); }
  rumble(at: number, dur: number, vol = 0.45) { this.noise(at, dur, "lowpass", 150, 90, vol, dur * 0.3); }
  roar(at: number, dur: number, vol = 0.32) { this.voice(at, dur, "sawtooth", 64, 180, 1400, vol, dur * 0.35); this.voice(at, dur, "sawtooth", 97, 180, 1100, vol * 0.7, dur * 0.35); this.noise(at, dur, "bandpass", 450, 900, vol * 0.7, dur * 0.35, 0.8); }
  shimmer(at: number, dur: number) { [880, 1109, 1319, 1760].forEach((f, i) => this.tone(at + i * 0.07, f, f * 1.003, dur, "sine", 0.045, dur * 0.4)); }
  buzz(at: number, dur: number) { this.voice(at, dur, "sawtooth", 182, 600, 900, 0.1, 0.4); this.voice(at, dur, "sawtooth", 189, 600, 900, 0.08, 0.4); }
  horn(at: number, dur: number, f = 73) { this.voice(at, dur, "sawtooth", f, 260, 900, 0.24, 0.25); this.voice(at, dur, "sawtooth", f * 1.5, 260, 800, 0.13, 0.3); }
  wind(at: number, dur: number, vol = 0.3) { this.noise(at, dur, "bandpass", 320, 900, vol, dur * 0.4, 0.7); }
  chime(at: number, f = 1320) { this.tone(at, f, f, 1.4, "sine", 0.1, 0.003); this.tone(at, f * 2.01, f * 2.01, 0.7, "sine", 0.03, 0.003); }
  dawn(at: number) { [261.6, 329.6, 392, 523.3].forEach((f, i) => this.tone(at + i * 0.12, f, f, 3.8, "sine", 0.08, 1.2)); }
  clank(at: number) { this.tone(at, 620, 600, 0.25, "square", 0.06, 0.002); this.tone(at, 935, 900, 0.2, "square", 0.045, 0.002); this.noise(at, 0.1, "highpass", 4000, 4000, 0.22); }
  whoosh(at: number, dur = 0.6, vol = 0.45) { this.noise(at, dur, "lowpass", 260, 1700, vol, dur * 0.6); }
  fire(at: number, dur: number) { this.noise(at, dur, "bandpass", 900, 500, 0.25, 0.25, 0.6); for (let i = 0; i < dur * 22; i++) this.noise(at + Math.random() * dur, 0.02, "highpass", 3000, 3000, 0.12); }
  sting(at: number, f = 110) { [f, f * 1.189, f * 1.498].forEach(x => this.voice(at, 1.8, "sawtooth", x, 500, 1500, 0.07, 0.01)); this.thud(at, 0.6); }
  drone(at: number, dur: number, f = 55) { this.voice(at, dur, "sawtooth", f, 120, 300, 0.12, dur * 0.4); }
  whine(at: number, dur: number) { this.tone(at, 300, 1800, dur, "sine", 0.06, dur * 0.8); }
}

// ---------------------------------------------------------------- drawing helpers
function dim(v: V, a: number, rgb = "6,3,10") { if (a <= 0) return; v.c.fillStyle = `rgba(${rgb},${a})`; v.c.fillRect(-50, -50, v.W + 100, v.H + 100); }
function blob(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** A cheap blur: the layer is drawn at 1/k resolution on a side canvas and scaled up over the scene. Canvas `filter: blur`
 *  on a full-screen layer every frame made the boss scenes stutter (user report 2026-12-10). */
let SOFT: HTMLCanvasElement | null = null;
function soft(v: V, k: number, draw: (c: Ctx) => void, tint?: string) {
  const w = Math.max(1, Math.ceil(v.W / k)), h = Math.max(1, Math.ceil(v.H / k));
  const cv = (SOFT ||= document.createElement("canvas")); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const s = cv.getContext("2d")!, m = v.c.getTransform();
  s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, w, h); s.setTransform(m.a / k, m.b / k, m.c / k, m.d / k, m.e / k, m.f / k);
  draw(s);
  if (tint) { s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "source-in"; s.fillStyle = tint; s.fillRect(0, 0, w, h); s.globalCompositeOperation = "source-over"; }   // a silhouette: a soft shadow
  const c = v.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(cv, 0, 0, w * k, h * k); c.restore();
}
function poly(c: Ctx, p: number[][]) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
/** The game screen behind: grey, dark, shaking (a real reaction, not a picture of it). */
function react(v: V, gray: number, dark: number, shake: number, extra = "") {
  if (!v.G) return;
  v.G.style.filter = `grayscale(${gray.toFixed(2)}) brightness(${(1 - dark).toFixed(2)})${extra}`;
  v.G.style.transform = shake > 0.02 ? `translate(${(Math.sin(v.t * 97) * 7 * shake).toFixed(1)}px,${(Math.cos(v.t * 71) * 4 * shake).toFixed(1)}px)` : "";
}
function shakeCanvas(v: V, amt: number) { v.c.setTransform(1, 0, 0, 1, Math.sin(v.t * 91) * amt * 9 * v.D, Math.cos(v.t * 67) * amt * 6 * v.D); }
/** A dark band behind the text card, like the Holy Grail sim's boss card. */
function cardBand(v: V, a: number) {
  const el = v.q(".bf-card"); if (!el || a <= 0) return; const r = el.getBoundingClientRect(), D = v.D, y = (r.top + r.height / 2) * D, h = (r.height / 2 + 34) * D;
  const g = v.c.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, "rgba(4,2,7,0)"); g.addColorStop(0.28, `rgba(4,2,7,${0.82 * a})`); g.addColorStop(0.72, `rgba(4,2,7,${0.82 * a})`); g.addColorStop(1, "rgba(4,2,7,0)");
  v.c.fillStyle = g; v.c.fillRect(0, y - h, v.W, h * 2);
}
interface P { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; col: string; g: number; rot?: number; vr?: number; kind?: number; drag?: number; land?: number }
function stepP(v: V, ps: P[], draw: (c: Ctx, p: P, k: number) => void) {
  const dt = v.dt;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.life -= dt; if (p.life <= 0) { ps.splice(i, 1); continue; }
    p.vy += p.g * v.D * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot = (p.rot ?? 0) + p.vr * dt;
    draw(v.c, p, p.life / p.max);
  }
}

// ---------------------------------------------------------------- staged text
function revealChars(el: HTMLElement | null, t: number, a: number, step = 0.06, dur = 0.38, out = 1) {
  if (!el) return; el.querySelectorAll<HTMLElement>(".ch").forEach((s, i) => {
    const k = oc(seg(t, a + i * step, a + i * step + dur)); s.style.opacity = String(k * out);
    s.style.filter = `blur(${((1 - k) * 7).toFixed(1)}px)`; s.style.transform = `translateY(${((1 - k) * 10).toFixed(1)}px) scale(${(1 + (1 - k) * 0.5).toFixed(2)})`;
  });
}
function fade(el: HTMLElement | null, t: number, a: number, dur = 0.45, out = 1, dy = 8) {
  if (!el) return; const k = oc(seg(t, a, a + dur)); el.style.opacity = String(k * out); el.style.transform = `translateY(${((1 - k) * dy).toFixed(1)}px)`;
}
function wipe(el: HTMLElement | null, t: number, a: number, dur = 0.5, out = 1) {
  if (!el) return; const k = oc(seg(t, a, a + dur)); el.style.clipPath = `inset(0 ${(100 - k * 100).toFixed(1)}% 0 0)`; el.style.opacity = String(out);
}
/** Entrance card: epithet wipes in, the name letter by letter, the rule, the boss's line, the company one by one. */
function entranceText(v: V, a: number, T: number) {
  const t = v.t, out = 1 - io(seg(t, T - 0.45, T));
  wipe(v.q(".bf-ep"), t, a, 0.5, out); revealChars(v.q(".bf-nm"), t, a + 0.15, 0.06, 0.38, out);
  const rule = v.q(".bf-rule"); if (rule) { rule.style.transform = `scaleX(${oc(seg(t, a + 0.35, a + 0.9)).toFixed(3)})`; rule.style.opacity = String(out); }
  fade(v.q(".bf-q"), t, a + 0.6, 0.5, out);
  const cp = v.q(".bf-cp"); if (cp) { fade(cp.querySelector("small"), t, a + 0.95, 0.3, out, 4); cp.querySelectorAll<HTMLElement>("span").forEach((s, i) => fade(s, t, a + 1.0 + i * 0.12, 0.3, out, 14)); }
  fade(v.q(".bf-lb"), t, a + 1.1, 0.4, out);
}
function victoryText(v: V, a: number) {
  const t = v.t;
  fade(v.q(".bf-ep"), t, a - 0.2, 0.4); revealChars(v.q(".bf-nm"), t, a, 0.07, 0.42);
  const rule = v.q(".bf-rule"); if (rule) rule.style.transform = `scaleX(${oc(seg(t, a + 0.4, a + 1.0)).toFixed(3)})`;
  fade(v.q(".bf-q"), t, a + 0.7, 0.6);
  const tk = v.q(".bf-tick"); if (tk) { const k = oc(seg(t, a + 1.25, a + 1.7)); tk.style.opacity = String(k); tk.style.transform = `translateY(${((1 - k) * 20).toFixed(1)}px)`; }
}

const entranceHtml = (d: any) => `<div class="bf-card"><div class="bf-ep">${esc(d.epithet)}</div><div class="bf-nm">${chars(d.name)}</div><div class="bf-rule"></div>
  ${d.shout ? `<div class="bf-q">“${esc(d.shout)}”</div>` : ""}
  <div class="bf-cp"><small>함께 맞서는 이</small>${(d.party as string[]).map(n => `<span>${esc(n)}</span>`).join("")}</div><div class="bf-lb">${esc(d.label)}</div></div>`;
const victoryHtml = (d: any) => `<div class="bf-card v"><div class="bf-ep">격파</div><div class="bf-nm">${chars(d.headline)}</div><div class="bf-rule"></div><div class="bf-q">${esc(d.caption)}</div></div>
  <div class="bf-tick"><b>속보</b><span>${esc([d.where, ...(d.chips as string[])].filter(Boolean).join(" · "))}</span></div>`;

// ================================================================ ENTRANCES

/** Queek: a sewer under a hold — a stone wall with two tunnel mouths shut by iron grates. Green eyes blink in the dark
 *  behind them; the grates burst and a tide of rats pours out across the flagstones toward you, dripping water rippling the
 *  puddles. When it thins, two red eyes stay in the left tunnel, and a warpstone shard someone dropped glows on the floor. */
const rats: Scene = {
  T: 5.6, card: 3.0, html: entranceHtml,
  init(v) {
    const r = rng(7), { W, H } = v, B = Math.min(W / 1200, H / 750), FY = H * 0.5, aw = Math.min(W * 0.4, Math.max(W * 0.22, 250 * B));
    const arches = [W * 0.29, W * 0.71].map(x => ({ x, w: aw, h: Math.min(aw * 0.95, FY * 0.75) }));
    Object.assign(v.S, { r, B, FY, arches, debris: [] as P[], ripples: [] as number[][] });
    v.S.eyes = [...Array(30)].map((_, i) => ({ a: i % 2, x: (r() - 0.5) * 0.75, y: 0.25 + r() * 0.6, at: 0.15 + r() * 0.6, s: (2 + r() * 2) * B, blink: r() * 9 }));
    const FUR = [[92, 80, 70], [70, 64, 58], [110, 96, 82], [58, 52, 50], [84, 74, 72]];
    v.S.rats = [...Array(680)].map(() => { const a = r() < 0.5 ? 0 : 1; return { a, x0: (r() - 0.5) * 0.8, x1: -0.25 + r() * 1.5, ts: 0.95 + Math.pow(r(), 0.9) * 1.4, sp: 0.8 + r() * 0.5, s: 7 + r() * 5, fur: FUR[Math.floor(r() * FUR.length)], ph: r() * 9 }; });
    v.S.near = [...Array(9)].map(() => ({ x0: r() < 0.5 ? -0.2 : 1.2, y: 0.78 + r() * 0.3, at: 1.4 + r() * 1.2, s: (60 + r() * 50) * B, v: (1.5 + r()) * W, ph: r() * 9 }));
    v.S.puddles = [[0.18, 0.66, 120], [0.55, 0.84, 170], [0.84, 0.62, 100], [0.38, 0.58, 80]].map(([x, y, rr]) => ({ x: W * x, y: FY + (H - FY) * (y - 0.5) * 2, r: rr * B }));
    v.S.drips = [...Array(14)].map((_, i) => ({ p: i % 4, at: 0.1 + r() * 5 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, FY } = S, peak = pulse(t, 2.0, 0.75), burst = pulse(t, 0.98, 0.06);
    react(v, 0.85 * seg(t, 0, 0.4), 0.45 * seg(t, 0, 0.4), Math.max(0.35 * peak, 0.6 * burst));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, Math.max(0.25 * peak, 0.5 * burst));
    dim(v, 0.7 * seg(t, 0, 0.4), "4,6,3");
    const fa = seg(t, 0, 0.5);
    blockWall(c, W, FY, B, fa, [70, 76, 62]);
    // the tunnel mouths: arched, dark, green light deep inside; eyes in the dark until the grates give
    for (const [ai, ar] of S.arches.entries()) {
      const { x, w, h } = ar, top = FY - h, rr = w / 2;
      c.save(); c.beginPath(); c.moveTo(x - rr, FY); c.lineTo(x - rr, top + rr); c.arc(x, top + rr, rr, Math.PI, 0); c.lineTo(x + rr, FY); c.closePath();
      c.fillStyle = `rgba(2,4,2,${fa})`; c.fill(); c.clip();
      glow(c, x, FY - h * 0.25, w * 0.7, "70,200,50", (0.25 + 0.12 * Math.sin(idle * 3 + ai)) * fa);
      for (const e of S.eyes) { if (e.a !== ai) continue;
        const k = seg(t, e.at, e.at + 0.25) * (1 - seg(t, 1.0, 1.4)) * (Math.sin(idle * 2.3 + e.blink) > -0.9 ? 1 : 0); if (k <= 0) continue;
        const ex = x + e.x * w, ey = top + h * e.y; glow(c, ex, ey, e.s * 6, "120,255,80", 0.25 * k);
        c.fillStyle = `rgba(175,255,125,${k})`; c.beginPath(); c.arc(ex, ey, e.s, 0, TAU); c.arc(ex + e.s * 3.2, ey + e.s * 0.3, e.s, 0, TAU); c.fill(); }
      c.restore();
      // the arch stones round the mouth
      c.strokeStyle = `rgba(150,160,130,${0.45 * fa})`; c.lineWidth = 9 * B; c.beginPath(); c.moveTo(x - rr - 5 * B, FY); c.lineTo(x - rr - 5 * B, top + rr); c.arc(x, top + rr, rr + 5 * B, Math.PI, 0); c.lineTo(x + rr + 5 * B, FY); c.stroke();
      c.strokeStyle = `rgba(0,0,0,${0.6 * fa})`; c.lineWidth = 2 * B; for (let q = 0; q <= 8; q++) { const an = Math.PI + (q / 8) * Math.PI; c.beginPath(); c.moveTo(x + Math.cos(an) * (rr - 1 * B), top + rr + Math.sin(an) * (rr - 1 * B)); c.lineTo(x + Math.cos(an) * (rr + 10 * B), top + rr + Math.sin(an) * (rr + 10 * B)); c.stroke(); }
      // the grate: iron bars until it bursts, then they fly at you and fall clattering onto the floor
      if (t < 0.98) {
        c.strokeStyle = `rgba(60,62,58,${fa})`; c.lineWidth = 7 * B; const sh = Math.sin(idle * 40) * 2 * B * seg(t, 0.55, 0.95);
        for (let q = 1; q < 8; q++) { const bx = x - rr + (q / 8) * w + sh; const yt = top + rr - Math.sqrt(Math.max(0, rr * rr - (bx - x) ** 2)); c.beginPath(); c.moveTo(bx, yt + 2 * B); c.lineTo(bx, FY); c.stroke(); }
        for (const hy of [0.35, 0.7]) { c.beginPath(); c.moveTo(x - rr, top + h * hy); c.lineTo(x + rr, top + h * hy); c.stroke(); }
        c.strokeStyle = `rgba(160,150,130,${0.3 * fa})`; c.lineWidth = 2 * B; for (let q = 1; q < 8; q++) { const bx = x - rr + (q / 8) * w + sh - 2 * B; c.beginPath(); c.moveTo(bx, top + h * 0.2); c.lineTo(bx, FY); c.stroke(); }
      } else if (!S[`burst${ai}`]) { S[`burst${ai}`] = true;
        for (let q = 0; q < 9; q++) S.debris.push({ x: x + (r2(S) - 0.5) * w, y: FY - h * (0.2 + r2(S) * 0.6), vx: (r2(S) - 0.5) * 700 * B, vy: -(200 + r2(S) * 400) * B, r: (40 + r2(S) * 60) * B, life: 9, max: 9, col: "60,62,58", g: 1400, rot: r2(S) * TAU, vr: (r2(S) - 0.5) * 14, land: FY + (H - FY) * (0.15 + r2(S) * 0.7) });
      }
    }
    const sc = stoneFloor(c, W, H, FY, B, fa, FLOOR_SEWER);
    // puddles, with the drips from the vault rippling them
    for (const pd of S.puddles) {
      const g = c.createRadialGradient(pd.x, pd.y, 0, pd.x, pd.y, pd.r); g.addColorStop(0, `rgba(30,50,30,${0.7 * fa})`); g.addColorStop(1, `rgba(10,18,10,${0.5 * fa})`);
      c.fillStyle = g; c.beginPath(); c.ellipse(pd.x, pd.y, pd.r, pd.r * 0.26 * sc(pd.y), 0, 0, TAU); c.fill();
      c.fillStyle = `rgba(140,230,110,${0.12 * fa})`; c.beginPath(); c.ellipse(pd.x - pd.r * 0.2, pd.y - pd.r * 0.05, pd.r * 0.5, pd.r * 0.05, 0, 0, TAU); c.fill();
    }
    for (const d of S.drips) { const pd = S.puddles[d.p], k = (idle - d.at) % 2.6; if (idle < d.at) continue;
      if (k < 0.45) { const y = lerp(0, pd.y, (k / 0.45) ** 2); c.fillStyle = "rgba(180,220,170,.6)"; c.fillRect(pd.x - 1 * B, y, 2 * B, 7 * B); }
      else if (k < 1.6) { const e = (k - 0.45) / 1.15; c.strokeStyle = `rgba(170,230,150,${0.5 * (1 - e)})`; c.lineWidth = 1.5 * B; for (const m of [1, 0.6]) { c.beginPath(); c.ellipse(pd.x, pd.y, pd.r * e * m, pd.r * e * m * 0.26 * sc(pd.y), 0, 0, TAU); c.stroke(); } } }
    // the tide: every rat runs from its tunnel mouth across the floor toward you, growing as it comes
    const live = S.rats.map((rt: any) => ({ rt, u: (t - rt.ts) * rt.sp })).filter((o: any) => o.u > 0 && o.u < 1.25).sort((a: any, b: any) => a.u - b.u);
    for (const { rt, u } of live) {
      const ar = S.arches[rt.a], x0 = ar.x + rt.x0 * ar.w, x1 = rt.x1 * W, e = Math.pow(u, 1.2);
      const y = FY + (H - FY) * Math.pow(u, 1.5) * 1.05, x = lerp(x0, x1, e), s = rt.s * B * lerp(0.4, 5, Math.pow(u, 1.6));
      if (x < -s * 4 || x > W + s * 4) continue;
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x, y + s * 0.62, s * 1.3, s * 0.2, 0, 0, TAU); c.fill();   // its shadow
      c.save(); c.translate(x, y + Math.sin(idle * 22 + rt.ph) * s * 0.06); c.scale(x1 >= x0 ? 1 : -1, 1); rat(c, s, idle * 22 * rt.sp + rt.ph, rt.fur); c.restore();
    }
    // the broken grate bars
    stepP(v, S.debris, (c2, p) => { if (!p.kind && p.vy > 0 && p.y >= p.land!) { p.kind = 1; p.y = p.land!; p.vy = 0; p.g = 0; p.vx *= 0.2; p.drag = 6; p.vr = 0; }
      c2.save(); c2.translate(p.x, p.y); if (p.kind) c2.scale(1, 0.35); c2.rotate(p.rot!); c2.strokeStyle = "#3c3e3a"; c2.lineWidth = 7 * B; c2.lineCap = "round";
      c2.beginPath(); c2.moveTo(-p.r / 2, 0); c2.lineTo(p.r / 2, 0); c2.stroke(); c2.strokeStyle = "rgba(170,160,140,.35)"; c2.lineWidth = 2 * B; c2.beginPath(); c2.moveTo(-p.r / 2, -2 * B); c2.lineTo(p.r / 2, -2 * B); c2.stroke(); c2.restore(); });
    // a few right in front of the eye, huge and blurred
    const nearNow = S.near.filter((n: any) => { const x = n.x0 < 0.5 ? -n.s * 3 + n.v * Math.max(0, t - n.at) : W + n.s * 3 - n.v * Math.max(0, t - n.at); n.cx = x; return t >= n.at && x >= -n.s * 4 && x <= W + n.s * 4; });
    if (nearNow.length) soft(v, Math.max(2, Math.round(4 * D)), c2 => { for (const n of nearNow) { c2.save(); c2.translate(n.cx, n.y * H); c2.scale(n.x0 < 0.5 ? 1 : -1, 1); rat(c2, n.s, idle * 20 + n.ph, [30, 27, 26], "#4e8f3a"); c2.restore(); } });
    // when the tide thins: Queek's red eyes in the left tunnel, and the shard on the floor
    const q = seg(t, 2.7, 3.1) * (1 - seg(t, 5.15, 5.6)), ar = S.arches[0];
    if (q > 0) { const ex = ar.x, ey = FY - ar.h * 0.55; glow(c, ex, ey, 60 * B, "255,60,40", 0.35 * q);
      c.fillStyle = `rgba(255,90,60,${q})`; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(ex + d * 16 * B, ey, 7 * B, 3.5 * B, d * 0.25, 0, TAU); c.fill(); } }
    if (t > 2.6) warpstone(c, W * 0.5, FY + (H - FY) * 0.62, 26 * B, 0.5 + 0.5 * Math.sin(idle * 4));
    c.setTransform(1, 0, 0, 1, 0, 0);
    cardBand(v, seg(t, 2.85, 3.3) * (1 - seg(t, 5.15, 5.6)));
    entranceText(v, 3.0, 5.6);
  },
  sound(s) { [0.2, 0.55, 0.8].forEach(x => s.tone(x, 2600, 3300, 0.08, "square", 0.02)); s.skitter(0.05, 0.9, 30, 0.06); s.clank(0.98); s.thud(0.98, 0.5); s.rumble(0.95, 3.0, 0.4); s.skitter(1.0, 2.6, 300, 0.11); [1.3, 1.9, 2.4].forEach(x => s.tone(x, 2400, 3400, 0.09, "square", 0.025)); s.sting(3.0, 98); },
};
const r2 = (S: any) => S.r();

/** The horde in perspective: greenskins from the horizon toward the eye (z falls), charging, packed shoulder to shoulder.
 *  Backlit by the sky behind them: dark bodies with a thin burning edge, red eyes; far ranks fade into the dust. Drawn in
 *  depth bands, each band one silhouette fill (thousands at once). */
/** Small far greenskins are stamped from sprites drawn once (figure, lit edge and red eyes) instead of filling thousands
 *  of paths every frame (user report 2026-12-10: the horde stuttered). Key: depth band colour, goblin or orc, weapon,
 *  one of SPRITE_FRAMES stride poses; size SPRITE_S device px. */
const SPRITE_FRAMES = 4, SPRITES = new Map<string, { cv: HTMLCanvasElement; ox: number; oy: number; s: number }>();
function greenskinSprite(D: number, size: number, body: string, rim: string, kind: number, weapon: number, frame: number) {
  const key = `${D}|${size}|${body}|${rim}|${kind}|${weapon}|${frame}`, hit = SPRITES.get(key); if (hit) return hit;
  const s = size * D, top = weapon === 3 ? 8.9 : weapon === 1 ? 7.5 : 5.1, ox = Math.ceil(2.2 * s), oy = Math.ceil(top * s);
  const cv = document.createElement("canvas"); cv.width = Math.ceil(6.7 * s); cv.height = Math.ceil((top + 0.4) * s);
  const c = cv.getContext("2d")!, ph = ((frame + 0.5) / SPRITE_FRAMES) * TAU, o = Math.max(0.5, s * 0.03);
  c.fillStyle = rim; c.beginPath(); greenskinPath(c, ox - o * 0.6, oy - o, s, ph, kind, weapon); c.fill();
  c.fillStyle = body; c.beginPath(); greenskinPath(c, ox, oy, s, ph, kind, weapon); c.fill();
  const hx = ox + (kind ? 0 : 0.05) * s, hy = oy - (kind ? 3.35 : 3.5) * s, e = (kind ? 0.17 : 0.24) * s, rx = s * 0.11, ry = s * 0.05;
  c.fillStyle = "#ff3b1c"; c.beginPath(); c.ellipse(hx - e, hy, rx, ry, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(hx + e, hy, rx, ry, -0.3, 0, TAU); c.fill();
  const out = { cv, ox, oy, s }; if (SPRITES.size > 600) SPRITES.clear(); SPRITES.set(key, out); return out;
}
function horde(v: V, list: any[], hz: number, at: (h: any) => number, rim: string) {
  const { c, W, H, D } = v, near = (H - hz), bands = 8;
  const live = list.map(h => ({ h, z: at(h) })).filter(o => o.z > 0.35 && o.z < 40).sort((a, b) => b.z - a.z);
  let cur: any[] = [], band = -1;
  const flush = () => {
    if (!cur.length) return; const f = band / (bands - 1);   // 0 far · 1 near
    const bodyCol = `rgb(${Math.round(lerp(64, 9, f))},${Math.round(lerp(40, 11, f))},${Math.round(lerp(28, 7, f))})`;
    // the small far ones from sprites; the rest (fewer, larger) as real shapes with their faces
    // two sprite sizes: 12 px for the far ones, 20 px (drawn up to 28) for the middle ranks with axes and shields
    const tier = (g: any) => g.s <= 12 * D ? 12 : g.s <= 28 * D && (g.weapon === 0 || g.weapon === 2) ? 20 : 0;
    const small = cur.filter(g => tier(g)), big = cur.filter(g => !tier(g));
    for (const g of small) {
      const fr = Math.floor((((g.ph % TAU) + TAU) % TAU) / TAU * SPRITE_FRAMES) % SPRITE_FRAMES, sp = greenskinSprite(D, tier(g), bodyCol, rim, g.kind, g.weapon, fr), k = g.s / sp.s;
      c.drawImage(sp.cv, g.x - sp.ox * k, g.y - sp.oy * k, sp.cv.width * k, sp.cv.height * k);
    }
    if (!big.length) { cur = []; return; }
    const draw = (c: Ctx) => {
      const cur = big;
      greenskinRank(c, cur, bodyCol, rim, 2.2 * D);
      // red eyes; a roaring mouth and tusks up close — each kind in one path for the whole rank, the glows stamped
      const faces = cur.filter(g => g.s >= 3 * D).map(g => ({ g, hx: g.x + (g.kind ? 0 : 0.05) * g.s, hy: g.y - (g.kind ? 3.35 : 3.5) * g.s, e: (g.kind ? 0.17 : 0.24) * g.s }));
      for (const { g, hx, hy } of faces) if (g.s > 14 * D) glow(c, hx, hy, g.s * 0.7, "255,40,20", 0.16);
      c.fillStyle = "#ff3b1c"; c.beginPath();
      for (const { g, hx, hy, e } of faces) { const rx = Math.max(0.8, g.s * 0.11), ry = Math.max(0.5, g.s * 0.05);
        c.moveTo(hx - e + rx * Math.cos(0.3), hy + rx * Math.sin(0.3)); c.ellipse(hx - e, hy, rx, ry, 0.3, 0, TAU);
        c.moveTo(hx + e + rx * Math.cos(-0.3), hy + rx * Math.sin(-0.3)); c.ellipse(hx + e, hy, rx, ry, -0.3, 0, TAU); }
      c.fill();
      const loud = faces.filter(({ g }) => g.s > 9 * D && !g.kind);
      if (loud.length) {
        c.fillStyle = "#1a0503"; c.beginPath();
        for (const { g, hx, hy } of loud) { const ry = g.s * 0.14 + Math.abs(Math.sin(g.ph)) * g.s * 0.08; c.moveTo(hx + g.s * 0.34, hy + g.s * 0.42); c.ellipse(hx, hy + g.s * 0.42, g.s * 0.34, ry, 0, 0, TAU); }
        c.fill();
        c.fillStyle = "rgba(225,210,170,.9)"; c.beginPath();
        for (const { g, hx, hy } of loud) for (const d of [-1, 1]) { c.moveTo(hx + d * g.s * 0.36, hy + g.s * 0.52); c.lineTo(hx + d * g.s * 0.28, hy + g.s * 0.12); c.lineTo(hx + d * g.s * 0.18, hy + g.s * 0.5); c.closePath(); }
        c.fill();
      }
    };
    if (band === bands - 1) soft(v, Math.max(2, Math.round(1.6 * D)), draw);   // the nearest rank a little out of focus
    else draw(c);
    cur = [];
  };
  for (const { h, z } of live) {
    const s = (near * 0.16) / z, y = hz + near / z - Math.abs(Math.sin(v.t * 9 + h.ph)) * s * 0.25, x = W / 2 + h.x * W * 0.55 / z;
    if (x < -s * 5 || x > W + s * 5 || y - s * 5 > H) continue;
    const b = Math.min(bands - 1, Math.floor((1 - cl((z - 0.5) / 10)) * bands));
    if (b !== band) { flush(); band = b; }
    const wr = (h.ph * 13.7) % 1;
    cur.push({ x, y, s, ph: v.t * 11 + h.ph, kind: (h.ph * 7.31) % 1 < 0.4 ? 1 : 0, weapon: s > 16 * D ? (wr < 0.6 ? 0 : 2) : wr < 0.04 ? 3 : wr < 0.45 ? 0 : wr < 0.72 ? 1 : 2 });   // banners and spears only in the ranks behind
  }
  flush();
}

const PEAKS8 = [[0, 0.3], [0.06, 0.55], [0.1, 0.42], [0.16, 0.8], [0.22, 0.5], [0.28, 0.66], [0.34, 0.45], [0.42, 0.95], [0.5, 0.55], [0.57, 0.72], [0.64, 0.48], [0.72, 0.88], [0.8, 0.5], [0.86, 0.7], [0.93, 0.45], [1, 0.62]];

/** Skarsnik: a blood-red dusk under smoke over the Eight Peaks. War drums; with every beat another ragged banner rises black
 *  against the sky on the ridge. Then the greenskins pour over it and keep coming, rank behind rank without end, backlit
 *  dark bodies with burning edges and red eyes, dust boiling behind them, until the nearest fill the screen. They stop, the
 *  dark closes in, and far in the rear one green light that never comes closer — the prodder, crackling over a hood. */
const waagh: Scene = {
  T: 5.8, card: 3.5, html: entranceHtml,
  init(v) {
    const r = rng(11), { W, H } = v, B = Math.min(W / 1200, H / 750);
    // 600 figures (was 1800): the near ranks are drawn as shapes, and 1800 took ~0.17 s a frame (2026-12-13); the horde still fills the plain
    v.S.horde = [...Array(600)].map(() => ({ x: (r() * 2 - 1) * (0.05 + Math.pow(r(), 0.7) * 4.8), ts: 1.05 + Math.pow(r(), 0.7) * 1.2, v: 4.5 + r() * 3.5, ph: r() * 9 }));
    v.S.banners = [0.06, 0.17, 0.28, 0.4, 0.52, 0.63, 0.75, 0.86, 0.95].map((x, i) => ({ x: x + (r() - 0.5) * 0.03, at: [0.15, 0.5, 0.78, 0.98, 1.12, 1.24, 1.34, 1.4, 1.46][i], h: (120 + r() * 80) * B }));
    v.S.smoke = [...Array(14)].map(() => ({ x: r(), y: 0.05 + r() * 0.3, r: (160 + r() * 220) * B, ph: r() * 9 }));
    v.S.dust = [] as P[]; v.S.arcs = { at: -1, lines: [] as number[][][] }; v.S.r = r; v.S.B = B;
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, B = S.B, idle = t + v.idle, hz = H * 0.46, drums = [0.15, 0.5, 0.78, 0.98, 1.12, 1.24, 1.34];
    const beat = Math.max(...drums.map(d => pulse(t, d + 0.03, 0.07))), surge = seg(t, 1.2, 3.0), stop = io(seg(t, 3.0, 3.35));
    react(v, 0.85 * seg(t, 0, 0.4), 0.45 * seg(t, 0, 0.4), (0.4 * beat + 0.6 * surge) * (1 - stop));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, (0.3 * beat + 0.45 * surge) * (1 - stop));
    const fa = seg(t, 0, 0.4);
    // a sky like a wound: black smoke above, red fire low behind the peaks
    const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `rgba(8,4,4,${fa})`); sky.addColorStop(0.55, `rgba(70,14,8,${fa})`); sky.addColorStop(1, `rgba(${Math.round(190 + 50 * beat)},60,18,${fa})`);
    c.fillStyle = sky; c.fillRect(0, 0, W, hz);
    for (const sm of S.smoke) glow(c, sm.x * W + Math.sin(idle * 0.2 + sm.ph) * 30 * B, sm.y * H, sm.r, "6,3,3", 0.55 * fa);
    glow(c, W * 0.5, hz, 520 * B, "255,90,30", 0.35 * fa);
    mountains(c, W, hz - 6 * B, H * 0.3, PEAKS8, "rgb(30,10,9)", "rgba(255,120,80,.28)", fa);
    mountains(c, W, hz, H * 0.15, PEAKS8.map(([x, y]) => [x, 0.4 + 0.6 * ((x * 7.3 + y * 3.1) % 1)]), "rgb(14,6,5)", "rgba(255,110,70,.12)", fa);
    // the plain, dark, the light of the sky lying along it
    const gr = c.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, `rgba(60,26,12,${fa})`); gr.addColorStop(0.25, `rgba(22,12,7,${fa})`); gr.addColorStop(1, `rgba(6,4,3,${fa})`); c.fillStyle = gr; c.fillRect(0, hz, W, H - hz);
    // the banners on the ridge, one more black against the fire with every drumbeat
    for (const bn of S.banners) { const k = oc(seg(t, bn.at, bn.at + 0.22)); if (k <= 0) continue; warBanner(c, bn.x * W, hz + bn.h * (1 - k) * 0.95, bn.h, idle * 2 + bn.x * 9, "rgb(12,5,4)", `rgba(255,120,60,${0.8 * fa})`); }
    // the dust of their coming
    if (t > 1.0 && t < 3.0) for (let i = 0; i < 3; i++) S.dust.push({ x: S.r() * W, y: hz + S.r() * 30 * B, vx: (S.r() - 0.5) * 40 * D, vy: -(10 + S.r() * 30) * D, r: (60 + S.r() * 90) * B, life: 2.5, max: 2.5, col: "120,60,30", g: 0 });
    if (S.dust.length) soft(v, 4, sc => stepP(v, S.dust, (_c, p, k) => blob(sc, p.x, p.y, p.r * (1.4 - k * 0.4), p.col, 0.16 * k * (1 - stop))));   // soft dust needs no full resolution
    // the horde: over the ridge and on toward you, rank behind rank, without end
    horde(v, S.horde, hz, h => t < h.ts ? 99 : 10.6 - ((t - h.ts) * h.v) % 10.4, `rgba(255,110,50,${0.85 * fa})`);
    // they stop and the dark closes in; only the prodder's light remains, far behind them
    c.setTransform(1, 0, 0, 1, 0, 0); dim(v, 0.95 * stop, "3,3,2");
    const pa = seg(t, 3.25, 3.5) * (1 - seg(t, 5.3, 5.8));
    if (pa > 0) {
      const px = W * 0.5, py = H * 0.2, fl = 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 13), gs = 30 * B;
      glow(c, px, py, 160 * B, "110,255,90", 0.3 * pa * fl);
      c.save(); c.globalAlpha = pa; greenskinRank(c, [{ x: px - gs * 1.4, y: py + gs * 4.4, s: gs, ph: 0, kind: 1, weapon: 1 }], "rgb(6,10,5)", `rgba(140,255,110,${0.7 * fl})`); c.restore();   // the hooded silhouette holding it up
      glow(c, px, py, 16 * B, "220,255,200", pa);
      if (t - S.arcs.at > 0.09) { S.arcs.at = t; S.arcs.lines = [...Array(4)].map(() => { let x = px, y = py; const a = S.r() * TAU, pts = [[x, y]]; for (let i = 0; i < 7; i++) { x += Math.cos(a + (S.r() - 0.5) * 1.6) * 16 * B; y += Math.sin(a + (S.r() - 0.5) * 1.6) * 16 * B; pts.push([x, y]); } return pts; }); }
      c.save(); c.strokeStyle = `rgba(190,255,160,${0.85 * pa})`; c.lineWidth = 1.6 * D; c.shadowColor = "rgba(110,255,90,.9)"; c.shadowBlur = 8 * D;
      for (const l of S.arcs.lines) { c.beginPath(); l.forEach(([x, y]: number[], i: number) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } c.restore();
    }
    cardBand(v, seg(t, 3.35, 3.7) * (1 - seg(t, 5.35, 5.8)));
    entranceText(v, 3.5, 5.8);
  },
  sound(s) { [0.15, 0.5, 0.78, 0.98, 1.12, 1.24, 1.34].forEach(x => s.thud(x, 0.75)); s.roar(1.2, 2.0, 0.34); s.rumble(1.0, 2.2, 0.55); for (let i = 0; i < 40; i++) s.thud(1.3 + Math.random() * 1.7, 0.18); s.noise(3.25, 2.2, "highpass", 2500, 4000, 0.04, 0.05); s.sting(3.5, 92); },
};

/** The Bloodthirster's axe (after the Games Workshop miniature): double-headed — two steel crescents either side of a brass
 *  column with a spear spike on top, a skull and the rune of Khorne at the head, a long brass haft studded with spikes. */
const AXE_EDGE = [-0.47, -0.12];   // the outer edge of the left blade: the point that bites into the screen
function khorneAxe(c: Ctx, L: number, glow: number) {
  const brass = (y0: number, y1: number) => { const g = c.createLinearGradient(-L * 0.04, 0, L * 0.04, 0); g.addColorStop(0, "#5a3c14"); g.addColorStop(0.45, "#e0b45a"); g.addColorStop(1, "#6a4818"); return g; };
  // haft: brass, spiked studs, a dark grip and a spiked pommel
  c.fillStyle = brass(0, L); c.fillRect(-L * 0.028, -L * 0.3, L * 0.056, L * 1.28);
  c.fillStyle = "#c89a44"; for (let i = 0; i < 7; i++) { const y = L * (0.2 + i * 0.09), side = i % 2 ? 1 : -1; poly(c, [[side * L * 0.026, y - L * 0.012], [side * L * 0.07, y], [side * L * 0.026, y + L * 0.012]]); c.fill(); }
  c.fillStyle = "#2a1610"; c.fillRect(-L * 0.032, L * 0.82, L * 0.064, L * 0.14); c.fillStyle = "#7a5420"; for (let i = 0; i < 4; i++) c.fillRect(-L * 0.034, L * (0.83 + i * 0.035), L * 0.068, L * 0.008);
  c.fillStyle = brass(0, L); poly(c, [[-L * 0.04, L * 0.98], [L * 0.04, L * 0.98], [0, L * 1.08]]); c.fill();
  // the two crescent blades
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(side * L * 0.04, -L * 0.27);
    c.quadraticCurveTo(side * L * 0.2, -L * 0.3, side * L * 0.37, -L * 0.45);
    c.quadraticCurveTo(side * L * 0.55, -L * 0.14, side * L * 0.37, L * 0.2);
    c.quadraticCurveTo(side * L * 0.2, L * 0.07, side * L * 0.04, L * 0.05);
    c.lineTo(side * L * 0.04, -L * 0.27); c.closePath();
    const g = c.createLinearGradient(side * L * 0.04, 0, side * L * 0.5, 0); g.addColorStop(0, "#4c4a4e"); g.addColorStop(0.6, "#9a989c"); g.addColorStop(0.9, "#d8d6da"); g.addColorStop(1, "#f6f4f8");
    c.fillStyle = g; c.fill(); c.strokeStyle = "#1a1416"; c.lineWidth = L * 0.006; c.stroke();
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = L * 0.005; c.beginPath(); c.moveTo(side * L * 0.39, -L * 0.4); c.quadraticCurveTo(side * L * 0.52, -L * 0.14, side * L * 0.38, L * 0.15); c.stroke();
    c.strokeStyle = "#2a2426"; c.lineWidth = L * 0.006; c.beginPath(); c.moveTo(side * L * 0.44, -L * 0.25); c.lineTo(side * L * 0.36, -L * 0.22); c.lineTo(side * L * 0.33, -L * 0.25); c.moveTo(side * L * 0.46, L * 0.0); c.lineTo(side * L * 0.38, L * 0.03); c.stroke();
  }
  // the column between the blades: brass collar, spear spike on top, skull below, the rune of Khorne glowing
  c.fillStyle = brass(0, L); c.fillRect(-L * 0.06, -L * 0.3, L * 0.12, L * 0.36); c.strokeStyle = "#3a2408"; c.lineWidth = L * 0.005; c.strokeRect(-L * 0.06, -L * 0.3, L * 0.12, L * 0.36);
  poly(c, [[-L * 0.045, -L * 0.3], [0, -L * 0.5], [L * 0.045, -L * 0.3]]); c.fill(); c.stroke();
  c.fillStyle = "#e8dcc0"; c.beginPath(); c.arc(0, L * 0.12, L * 0.045, 0, TAU); c.fill(); c.fillRect(-L * 0.028, L * 0.14, L * 0.056, L * 0.035);
  c.fillStyle = "#2a1a10"; c.beginPath(); c.arc(-L * 0.017, L * 0.115, L * 0.012, 0, TAU); c.arc(L * 0.017, L * 0.115, L * 0.012, 0, TAU); c.fill();
  // the rune's glow as wider faint strokes under the bright one (a shadow blur here was slow on every afterimage)
  c.save(); c.lineCap = "round"; c.beginPath(); c.moveTo(-L * 0.035, -L * 0.2); c.lineTo(L * 0.035, -L * 0.06); c.moveTo(L * 0.035, -L * 0.2); c.lineTo(-L * 0.035, -L * 0.06); c.moveTo(-L * 0.035, -L * 0.06); c.lineTo(L * 0.035, -L * 0.06);
  const halo = L * 0.03 * (0.4 + glow);
  for (const [w, a] of [[2.2, 0.12], [1.4, 0.22], [0.8, 0.35]]) { c.strokeStyle = `rgba(255,30,20,${a})`; c.lineWidth = L * 0.013 + halo * w; c.stroke(); }
  c.strokeStyle = `rgba(255,${Math.round(60 + 60 * glow)},40,${0.6 + 0.4 * glow})`; c.lineWidth = L * 0.013; c.stroke(); c.restore();
}
/** Where to put the axe's origin so that its biting edge sits exactly on the point of impact. */
function axeAt(px: number, py: number, L: number, rot: number, sc = 1) {
  const ex = AXE_EDGE[0] * L * sc, ey = AXE_EDGE[1] * L * sc, cr = Math.cos(rot), sr = Math.sin(rot);
  return [px - (ex * cr - ey * sr), py - (ex * sr + ey * cr)];
}
/** Bloodthirster: a heartbeat in the dark over a plain of skulls and broken weapons under a blood-red horizon — then a
 *  great axe comes spinning out of the distance and bites into the screen itself, which cracks like glass around the blade.
 *  Blood wells from the bite and runs down the pane, seeps into the cracks with every heartbeat; the broken glass rains down
 *  and lies glinting along the bottom edge, and embers rise. */
const axe: Scene = {
  T: 5.0, card: 2.3, html: entranceHtml,
  init(v) {
    const r = rng(23), { W, H, D } = v, px = W * 0.56, py = H * 0.4, R = Math.hypot(W, H), B = Math.min(W / 1200, H / 750);
    Object.assign(v.S, { P: [px, py], r, B, glass: [] as P[], embers: [] as P[], hit: false });
    v.S.rays = [...Array(16)].map((_, i) => { const a = (i / 16) * TAU + (r() - 0.5) * 0.3, pts = [[0, 0]]; let x = 0, y = 0, ang = a; const L = R * (0.35 + r() * 0.5);
      for (let d = 0; d < L;) { const st = (20 + r() * 50) * D; ang += (r() - 0.5) * 0.35; x += Math.cos(ang) * st; y += Math.sin(ang) * st; d += st; pts.push([x, y]); } return { pts, L }; });
    v.S.rings = [0.07, 0.15, 0.26, 0.4].map(f => f * Math.min(W, H));
    const hz = H * 0.58; v.S.hz = hz;
    v.S.skulls = [...Array(80)].map(() => { const u = Math.pow(r(), 1.3); return { x: r() * W, y: hz + (H - hz) * u, s: (2.5 + 15 * u) * B * (0.7 + r() * 0.6), rot: (r() - 0.5) * 0.8 }; }).sort((a, b) => a.y - b.y);
    v.S.spears = [...Array(26)].map(() => { const u = Math.pow(r(), 1.4); return { x: r() * W, y: hz + (H - hz) * u, h: (20 + 160 * u) * B, a: (r() - 0.5) * 0.9 }; }).sort((a, b) => a.y - b.y);
    // where the blood starts along the bite, how fast it runs and how far
    v.S.runs = [...Array(10)].map((_, i) => ({ dx: (i / 9 - 0.5) * 0.34, at: 0.1 + r() * 0.8, sp: (90 + r() * 120) * B, max: (180 + r() * 420) * B, w: (4 + r() * 7) * B, seed: r() * 9 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, B = S.B, idle = t + v.idle, [px, py] = S.P, hitT = 1.38, hit = pulse(t, hitT + 0.03, 0.12), hz = S.hz;
    const beat = Math.max(pulse(t, 0.36, 0.06), pulse(t, 0.74, 0.06)), after = t - hitT, heart = after > 0 ? Math.max(0, Math.sin(after * 5.5)) ** 6 : 0;
    react(v, 0.9 * seg(t, 0, 0.5), 0.5 * seg(t, 0, 0.5), 0.25 * beat + 1.2 * hit);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.15 * beat + 1.1 * hit);
    const fa = seg(t, 0, 0.5), pulseLight = Math.max(beat, heart * 0.7);
    // the world beyond the pane: a black sky, a horizon burning red with every heartbeat, a plain of skulls and broken spears
    const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `rgba(6,2,2,${fa})`); sky.addColorStop(0.7, `rgba(40,4,4,${fa})`); sky.addColorStop(1, `rgba(${Math.round(120 + 110 * pulseLight)},16,10,${fa})`);
    c.fillStyle = sky; c.fillRect(0, 0, W, hz);
    glow(c, W * 0.5, hz, 600 * B, "255,40,20", (0.25 + 0.35 * pulseLight) * fa);
    const gr = c.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, `rgba(46,10,8,${fa})`); gr.addColorStop(0.3, `rgba(16,5,4,${fa})`); gr.addColorStop(1, `rgba(4,1,1,${fa})`); c.fillStyle = gr; c.fillRect(0, hz, W, H - hz);
    for (const sp of S.spears) { c.save(); c.translate(sp.x, sp.y); c.rotate(sp.a); c.strokeStyle = `rgba(20,8,6,${fa})`; c.lineWidth = Math.max(1, sp.h * 0.025); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -sp.h); c.stroke();
      c.strokeStyle = `rgba(255,90,50,${0.35 * fa})`; c.lineWidth = Math.max(0.6, sp.h * 0.008); c.beginPath(); c.moveTo(-sp.h * 0.012, 0); c.lineTo(-sp.h * 0.012, -sp.h); c.stroke(); c.restore(); }
    for (const sk of S.skulls) skull(c, sk.x, sk.y, sk.s, sk.rot, [Math.round(95 + 70 * pulseLight), 70, 60]);
    const mist = c.createLinearGradient(0, hz, 0, H); mist.addColorStop(0, `rgba(60,8,6,${0.4 * fa})`); mist.addColorStop(0.4, "rgba(20,3,3,0)"); c.fillStyle = mist; c.fillRect(0, hz, W, H - hz);
    dim(v, 0.35 * fa, "8,2,4"); if (beat > 0.02) dim(v, 0.25 * beat, "170,20,30");
    const L = Math.min(H * 0.55, W * 0.62);   // a phone held upright gets a smaller axe so it stays on the screen
    if (t < hitT) {
      // the throw: from a speck on the horizon to the size of the screen, spinning, with a smear of its own afterimages
      const k = seg(t, 0.92, hitT);
      if (k > 0) for (let g = 4; g >= 0; g--) { const kk = Math.max(0, k - g * 0.035), sc = 0.03 + 0.97 * Math.pow(kk, 2.2), rot = -0.65 + (1 - kk) * 7 * TAU;
        c.save(); c.globalAlpha = g ? 0.18 * (1 - g / 5) : 1; const [ox, oy] = axeAt(lerp(W * 0.5, px, kk), lerp(hz - 10 * B, py, kk), L, rot, sc); c.translate(ox, oy); c.rotate(rot); c.scale(sc, sc); khorneAxe(c, L, 0); c.restore(); }
    } else {
      if (!S.hit) { S.hit = true; for (let i = 0; i < 80; i++) { const a = S.r() * TAU, sp = (100 + S.r() * 600) * D;
        S.glass.push({ x: px + Math.cos(a) * 30 * D, y: py + Math.sin(a) * 30 * D, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150 * D, r: (3 + S.r() * 11) * D, life: 9, max: 9, col: "220,225,235", g: 1700, rot: S.r() * TAU, vr: (S.r() - 0.5) * 16, land: H - (2 + S.r() * 14) * B }); } }
      // the cracks race outward from the blade; near the bite the blood seeps into them, and all of them throb red with the heart
      const grow = oc(seg(t, hitT, hitT + 0.35)), seep = seg(t, hitT + 0.3, hitT + 2.6) * Math.min(W, H) * 0.32;
      c.save(); c.translate(px, py); c.lineJoin = "round";
      const cracks = (c: Ctx) => {
        for (const ray of S.rays) { const lim = ray.L * grow; let d = 0; c.beginPath(); c.moveTo(0, 0);
          for (let i = 1; i < ray.pts.length && d < lim; i++) { const [x0, y0] = ray.pts[i - 1], [x1, y1] = ray.pts[i]; d += Math.hypot(x1 - x0, y1 - y0); c.lineTo(x1, y1); } c.stroke(); }
        S.rings.forEach((rr: number, ri: number) => { if (grow < 0.2 + ri * 0.2) return; c.beginPath();
          S.rays.forEach((ray: any, i: number) => { const p = ray.pts[Math.min(ray.pts.length - 1, Math.round((rr / ray.L) * ray.pts.length) + 1)], j = (i * 7 + ri * 3) % 5 === 0;
            if (j) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); }); c.stroke(); });
      };
      // the red glow round the cracks: wide strokes on a low-resolution layer (an 18px shadow blur on every crack was slow)
      soft(v, Math.max(3, Math.round(6 * D)), c2 => { c2.lineJoin = "round"; c2.strokeStyle = `rgba(255,20,20,${0.4 * (0.25 + 0.55 * heart)})`; c2.lineWidth = 12 * D; cracks(c2); });
      for (const pass of [0, 1, 2]) {
        if (pass === 2) { c.save(); c.beginPath(); c.arc(0, 0, Math.max(1, seep), 0, TAU); c.clip(); }
        c.strokeStyle = pass === 2 ? "rgba(120,6,12,.95)" : pass ? "rgba(240,245,255,.85)" : `rgba(255,40,30,${0.25 + 0.55 * heart})`;
        if (pass === 1) { c.lineWidth = 4 * D; c.strokeStyle = "rgba(255,255,255,.18)"; cracks(c); c.strokeStyle = "rgba(240,245,255,.85)"; }   // the white edge's glint, without a shadow blur
        c.lineWidth = (pass === 2 ? 3 : pass ? 1.4 : 6) * D;
        cracks(c);
        if (pass === 2) c.restore();
      }
      c.shadowBlur = 0;
      c.restore();
      dim(v, 0.8 * pulse(t, hitT + 0.02, 0.05), "255,245,240");
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 2.15, 2.55) * (1 - seg(t, 4.55, 5.0))); c.restore();
      // the glass rains down and lies along the bottom edge, glinting
      stepP(v, S.glass, (c2, p, k) => { if (!p.kind && p.vy > 0 && p.y >= p.land!) { p.kind = 1; p.y = p.land!; p.vy = 0; p.g = 0; p.vx *= 0.25; p.drag = 7; p.vr = 0; }
        c2.save(); c2.translate(p.x, p.y); c2.rotate(p.rot!); const tw = p.kind ? 0.55 + 0.45 * Math.sin(idle * 6 + p.rot! * 9) : 1;
        c2.fillStyle = `rgba(${p.col},${0.45 * Math.min(1, k * 2)})`; c2.strokeStyle = `rgba(255,255,255,${0.8 * tw * Math.min(1, k * 2)})`; c2.lineWidth = 1 * D;
        poly(c2, [[-p.r, -p.r * 0.4], [p.r, -p.r * 0.1], [-p.r * 0.1, p.r * 0.7]]); c2.fill(); c2.stroke(); c2.restore(); });
      // the axe stays where it bit, still shuddering
      const quiver = 0.07 * Math.exp(-after * 5) * Math.sin(after * 42), rot = -0.65 + quiver;
      // blood wells from the bite and runs down the pane (drawn under the blade)
      for (const rn of S.runs) { const run = Math.max(0, after - rn.at), len = rn.max * (1 - Math.exp(-run * rn.sp / rn.max)); if (len < 1) continue;
        const ex = px + Math.cos(rot + Math.PI / 2) * rn.dx * L * 0.9, ey = py + Math.sin(rot + Math.PI / 2) * rn.dx * L * 0.9; bloodRun(c, ex, ey, len, rn.w, rn.seed); }
      const [ox, oy] = axeAt(px, py, L, rot);
      // its shadow on the glass: the axe once as a soft dark silhouette (a 30px shadow blur on each of its parts was slow)
      soft(v, Math.max(6, Math.round(12 * D)), c2 => { c2.translate(ox + 18 * D, oy + 22 * D); c2.rotate(rot); khorneAxe(c2, L, heart); }, "rgba(0,0,0,.6)");
      c.save(); c.translate(ox, oy); c.rotate(rot); khorneAxe(c, L, heart); c.restore();
      c.save(); c.translate(px, py); c.rotate(rot + Math.PI / 2); c.fillStyle = "rgba(30,0,2,.95)"; c.beginPath(); c.ellipse(0, 0, L * 0.2, 6 * D, 0, 0, TAU); c.fill(); c.restore();   // the wound in the glass
      // embers rising from below with each heartbeat
      if (heart > 0.5 && S.embers.length < 120) for (let i = 0; i < 3; i++) S.embers.push({ x: S.r() * W, y: H + 10, vx: (S.r() - 0.5) * 40 * D, vy: -(80 + S.r() * 160) * D, r: (1 + S.r() * 2.5) * D, life: 2.5, max: 2.5, col: "255,120,50", g: 0 });
      c.globalCompositeOperation = "lighter"; stepP(v, S.embers, (c2, p, k) => { c2.fillStyle = `rgba(${p.col},${k})`; c2.beginPath(); c2.arc(p.x + Math.sin(p.life * 4) * 6 * D, p.y, p.r, 0, TAU); c2.fill(); }); c.globalCompositeOperation = "source-over";
    }
    entranceText(v, 2.3, 5.0);
  },
  sound(s) { s.thud(0.36, 0.55); s.thud(0.74, 0.6); s.whoosh(0.92, 0.46, 0.6); for (let i = 0; i < 5; i++) s.noise(0.95 + i * 0.085, 0.06, "bandpass", 700 + i * 180, 700 + i * 180, 0.25, 0.01, 2);
    s.thud(1.38, 1); s.boom(1.38); s.noise(1.38, 0.5, "highpass", 3500, 6000, 0.5); for (let i = 0; i < 14; i++) s.tone(1.4 + Math.random() * 0.5, 2500 + Math.random() * 3000, 2000, 0.08, "sine", 0.04);
    for (let i = 0; i < 10; i++) s.tone(1.9 + Math.random() * 1.2, 3000 + Math.random() * 2500, 2600, 0.05, "sine", 0.02);   // glass settling
    [2.0, 2.57, 3.14, 3.71].forEach(x => s.thud(x, 0.35)); s.sting(2.3, 82); },
};

/** N'Kari (user's call, 2026-12-09): a wine bottle full of dark red wine hangs in the pink mist over a stone floor, the
 *  wine rocking in it; cracks race across the glass, it drops and smashes on the floor — shards and the neck skidding
 *  away, wine splashing up and spreading over the stones in a dark pool, spattered all round, while the name comes up.
 *  Bound: the chains wrapped round the bottle snap, and that is what lets it fall. */
const TS = 2.35, FALL = 2.02;   // it smashes on the floor at TS, after falling from FALL
function bottlePath(c: Ctx) {   // a claret bottle: high shoulders, a long neck, a lip at the top (units; y=-36 is its middle)
  c.beginPath(); c.moveTo(-18, -244); c.lineTo(18, -244); c.lineTo(18, -233); c.lineTo(15.5, -228); c.lineTo(17, -106);
  c.bezierCurveTo(19, -86, 56, -84, 56, -44); c.lineTo(56, 160); c.quadraticCurveTo(56, 172, 44, 172); c.lineTo(-44, 172);
  c.quadraticCurveTo(-56, 172, -56, 160); c.lineTo(-56, -44); c.bezierCurveTo(-56, -84, -19, -86, -17, -106); c.lineTo(-15.5, -228); c.lineTo(-18, -233); c.closePath();
}
function capsule(c: Ctx) {   // the foil over the cork: dark wine-purple with a gold band
  const g = c.createLinearGradient(-19, 0, 19, 0); g.addColorStop(0, "#2a0618"); g.addColorStop(0.35, "#8c2a5c"); g.addColorStop(0.6, "#5a1238"); g.addColorStop(1, "#1e0412");
  c.fillStyle = g; c.beginPath(); c.moveTo(-19, -246); c.lineTo(19, -246); c.lineTo(18.5, -176); c.lineTo(-18.5, -176); c.closePath(); c.fill();
  c.fillStyle = "#d9a23c"; c.fillRect(-18.6, -190, 37.2, 5); c.fillStyle = "rgba(255,240,190,.7)"; c.fillRect(-12, -190, 4, 5);
  c.fillStyle = "#6a1a44"; c.beginPath(); c.ellipse(0, -246, 19, 4, 0, 0, TAU); c.fill();
}
function wineLabel(c: Ctx) {   // a parchment label round the body: a bunch of grapes, a vine leaf and a few lines of writing
  const top = (x: number) => 14 + 6 * (1 - (x / 56) ** 2), bot = (x: number) => 118 + 6 * (1 - (x / 56) ** 2);
  c.beginPath(); for (let x = -56; x <= 56; x += 4) c.lineTo(x, top(x)); for (let x = 56; x >= -56; x -= 4) c.lineTo(x, bot(x)); c.closePath();
  const g = c.createLinearGradient(-56, 0, 56, 0); g.addColorStop(0, "#c9b697"); g.addColorStop(0.3, "#f3e8d4"); g.addColorStop(1, "#85725a"); c.fillStyle = g; c.fill();
  c.strokeStyle = "rgba(140,30,80,.85)"; c.lineWidth = 1.3;
  for (const f of [(x: number) => top(x) + 6, (x: number) => bot(x) - 6]) { c.beginPath(); for (let x = -48; x <= 48; x += 4) c.lineTo(x, f(x)); c.stroke(); }
  c.strokeStyle = "#4a5a2a"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 38); c.quadraticCurveTo(2, 31, 7, 28); c.stroke();
  c.fillStyle = "#5e7a34"; c.beginPath(); c.ellipse(11, 31, 8, 4.5, -0.5, 0, TAU); c.fill();
  for (const [gx, gy] of [[-10, 42], [-3.3, 42], [3.3, 42], [10, 42], [-6.6, 49], [0, 49], [6.6, 49], [-3.3, 56], [3.3, 56], [0, 63]]) {
    c.fillStyle = "#6a0f3a"; c.beginPath(); c.arc(gx, gy, 3.8, 0, TAU); c.fill(); c.fillStyle = "rgba(255,190,225,.55)"; c.beginPath(); c.arc(gx - 1.2, gy - 1.2, 1.1, 0, TAU); c.fill(); }
  c.strokeStyle = "rgba(60,20,30,.75)"; c.lineWidth = 2.2;
  for (const [y, w] of [[80, 26], [89, 18], [100, 11]]) { c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); c.lineWidth = 1.5; }
}
function bottleNeckPath(c: Ctx) {   // the neck as it breaks off, jagged at the shoulder
  c.beginPath(); c.moveTo(-18, -244); c.lineTo(18, -244); c.lineTo(18, -233); c.lineTo(15.5, -228); c.lineTo(17, -106); c.lineTo(27, -95); c.lineTo(15, -89);
  c.lineTo(6, -99); c.lineTo(-4, -84); c.lineTo(-12, -97); c.lineTo(-25, -91); c.lineTo(-17, -106); c.lineTo(-15.5, -228); c.lineTo(-18, -233); c.closePath();
}
function bottleBasePath(c: Ctx) {   // the base as it breaks off, jagged on top
  c.beginPath(); c.moveTo(-56, 130); c.lineTo(-46, 112); c.lineTo(-39, 127); c.lineTo(-22, 122); c.lineTo(-9, 137); c.lineTo(3, 119); c.lineTo(12, 129); c.lineTo(29, 104); c.lineTo(37, 125); c.lineTo(56, 118);
  c.lineTo(56, 160); c.quadraticCurveTo(56, 172, 44, 172); c.lineTo(-44, 172); c.quadraticCurveTo(-56, 172, -56, 160); c.closePath();
}
function glassStreaks(c: Ctx, neckOnly = false) {
  const st = (x: number, w: number, y0: number, y1: number, a: number) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(255,245,252,${a})`); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(x, y0, w, y1 - y0); };
  st(-11, 5, -224, -110, 0.5); if (neckOnly) return;
  st(-46, 14, -40, 12, 0.42); st(-46, 14, 126, 162, 0.42); st(36, 6, -40, 160, 0.16);
}
const WINE = ["70,4,16", "112,8,28", "52,2,10", "138,14,36"];
const wine = (chained: boolean): Scene => ({
  T: 5.7, card: 2.95, html: entranceHtml,
  init(v) {
    const r = rng(chained ? 43 : 39), { W, H } = v, B = Math.min(W / 520, H / 900), cols = ["255,130,200", "200,90,225", "255,205,235", "235,110,180"];
    const FY = H * 0.62, PY = H * 0.8, RX = Math.min(W * 0.42, 360 * B);   // the floor's far edge, the pool's centre and reach
    Object.assign(v.S, { r, B, FY, PY, RX, RY: RX * 0.28, glass: [] as P[], drops: [] as P[], links: [] as P[], stains: [] as number[][] });
    v.S.blobs = [...Array(60)].map((_, i) => ({ side: i % 2 ? 1 : -1, y: r() * FY, r: (120 + r() * 260) * B, d: r() * 0.7, ph: r() * 9, col: cols[i % 4], a: 0.1 + r() * 0.16, front: r() < 0.25, reach: 0.22 + r() * 0.28 }));
    v.S.rays = [...Array(12)].map((_, i) => { let x = 0, y = 0, aa = (i / 12) * TAU + r() * 0.4; const L = 70 + r() * 160, pts = [[0, 0]];
      for (let q = 0; q < 8; q++) { aa += (r() - 0.5) * 0.7; x += Math.cos(aa) * L / 8; y += Math.sin(aa) * L / 8; pts.push([x, y]); } return { pts, k: 0.6 + r() * 0.4 }; });
    // the pool's edge: lobes, and a few runs that creep further along the joints between the stones
    v.S.pool = [...Array(30)].map((_, j) => ({ r: 0.7 + r() * 0.35, run: j % 7 === 3 ? 0.4 + r() * 0.5 : r() < 0.2 ? 0.15 + r() * 0.2 : 0 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, B = S.B, r = S.r, { FY, PY, RX, RY } = S;
    const strain = chained ? Math.max(pulse(t, 1.6, 0.07), pulse(t, 1.85, 0.07)) : 0, burst = pulse(t, TS + 0.03, 0.12);
    const tremble = t > 1.5 && t < TS ? seg(t, 1.5, FALL) : 0;
    react(v, 0.4 * seg(t, 0, 0.6), 0.35 * seg(t, 0, 0.6), Math.max(0.5 * strain, 0.9 * burst), ` blur(${(2 * seg(t, 0.3, 1.5)).toFixed(1)}px)`);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, Math.max(0.4 * strain, 1.1 * burst, 0.1 * tremble));
    dim(v, 0.72 * seg(t, 0, 0.6), "22,6,26");
    // the floor: dark flagstones running away into the mist
    const fa = seg(t, 0, 0.8), bx = W / 2;
    const fg = c.createLinearGradient(0, FY - 30 * B, 0, H); fg.addColorStop(0, "rgba(30,10,34,0)"); fg.addColorStop(0.12, `rgba(34,12,38,${0.88 * fa})`); fg.addColorStop(1, `rgba(62,30,66,${0.96 * fa})`);
    c.fillStyle = fg; c.fillRect(0, FY - 30 * B, W, H - FY + 30 * B);
    const vy0 = FY - (H - FY) * 0.6, sc = (y: number) => (y - vy0) / (H - vy0), rows = 8;
    const ys = [...Array(rows + 1)].map((_, i) => FY + (H - FY) * Math.pow(i / rows, 1.6));
    for (let i = 0; i < rows; i++) {   // flagstones, laid staggered, each a slightly different shade, dark joints between
      const y0 = ys[i], y1 = ys[i + 1], sw = 230 * B, off = (i % 2) * 0.5;
      for (let j = -9; j <= 9; j++) {
        const xa = bx + (j + off) * sw, xb2 = xa + sw, q = [[bx + (xa - bx) * sc(y0), y0], [bx + (xb2 - bx) * sc(y0), y0], [bx + (xb2 - bx) * sc(y1), y1], [bx + (xa - bx) * sc(y1), y1]];
        if (q[1][0] < 0 && q[2][0] < 0 || q[0][0] > W && q[3][0] > W) continue;
        const h = ((i * 7 + j * 13 + 40) % 9) / 9; c.fillStyle = `rgba(${h > 0.5 ? "255,215,250" : "10,2,14"},${(0.03 + 0.05 * Math.abs(h - 0.5)) * fa})`; poly(c, q); c.fill();
        c.strokeStyle = `rgba(8,2,10,${0.6 * fa})`; c.lineWidth = 2.2 * B * sc(y1); c.beginPath(); c.moveTo(q[0][0], q[0][1]); c.lineTo(q[3][0], q[3][1]); c.stroke();
      }
      c.strokeStyle = `rgba(8,2,10,${0.6 * fa})`; c.lineWidth = 2.2 * B * sc(y1); c.beginPath(); c.moveTo(0, y1); c.lineTo(W, y1); c.stroke();
      c.strokeStyle = `rgba(230,180,240,${0.07 * fa})`; c.lineWidth = 1.2 * B; c.beginPath(); c.moveTo(0, y1 + 2 * B * sc(y1)); c.lineTo(W, y1 + 2 * B * sc(y1)); c.stroke();
    }
    const lit = t < TS ? oc(seg(t, 0.2, 1.3)) : 1 - seg(t, TS, TS + 1.5);
    blob(c, bx, PY, 340 * B, "255,100,190", 0.22 * lit);   // the bottle's glow on the stones
    // wine spattered over the floor, then the pool spreading out from where it broke
    c.fillStyle = "rgba(64,3,14,.92)";
    for (const [sx, sy, sr] of S.stains) { c.beginPath(); c.ellipse(sx, sy, sr * 2.3, sr * 0.85, 0, 0, TAU); c.fill(); }
    if (t >= TS) {
      const g1 = oc(seg(t, TS, TS + 1.7)), g2 = io(seg(t, TS + 0.5, TS + 3.2)), n = S.pool.length, rx = RX * (0.12 + 0.88 * g1);
      const pt = (j: number) => { const q = S.pool[j % n], a2 = (j / n) * TAU, rr = rx * q.r * (1 + q.run * g2); return [bx + Math.cos(a2) * rr, PY + Math.sin(a2) * rr * 0.28]; };
      const pg = c.createRadialGradient(bx - rx * 0.2, PY - RY * 0.3, 0, bx, PY, rx * 1.1); pg.addColorStop(0, "#7a0c22"); pg.addColorStop(0.55, "#4c0513"); pg.addColorStop(1, "#2a020a");
      c.fillStyle = pg; c.beginPath(); let [x0, y0] = pt(0); c.moveTo((x0 + pt(1)[0]) / 2, (y0 + pt(1)[1]) / 2);
      for (let j = 1; j <= n; j++) { const [x1, y1] = pt(j), [x2, y2] = pt(j + 1); c.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2); }
      c.closePath(); c.fill(); c.strokeStyle = "rgba(20,0,4,.55)"; c.lineWidth = 2 * B; c.stroke();
      // the wet shine: the pink light lying on it
      c.save(); c.clip(); c.fillStyle = `rgba(255,150,200,${0.22 * g1})`; c.beginPath(); c.ellipse(bx - rx * 0.25, PY - rx * 0.06, rx * 0.45, rx * 0.05, -0.04, 0, TAU); c.fill();
      blob(c, bx + rx * 0.3, PY + rx * 0.03, rx * 0.25, "255,200,230", 0.12 * g1); c.restore();
      [x0, y0] = [0, 0];
    }
    drawMist(false);
    function drawMist(front: boolean) {
      c.globalCompositeOperation = "screen";
      for (const b of S.blobs) { if (b.front !== front) continue;
        const k = oc(seg(t, 0.05 + b.d, 2.1 + b.d)), x = b.side < 0 ? lerp(-b.r, W * b.reach, k) : lerp(W + b.r, W * (1 - b.reach), k);
        blob(c, x + Math.sin(idle * 0.7 + b.ph) * 30 * D, b.y + Math.cos(idle * 0.5 + b.ph) * 20 * D, b.r, b.col, b.a * k); }
      c.globalCompositeOperation = "source-over";
    }
    // the bottle hangs over the floor, then drops
    const app = oc(seg(t, 0.2, 1.3)), f = seg(t, FALL, TS), by0 = H * 0.4 - (1 - app) * 70 * B;
    const by = by0 + f * f * (PY - 208 * B - by0), rot = -0.16 + Math.sin(idle * 1.2) * 0.04 * (1 - f) + Math.sin(idle * 63) * 0.008 * tremble + f * f * 0.3;
    const toScreen = (lx: number, ly: number) => { const py = ly + 36; return [bx + (lx * Math.cos(rot) - py * Math.sin(rot)) * B, by + (lx * Math.sin(rot) + py * Math.cos(rot)) * B]; };
    if (chained && t >= FALL && !S.snapped) { S.snapped = true;   // the chains give, and down it goes
      for (let i = 0; i < 26; i++) { const [x, y] = toScreen((r() - 0.5) * 150, -24 + r() * 156), a = r() * TAU, sp = (300 + r() * 600) * B;
        S.links.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200 * B, r: 8 * B, life: 2.2, max: 2.2, col: "175,190,225", g: 1500, rot: r() * TAU, vr: (r() - 0.5) * 14 }); } }
    if (t < TS) {
      c.save(); c.globalAlpha = app; c.translate(bx, by); c.rotate(rot); c.scale(B, B); c.translate(0, 36);
      blob(c, 0, -20, 320, "255,80,160", 0.3 * (1 - f)); blob(c, 0, 50, 190, "200,20,60", 0.35 * tremble);
      bottlePath(c); c.fillStyle = "rgba(34,8,22,.62)"; c.fill();   // dark glass
      // the wine, its surface kept level as the bottle tilts, rocking
      c.save(); bottlePath(c); c.clip();
      const wob = Math.sin(idle * 2.1) * 4 + Math.sin(idle * 3.4) * 2, surf = (x: number) => -64 - Math.tan(rot) * x + Math.sin(x * 0.06 + idle * 3) * 2.2 + wob * x / 56;
      c.beginPath(); c.moveTo(-60, surf(-60)); for (let x = -56; x <= 60; x += 4) c.lineTo(x, surf(x)); c.lineTo(60, 180); c.lineTo(-60, 180); c.closePath();
      const wg = c.createLinearGradient(-56, 0, 56, 0); wg.addColorStop(0, "#2e030b"); wg.addColorStop(0.3, "#7e0d24"); wg.addColorStop(0.55, "#5a0817"); wg.addColorStop(1, "#1c0106"); c.fillStyle = wg; c.fill();
      blob(c, -18, 0, 70, "220,40,70", 0.28);
      c.strokeStyle = "rgba(255,120,150,.6)"; c.lineWidth = 1.6; c.beginPath(); for (let x = -56; x <= 56; x += 4) (x === -56 ? c.moveTo(x, surf(x)) : c.lineTo(x, surf(x))); c.stroke();
      c.restore();
      glassStreaks(c); wineLabel(c);
      bottlePath(c); c.strokeStyle = "rgba(255,222,240,.6)"; c.lineWidth = 1.6; c.stroke();
      capsule(c);
      // the cracks: they jump out in four steps, each with its own snap
      const grow = [1.5, 1.68, 1.86, 1.98].reduce((m, a2, i) => Math.max(m, (0.3 + i * 0.235) * oc(seg(t, a2, a2 + 0.08))), 0);
      if (grow > 0) { c.save(); bottlePath(c); c.clip(); c.translate(-8, 46); c.lineJoin = "round";
        for (const pass of [0, 1]) { c.strokeStyle = pass ? "rgba(255,250,255,.95)" : "rgba(255,140,200,.5)"; c.lineWidth = pass ? 1.3 : 4.5; c.shadowColor = "rgba(255,200,240,.9)"; c.shadowBlur = pass ? 3 : 10;
          for (const ray of S.rays) { const n = Math.max(1, Math.round(ray.pts.length * grow * ray.k)); c.beginPath(); ray.pts.slice(0, n + 1).forEach(([x, y]: number[], q: number) => (q ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } }
        c.restore(); }
      if (chained && !S.snapped) {   // the Chains of Malerion wrapped round it, drawn tight when it strains
        c.strokeStyle = "rgba(190,210,255,.95)"; c.lineWidth = 3.4; c.shadowColor = "rgba(150,180,255,.9)"; c.shadowBlur = 6 + 10 * strain;
        for (const [x0, y0, x1, y1] of [[-74, -24, 74, 132], [74, -24, -74, 132]]) { const n = 13;
          for (let q = 0; q <= n; q++) { const u = q / n, x = lerp(x0, x1, u) + Math.sin(idle * 30 + q) * strain * 2, y = lerp(y0, y1, u);
            c.beginPath(); c.ellipse(x, y, 9, 5, Math.atan2(y1 - y0, x1 - x0) + (q % 2 ? Math.PI / 2 : 0), 0, TAU); c.stroke(); } }
        c.shadowBlur = 0;
      }
      c.restore();
    } else if (!S.burst) {   // it smashes: glass and label scraps skid away, wine splashes up, the neck and the base break off
      S.burst = true; const land = () => PY + (r() - 0.5) * RY * 2.4;
      for (let i = 0; i < 80; i++) { let lx = 0, ly = 0;
        do { lx = (r() - 0.5) * 112; ly = -240 + r() * 410; } while (ly < -44 && Math.abs(lx) > 17 + Math.max(0, ly + 106) * 0.6);
        const [x, y] = toScreen(lx, ly), side = x < bx ? -1 : 1, sp = (120 + r() * 700) * B;
        S.glass.push({ x, y, vx: side * sp, vy: -(80 + r() * 520) * B, r: (5 + r() * 15) * B, life: 3, max: 3, col: i % 9 === 0 ? "235,222,200" : i % 3 ? "240,228,245" : "150,30,55", g: 1700, rot: r() * TAU, vr: (r() - 0.5) * 18, land: Math.max(FY + 8 * B, land()) }); }
      for (let i = 0; i < 230; i++) { const [x, y] = toScreen((r() - 0.5) * 100, 40 + r() * 130), a = -Math.PI / 2 + (r() - 0.5) * 2.7, sp = (i % 5 ? 160 + r() * 820 : 60 + r() * 200) * B;
        S.drops.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: (i % 5 ? 2 + r() * 7 : 7 + r() * 8) * B, life: 4, max: 4, col: WINE[i % 4], g: 1600, drag: 0.4, land: Math.max(FY + 6 * B, land()) }); }
      const [nx, ny] = toScreen(0, -170), [bx2, by2] = toScreen(0, 150);
      S.neck = { x: nx, y: ny, vx: -230 * B, vy: -420 * B, rot, vr: -6, land: PY - RY * 0.35, flat: Math.PI / 2 };
      S.base = { x: bx2, y: by2, vx: 50 * B, vy: -90 * B, rot, vr: 1.5, land: PY - 18 * B, flat: 0 };
    }
    if (t >= TS) {
      const e = oc(seg(t, TS, TS + 1.0));   // pink light and a fine red spray where it struck
      blob(c, bx, PY - 40 * B, (100 + 300 * e) * B, "255,90,170", 0.42 * (1 - e)); blob(c, bx, PY - 30 * B, (80 + 200 * e) * B, "110,6,26", 0.5 * (1 - e));
      // the base and the neck: they hit the stones, bounce once and lie there in the wine
      for (const [pc, isNeck] of [[S.base, false], [S.neck, true]] as [any, boolean][]) {
        if (!pc.rest) { pc.vy += 1700 * D * v.dt; pc.x += pc.vx * v.dt; pc.y += pc.vy * v.dt; pc.rot += pc.vr * v.dt;
          if (pc.y >= pc.land && pc.vy > 0) { pc.y = pc.land; if (pc.vy > 300 * B) { pc.vy *= -0.3; pc.vx *= 0.5; pc.vr *= 0.4; } else { pc.rest = true; pc.vy = 0; } } }
        else { pc.x += pc.vx * v.dt; pc.vx *= Math.max(0, 1 - 5 * v.dt); const tg = pc.flat + Math.round((pc.rot - pc.flat) / Math.PI) * Math.PI; pc.rot = lerp(pc.rot, tg, Math.min(1, 8 * v.dt)); }
        c.save(); c.translate(pc.x, pc.y); c.rotate(pc.rot); c.scale(B, B); c.translate(0, isNeck ? 170 : -150);
        if (isNeck) { bottleNeckPath(c); c.fillStyle = "rgba(34,8,22,.88)"; c.fill(); glassStreaks(c, true); bottleNeckPath(c); c.strokeStyle = "rgba(255,222,240,.7)"; c.lineWidth = 1.6; c.stroke(); capsule(c); }
        else { bottleBasePath(c); c.fillStyle = "rgba(34,8,22,.7)"; c.fill(); c.save(); bottleBasePath(c); c.clip();
          const wg = c.createLinearGradient(-56, 0, 56, 0); wg.addColorStop(0, "#2e030b"); wg.addColorStop(0.3, "#7e0d24"); wg.addColorStop(1, "#1c0106"); c.fillStyle = wg; c.fillRect(-60, 142, 120, 40); glassStreaks(c); c.restore();
          bottleBasePath(c); c.strokeStyle = "rgba(255,222,240,.7)"; c.lineWidth = 1.6; c.stroke(); }
        c.restore();
      }
      stepP(v, S.glass, (c2, p, k) => {   // shards skid to a stop on the floor and glint there
        if (!p.kind && p.vy > 0 && p.y >= p.land!) { p.kind = 1; p.y = p.land!; p.vy = 0; p.g = 0; p.vx *= 0.3; p.drag = 6; p.vr = 0; p.life = p.max = 9; }
        c2.save(); c2.translate(p.x, p.y); if (p.kind) c2.scale(1, 0.45); c2.rotate(p.rot!); const al = Math.min(1, k * 1.5), tw = p.kind ? 0.6 + 0.4 * Math.sin(idle * 7 + p.rot! * 9) : 1;
        c2.fillStyle = `rgba(${p.col},${0.55 * al})`; c2.strokeStyle = `rgba(255,250,255,${0.85 * al * tw})`; c2.lineWidth = 1.2 * B;
        poly(c2, [[-p.r, -p.r * 0.4], [p.r, -p.r * 0.1], [-p.r * 0.1, p.r * 0.7]]); c2.fill(); c2.stroke(); c2.restore(); });
      stepP(v, S.drops, (c2, p, k) => {   // wine flying, and where each drop comes down it stains the stones
        if (p.vy > 0 && p.y >= p.land!) { S.stains.push([p.x, p.land!, p.r]); p.life = 0; return; }
        const sp = Math.hypot(p.vx, p.vy); c2.fillStyle = `rgba(${p.col},${Math.min(1, k * 1.6)})`; c2.beginPath();
        c2.ellipse(p.x, p.y, p.r * (1 + Math.min(2.5, sp / (500 * B))), p.r, Math.atan2(p.vy, p.vx), 0, TAU); c2.fill(); });
      dim(v, 0.45 * pulse(t, TS + 0.01, 0.05), "255,232,244");
    }
    stepP(v, S.links, (c2, p, k) => { c2.save(); c2.translate(p.x, p.y); c2.rotate(p.rot!); c2.strokeStyle = `rgba(${p.col},${Math.min(1, k * 1.5)})`; c2.lineWidth = 3 * B;
      c2.beginPath(); c2.ellipse(0, 0, p.r * 1.1, p.r * 0.6, 0, 0, TAU); c2.stroke(); c2.restore(); });
    drawMist(true);
    cardBand(v, seg(t, 2.8, 3.2) * (1 - seg(t, 5.25, 5.7)));
    entranceText(v, 2.95, 5.7);
  },
  sound(s) {
    s.drone(0.3, 5, 55); s.shimmer(0.25, 2.0); s.noise(0.9, 0.7, "lowpass", 260, 520, 0.12, 0.25);
    [1.5, 1.68, 1.86, 1.98].forEach(a => s.crack(a));
    s.whoosh(FALL, TS - FALL + 0.05, 0.25);
    s.noise(TS, 0.7, "highpass", 3500, 6500, 0.55); s.thud(TS, 0.8); for (let i = 0; i < 20; i++) s.tone(TS + Math.random() * 0.7, 2500 + Math.random() * 3500, 2200, 0.08, "sine", 0.04);
    s.noise(TS + 0.02, 0.9, "lowpass", 1400, 160, 0.45, 0.01);   // the wine slapping onto the stones
    s.noise(TS + 0.4, 1.6, "lowpass", 380, 220, 0.12, 0.3);      // and spreading
    if (chained) { s.clank(1.6); s.clank(1.85); s.clank(FALL); s.clank(FALL + 0.07); }
    s.sting(2.95, 104);
  },
});

/** Great Unclean One: a crypt under rotten beams, flies already droning in the green murk. Nurgle's plague bell comes down on
 *  its chain and swings: every toll sends rings through the fog and a puff of spores; slime runs off its lip and drips onto
 *  the flagstones, where it gathers into bubbling puddles, and the flies thicken into a swarm that circles it. */
const BELL_TOLLS = [1.0, 1.6, 2.2];
const plague: Scene = {
  T: 5.2, card: 2.6, html: entranceHtml,
  init(v) {
    const r = rng(53), { W, H } = v, B = Math.min(W / 1200, H / 750), FY = H * (W < H ? 0.5 : 0.6), bs = W < H ? W * 0.3 : Math.min(150 * B, W * 0.2);   // a phone held upright: a bigger bell, the floor higher
    Object.assign(v.S, { r, B, FY, bs, rings: [] as number[][], spores: [] as P[], drops: [] as P[], pools: [] as any[] });
    v.S.flies = [...Array(320)].map((_, i) => ({ a: r() * TAU, rad: 0.3 + r() * 1.0, sp: 0.6 + r() * 1.4, y: (r() - 0.5) * 1.2, at: i < 60 ? 0 : 0.8 + r() * 1.8, s: (2 + r() * 3.5) * B, ph: r() * 9 }));
    v.S.lip = [...Array(7)].map((_, i) => ({ x: (i / 6 - 0.5) * 1.8, next: 1.05 + r() * 0.5, gap: 0.25 + r() * 0.35 }));
    v.S.fog = [...Array(12)].map(() => ({ x: r(), y: 0.55 + r() * 0.45, r: (200 + r() * 260) * B, ph: r() * 9 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, FY, bs } = S, toll = Math.max(...BELL_TOLLS.map(x => pulse(t, x, 0.08)));
    react(v, 0.7 * seg(t, 0, 0.5), 0.4 * seg(t, 0, 0.5), 0.1 + 0.35 * toll);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.3 * toll);
    const fa = seg(t, 0, 0.5);
    // the crypt: murk above, rotten beams across the vault, mossy flagstones
    const bg = c.createLinearGradient(0, 0, 0, FY); bg.addColorStop(0, `rgba(6,8,3,${fa})`); bg.addColorStop(1, `rgba(28,34,12,${fa})`); c.fillStyle = bg; c.fillRect(0, 0, W, FY);
    for (const [y, h] of [[0.04, 0.05], [0.13, 0.04]]) { const by = H * y, bh = H * h; const g = c.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, `rgba(40,30,16,${fa})`); g.addColorStop(1, `rgba(14,10,5,${fa})`);
      c.fillStyle = g; c.fillRect(0, by, W, bh); c.strokeStyle = `rgba(0,0,0,${0.5 * fa})`; c.lineWidth = 2 * B; for (let x = 0; x < W; x += 140 * B) { c.beginPath(); c.moveTo(x, by + bh * 0.3); c.lineTo(x + 60 * B, by + bh * 0.4); c.stroke(); } }
    const sc = stoneFloor(c, W, H, FY, B, fa, FLOOR_ROT);
    // the bell: down on its chain, then swinging, hardest at each toll
    const drop = oc(seg(t, 0.15, 0.95)), hx = W * 0.5, hy = lerp(-bs * 3, H * 0.04, drop);
    const swing = Math.sin((t - 0.9) * 3.2) * (0.05 + 0.16 * seg(t, 0.8, 1.2) * (1 - seg(t, 3.0, 5.0) * 0.6)) + Math.sin(idle * 1.1) * 0.02;
    // puddles of slime on the floor under it, bubbling
    for (const pl of S.pools) { const g1 = oc(seg(t, pl.at, pl.at + 1.2)), rx = pl.r * (0.2 + 0.8 * g1) * sc(pl.y);
      const pg = c.createRadialGradient(pl.x - rx * 0.2, pl.y, 0, pl.x, pl.y, rx); pg.addColorStop(0, "rgba(150,170,50,.95)"); pg.addColorStop(0.6, "rgba(80,100,24,.95)"); pg.addColorStop(1, "rgba(40,50,10,.9)");
      c.fillStyle = pg; smoothPath(c, pl.shape.map(([a, k]: number[]) => [pl.x + Math.cos(a) * rx * k, pl.y + Math.sin(a) * rx * k * 0.28])); c.fill();
      c.fillStyle = "rgba(220,240,140,.25)"; c.beginPath(); c.ellipse(pl.x - rx * 0.25, pl.y - rx * 0.05, rx * 0.4, rx * 0.05, 0, 0, TAU); c.fill();
      for (let b = 0; b < 3; b++) { const ph = (idle * 0.8 + b * 0.37 + pl.x * 0.001) % 1, bx = pl.x + Math.sin(b * 2.1 + pl.x) * rx * 0.5, br = (2 + 6 * ph) * B * sc(pl.y);   // bubbles swelling and popping
        if (ph < 0.85) { c.strokeStyle = "rgba(200,230,120,.6)"; c.lineWidth = 1 * D; c.beginPath(); c.arc(bx, pl.y - br * 0.6, br, Math.PI, 0); c.stroke(); } } }
    // the chain, then the bell itself
    c.save(); c.translate(hx, hy); c.rotate(swing);
    c.strokeStyle = "#2a2418"; c.lineWidth = 4 * B; for (let y = -hy - 20 * B; y < 0; y += 18 * B) { c.beginPath(); c.ellipse(0, y, 5 * B, 9 * B, 0, 0, TAU); c.stroke(); }
    plagueBell(c, bs, Math.sin((t - 0.9) * 3.2 + 1.2)); c.restore();
    // slime runs off the lip and drips to the floor, where it gathers
    const lipAt = (lx: number) => { const x0 = lx * bs, y0 = 2.2 * bs; return [hx + x0 * Math.cos(swing) - y0 * Math.sin(swing), hy + x0 * Math.sin(swing) + y0 * Math.cos(swing)]; };
    for (const lp of S.lip) { const [lx, ly] = lipAt(lp.x); const grow = t > 1.0 ? ((idle - lp.next) % lp.gap + lp.gap) % lp.gap / lp.gap : 0;
      if (t > 1.0) { c.fillStyle = "rgba(130,160,40,.95)"; c.beginPath(); c.moveTo(lx - 4 * B, ly); c.quadraticCurveTo(lx, ly + 22 * B * grow, lx + 4 * B, ly); c.fill(); c.beginPath(); c.arc(lx, ly + 22 * B * grow, 4 * B * (0.5 + grow), 0, TAU); c.fill(); }
      if (t > lp.next) { lp.next += lp.gap; const land = FY + (H - FY) * (0.32 + S.r() * 0.14);
        S.drops.push({ x: lx, y: ly + 20 * B, vx: (S.r() - 0.5) * 30 * B, vy: 0, r: (4 + S.r() * 3) * B, life: 3, max: 3, col: "130,160,40", g: 1500, land }); } }
    stepP(v, S.drops, (c2, p) => { if (p.vy > 0 && p.y >= p.land!) { p.life = 0;
        const near = S.pools.find((q: any) => Math.hypot(q.x - p.x, (q.y - p.land!) * 2) < q.r * 1.6 + 30 * B);
        if (near) { near.r = Math.min(near.r + 7 * B, 300 * B); near.x = lerp(near.x, p.x, 0.08); } else S.pools.push({ x: p.x, y: p.land!, r: (70 + S.r() * 40) * B, at: t, shape: [...Array(14)].map((_, i) => [(i / 14) * TAU, 0.75 + S.r() * 0.4]) });
        for (let i = 0; i < 6; i++) S.spores.push({ x: p.x, y: p.land!, vx: (S.r() - 0.5) * 160 * B, vy: -(60 + S.r() * 140) * B, r: (1.5 + S.r() * 2) * B, life: 0.6, max: 0.6, col: "150,180,50", g: 900 }); return; }
      c2.fillStyle = `rgba(${p.col},.95)`; c2.beginPath(); c2.ellipse(p.x, p.y, p.r * 0.8, p.r * 1.4, 0, 0, TAU); c2.fill(); });
    // each toll: rings through the fog and a puff of spores from the bell
    for (const tl of BELL_TOLLS) if (t >= tl && !S[`toll${tl}`]) { S[`toll${tl}`] = true; S.rings.push([tl]);
      for (let i = 0; i < 40; i++) { const a = S.r() * TAU, sp = (60 + S.r() * 220) * B; S.spores.push({ x: hx + Math.cos(a) * bs, y: hy + bs * 1.6 + Math.sin(a) * bs * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, r: (8 + S.r() * 18) * B, life: 1.6, max: 1.6, col: "120,150,50", g: -20, drag: 1.5 }); } }
    for (const [at] of S.rings) { const e = (t - at) / 1.4; if (e > 1) continue; c.strokeStyle = `rgba(170,210,90,${0.45 * (1 - e)})`; c.lineWidth = (6 - 4 * e) * B;
      for (const m of [1, 0.7]) { c.beginPath(); c.ellipse(hx, hy + bs * 1.5, (bs * 1.2 + W * 0.6 * e) * m, (bs * 0.6 + W * 0.25 * e) * m, 0, 0, TAU); c.stroke(); } }
    stepP(v, S.spores, (c2, p, k) => blob(c2, p.x, p.y, p.r * (2 - k), p.col, 0.35 * k));
    // the flies: a few at first, then a swarm circling the bell
    for (const f of S.flies) { if (t < f.at) continue; const a = f.a + idle * f.sp, rr = f.rad * Math.min(W, H) * 0.42 * (1 - 0.3 * seg(t, 2.2, 3.0));
      fly(c, hx + Math.cos(a) * rr + Math.sin(idle * 3 + f.ph) * 10 * B, hy + bs * 1.3 + f.y * rr * 0.7 + Math.sin(a) * rr * 0.25, f.s, idle * 60 + f.ph); }
    // the murk over everything
    for (const fg of S.fog) blob(c, fg.x * W + Math.sin(idle * 0.3 + fg.ph) * 40 * B, fg.y * H, fg.r, "70,95,26", 0.18 * fa);
    c.setTransform(1, 0, 0, 1, 0, 0);
    cardBand(v, seg(t, 2.45, 2.85) * (1 - seg(t, 4.75, 5.2))); entranceText(v, 2.6, 5.2);
  },
  sound(s) { s.buzz(0.05, 5); s.noise(0.3, 4, "lowpass", 220, 160, 0.2, 1); s.whoosh(0.2, 0.7, 0.2);
    for (const x of BELL_TOLLS) { s.tone(x, 196, 194, 2.4, "sine", 0.18, 0.004); s.tone(x, 196 * 2.76, 196 * 2.74, 1.6, "sine", 0.06, 0.004); s.tone(x, 196 * 5.4, 196 * 5.4, 0.8, "sine", 0.03, 0.004); s.thud(x, 0.3); }
    for (let i = 0; i < 12; i++) s.noise(1.3 + Math.random() * 3, 0.08, "lowpass", 600, 200, 0.12, 0.01); s.sting(2.6, 87); },
};

/** Lord of Change: a dark hall. A summoning circle on the flagstones lights up ring by ring, rune by rune, a nine-pointed star
 *  at its heart; then warpfire erupts from it, a twisting column that never keeps one colour, blue to pink to violet, sparks
 *  spiralling up. Feathers rise on the updraft, drift down rocking and settle on the floor while the fire burns low. */
const warpfire: Scene = {
  T: 5.2, card: 2.6, html: entranceHtml,
  init(v) {
    const r = rng(61), { W, H } = v, B = Math.min(W / 1200, H / 750), FY = H * 0.55, cx = W / 2, cy = FY + (H - FY) * 0.42, rx = Math.min(W * 0.4, 430 * Math.max(B, 0.6)), ry = rx * 0.27;
    Object.assign(v.S, { r, B, FY, cx, cy, rx, ry, sparks: [] as P[], feathers: [] as any[] });
    v.S.runes = [...Array(18)].map((_, i) => ({ a: (i / 18) * TAU, pts: [...Array(4)].map(() => [(r() - 0.5) * 1.6, (r() - 0.5) * 1.6]) }));
    v.S.tongues = [...Array(70)].map((_, i) => ({ ring: i < 44, a: r() * TAU, d: r() * 0.5, h: 0.35 + r() * 0.65, w: 0.6 + r() * 0.7, ph: r() * 9, v: 3 + r() * 4, hue: r() * 9 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, FY, cx, cy, rx, ry } = S;
    const erupt = oc(seg(t, 0.85, 1.5)) * (1 - 0.55 * seg(t, 3.0, 4.2)), burst = pulse(t, 0.9, 0.08);
    react(v, 0.5 * seg(t, 0, 0.5), 0.4 * seg(t, 0, 0.5), 0.4 * burst, ` hue-rotate(${(40 * Math.sin(idle * 1.5)).toFixed(0)}deg)`);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.3 * burst);
    const fa = seg(t, 0, 0.5), hueAt = (k: number) => 250 + 60 * Math.sin(idle * 1.6 + k);
    blockWall(c, W, FY, B, fa, [40, 40, 70]);
    const sc = stoneFloor(c, W, H, FY, B, fa, FLOOR_ARCANE);
    glow(c, cx, cy - (H - FY) * 0.2, rx * 1.6 * (0.4 + erupt), `${Math.round(140 + 80 * Math.sin(idle * 1.6))},90,255`, 0.35 * erupt);   // the fire's light on the hall
    // the circle lights up: rings traced round, runes kindling, the star at the heart
    const lit = seg(t, 0.1, 0.85);
    c.save(); c.lineCap = "round";
    for (const [m, wdt] of [[1, 3], [0.88, 1.5], [0.62, 2]] as number[][]) {
      const end = lit * TAU; c.strokeStyle = `hsla(${hueAt(m * 3)},90%,70%,${0.85 * fa})`; c.lineWidth = wdt * B * 1.6; c.shadowColor = `hsla(${hueAt(m * 3)},100%,60%,.9)`; c.shadowBlur = 12 * B;
      c.beginPath(); c.ellipse(cx, cy, rx * m, ry * m, 0, -Math.PI / 2, -Math.PI / 2 + end); c.stroke(); }
    for (const rn of S.runes) { const k = seg(lit * TAU, rn.a, rn.a + 0.5); if (k <= 0) continue; const x = cx + Math.cos(rn.a - Math.PI / 2) * rx * 0.94, y = cy + Math.sin(rn.a - Math.PI / 2) * ry * 0.94, gs = 10 * B;
      c.strokeStyle = `hsla(${hueAt(rn.a)},90%,75%,${k * fa})`; c.lineWidth = 2 * B; c.beginPath(); rn.pts.forEach(([a, b]: number[], i: number) => (i ? c.lineTo(x + a * gs, y + b * gs * 0.45) : c.moveTo(x + a * gs, y + b * gs * 0.45))); c.stroke(); }
    if (lit > 0.6) { const k = seg(t, 0.6, 0.9); c.strokeStyle = `hsla(${hueAt(1)},90%,72%,${0.8 * k * fa})`; c.lineWidth = 2 * B; c.beginPath();   // nine points, every fourth joined
      for (let i = 0; i <= 9; i++) { const a = ((i * 4) % 9) / 9 * TAU - Math.PI / 2; const x = cx + Math.cos(a) * rx * 0.6, y = cy + Math.sin(a) * ry * 0.6; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    c.restore();
    // the warpfire: tongues all round the ring and a twisting column at the heart, never one colour for long
    c.globalCompositeOperation = "lighter";
    const tg = S.tongues.map((tn: any) => { const a = tn.a + idle * 0.4 * (tn.ring ? 1 : 2), x = tn.ring ? cx + Math.cos(a) * rx * 0.9 : cx + Math.cos(a) * rx * 0.15 * tn.d, y = tn.ring ? cy + Math.sin(a) * ry * 0.9 : cy + Math.sin(a) * ry * 0.15 * tn.d; return { tn, x, y }; }).sort((p: any, q: any) => p.y - q.y);
    for (const { tn, x, y } of tg) {
      const fl = 0.75 + 0.25 * Math.sin(idle * tn.v + tn.ph), hh = (tn.ring ? H * 0.22 : H * 1.0) * tn.h * fl * erupt * sc(y), ww = (tn.ring ? 22 : 75) * Math.max(B, 0.5) * tn.w * sc(y) * (0.6 + 0.4 * erupt);
      flameTongue(c, x, y, ww, hh, Math.sin(idle * tn.v * 0.7 + tn.ph) * ww * 2.2, hueAt(tn.hue), tn.ring ? 0.85 : 0.5);
    }
    if (erupt > 0.1 && S.sparks.length < 160) for (let i = 0; i < 3; i++) { const a = S.r() * TAU; S.sparks.push({ x: cx + Math.cos(a) * rx * 0.3, y: cy, vx: 0, vy: -(120 + S.r() * 240) * B, r: (1 + S.r() * 2.2) * B, life: 1.8, max: 1.8, col: S.r() < 0.5 ? "140,170,255" : "255,140,240", g: 0, rot: a, vr: 2 + S.r() * 2 }); }
    stepP(v, S.sparks, (c2, p, k) => { p.rot! += p.vr! * v.dt; const sp = (1 - k) * rx * 0.5; c2.fillStyle = `rgba(${p.col},${k})`; c2.beginPath(); c2.arc(p.x + Math.cos(p.rot!) * sp, p.y + Math.sin(p.rot!) * sp * 0.3, p.r, 0, TAU); c2.fill(); });
    c.globalCompositeOperation = "source-over";
    // feathers ride the updraft, then drift down rocking and settle on the floor
    if (t > 1.0 && t < 3.4 && S.feathers.length < 46 && S.r() < 0.5) { const land = FY + (H - FY) * (0.1 + S.r() * 0.85);
      S.feathers.push({ x: cx + (S.r() - 0.5) * rx * 0.6, y: cy - 20 * B, vx: (S.r() - 0.5) * 220 * B, vy: -(260 + S.r() * 280) * B, rot: S.r() * TAU, vr: (S.r() - 0.5) * 4, s: (14 + S.r() * 16) * B, hue: 200 + S.r() * 60, land, rest: false }); }
    for (const f of S.feathers) {
      if (!f.rest) { f.vy += 260 * B * v.dt; f.vy = Math.min(f.vy, 70 * B); f.vx *= 1 - 0.8 * v.dt; f.x += (f.vx + Math.sin(idle * 2 + f.hue) * 60 * B) * v.dt; f.y += f.vy * v.dt; f.rot += (f.vr + Math.sin(idle * 3 + f.hue) * 1.5) * v.dt;
        if (f.vy > 0 && f.y >= f.land) { f.rest = true; f.y = f.land; } }
      const sz = f.s * (f.rest ? sc(f.y) : 1);
      c.save(); c.translate(f.x, f.y); if (f.rest) c.scale(1, 0.4); c.rotate(f.rest ? f.rot % 1 + 1.2 : f.rot); feather(c, sz, f.hue); c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    cardBand(v, seg(t, 2.45, 2.85) * (1 - seg(t, 4.75, 5.2))); entranceText(v, 2.6, 5.2);
  },
  sound(s) { s.shimmer(0.1, 4.6); [0.2, 0.4, 0.6, 0.8].forEach((x, i) => s.tone(x, 880 * (1 + i * 0.25), 880 * (1 + i * 0.25), 0.5, "sine", 0.04)); s.whoosh(0.85, 1.6, 0.45); s.fire(0.9, 3.2); s.sting(2.6, 117); },
};

/** Asvar Blacksail: black sails rise over a grey sea, a war horn, ash blowing in the wind. */
function sail(c: Ctx, x: number, y: number, s: number, tilt = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.fillStyle = "#050507"; c.strokeStyle = "#050507"; c.lineWidth = Math.max(1, s * 0.04);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * 1.5); c.stroke();
  poly(c, [[-s * 0.5, -s * 1.35], [s * 0.5, -s * 1.35], [s * 0.62, -s * 0.35], [s * 0.4, -s * 0.42], [s * 0.25, -s * 0.3], [0, -s * 0.4], [-s * 0.25, -s * 0.3], [-s * 0.42, -s * 0.42], [-s * 0.62, -s * 0.35]]); c.fill();
  poly(c, [[-s * 0.9, 0], [s * 0.9, 0], [s * 0.6, s * 0.18], [-s * 0.6, s * 0.18]]); c.fill(); c.restore();
}
function sea(v: V, hz: number, warm: number) {
  const { c, W, H, D } = v, idle = v.t + v.idle;
  const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, `rgb(${lerp(20, 60, warm)},${lerp(24, 90, warm)},${lerp(34, 150, warm)})`); g.addColorStop(1, `rgb(${lerp(48, 250, warm)},${lerp(54, 190, warm)},${lerp(66, 140, warm)})`);
  c.fillStyle = g; c.fillRect(0, 0, W, hz);
  const s = c.createLinearGradient(0, hz, 0, H); s.addColorStop(0, `rgb(${lerp(30, 120, warm)},${lerp(36, 100, warm)},${lerp(46, 110, warm)})`); s.addColorStop(1, `rgb(${lerp(8, 20, warm)},${lerp(10, 30, warm)},${lerp(14, 50, warm)})`);
  c.fillStyle = s; c.fillRect(0, hz, W, H - hz);
  c.strokeStyle = `rgba(255,255,255,${0.06 + 0.06 * warm})`; c.lineWidth = 1 * D;
  for (let i = 0; i < 26; i++) { const y = hz + Math.pow(i / 26, 1.6) * (H - hz), x = ((i * 137 + idle * 30 * (1 + i * 0.05)) % (W + 200)) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (60 + i * 8) * D, y); c.stroke(); }
}
/** Asvar Blacksail: a night sea in a storm — heavy cloud, rain driving across, swells breaking white. Lightning shows a line of
 *  longships on the horizon; a war horn; they come on, rising and falling over the swells, oars raking, shields along the
 *  sides, until the lead ship looms close and a near strike lights the eight-pointed star on its sail. */
const STRIKES = [0.55, 1.45, 2.05, 3.6];
const sails: Scene = {
  T: 5.4, card: 2.7, html: entranceHtml,
  init(v) {
    const r = rng(71), { W, H, D } = v, B = Math.min(W / 1200, H / 750), hz = H * 0.5;
    Object.assign(v.S, { r, B, hz });
    v.S.ships = [...Array(7)].map((_, i) => ({ x: (0.08 + i * 0.14 + (r() - 0.5) * 0.04), z0: i === 4 ? 0.95 : 0.25 + r() * 0.45, ph: r() * 9 })).sort((a, b) => a.z0 - b.z0);
    v.S.rain = [...Array(260)].map(() => ({ x: r(), y: r(), l: (14 + r() * 26) * D, v: 0.9 + r() * 0.8 }));
    v.S.clouds = [...Array(16)].map(() => ({ x: r(), y: r() * 0.35, r: (180 + r() * 260) * B }));
    v.S.bolts = STRIKES.map((at, i) => ({ at, x: [0.2, 0.75, 0.62, 0.35][i] * W, seed: 1000 + i * 77 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, hz } = S, horn = pulse(t, 0.6, 0.3) + pulse(t, 1.7, 0.3);
    const flash = Math.max(...STRIKES.map(a => (t >= a ? Math.exp(-(t - a) * 9) * (0.6 + 0.4 * Math.sin((t - a) * 80)) : 0)));
    react(v, 0.8 * seg(t, 0, 0.5), 0.5 * seg(t, 0, 0.5), 0.25 * horn + 0.3 * flash);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.2 * horn);
    const fa = seg(t, 0, 0.5);
    // storm sky: black cloud, lit from inside by the lightning
    const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `rgba(${Math.round(5 + 120 * flash)},${Math.round(6 + 125 * flash)},${Math.round(10 + 150 * flash)},${fa})`); sky.addColorStop(1, `rgba(${Math.round(20 + 140 * flash)},${Math.round(24 + 140 * flash)},${Math.round(34 + 150 * flash)},${fa})`);
    c.fillStyle = sky; c.fillRect(0, 0, W, hz + 2);
    for (const cl of S.clouds) glow(c, cl.x * W + Math.sin(idle * 0.15 + cl.x * 9) * 30 * B, cl.y * H, cl.r, flash > 0.1 ? "160,170,210" : "4,5,8", (flash > 0.1 ? 0.5 * flash : 0.6) * fa);
    for (const bt of S.bolts) { const k = t - bt.at; if (k < 0 || k > 0.28) continue; lightning(c, bt.x, 0, hz + 10 * B, bt.seed, 2.2 * B, (1 - k / 0.28) * (0.6 + 0.4 * Math.sin(k * 90))); }
    // the sea: swells from the horizon toward you, darker and higher as they come
    const sea = (k: number) => `rgba(${Math.round(lerp(26, 6, k) + 90 * flash)},${Math.round(lerp(34, 9, k) + 95 * flash)},${Math.round(lerp(44, 14, k) + 105 * flash)},${fa})`;
    c.fillStyle = sea(0); c.fillRect(0, hz, W, H - hz);
    const L = [0, 0.12, 0.26, 0.45, 0.7, 1].map(k => ({ k, y: hz + (H - hz) * Math.pow(k, 1.3) * 0.95 + 4 * B, amp: (3 + 40 * k) * B, len: (40 + 160 * k) * B }));
    const shipY = (z: number, x: number) => { const y = hz + (H - hz) * Math.pow(z, 1.3) * 0.95; return y + Math.sin(x / ((40 + 160 * z) * B) + idle * (1 + z)) * (3 + 40 * z) * B * 0.8; };
    let li = 0;
    for (const sh of S.ships) {
      const z = sh.z0 * seg(t, 0.3, 2.6) * 0.55 + sh.z0 * 0.45, x = (sh.x - 0.5) * W * (0.6 + 0.6 * z) + W * 0.5;
      while (li < L.length && L[li].k <= z) { const l = L[li]; swell(c, W, l.y, l.amp, l.len, idle * (1 + l.k), sea(l.k), 0.35 * l.k * fa, H); li++; }   // the swells behind this ship
      const k = seg(t, 0.4 + sh.z0 * 0.4, 1.0 + sh.z0 * 0.4); if (k <= 0) continue;
      const s = (30 + (sh.z0 > 0.9 ? 340 : 260) * Math.pow(z, 1.4)) * Math.max(B, 0.55), y = shipY(z, x), tilt = Math.cos(x / ((40 + 160 * z) * B) + idle * (1 + z)) * 0.08;
      c.save(); c.globalAlpha = fa * k; c.translate(x, y); c.rotate(tilt); longship(c, s, idle * 1.3 + sh.ph, flash * (sh.z0 > 0.9 ? 1 : 0.6)); c.restore();
      // the water in front of the hull, so it sits in the sea rather than on it; spray breaking at the prow
      { const amp = (3 + 40 * z) * B * 0.5, len = (40 + 160 * z) * B; c.beginPath(); c.moveTo(x - s * 1.4, y + s * 0.5);
        for (let q = -1.4; q <= 1.4; q += 0.1) c.lineTo(x + q * s, y + s * 0.06 + Math.sin((x + q * s) / len * 2.3 + idle * 2) * amp);
        c.lineTo(x + s * 1.4, y + s * 0.5); c.closePath(); c.fillStyle = sea(Math.min(1, z + 0.05)); c.fill();
        c.strokeStyle = `rgba(220,230,240,${0.4 * fa})`; c.lineWidth = Math.max(1, s * 0.012); c.beginPath(); for (let q = -1.2; q <= 1.2; q += 0.1) { const yy = y + s * 0.06 + Math.sin((x + q * s) / len * 2.3 + idle * 2) * amp; q > -1.2 ? c.lineTo(x + q * s, yy) : c.moveTo(x + q * s, yy); } c.stroke(); }
      c.fillStyle = `rgba(220,230,240,${0.45 * fa})`; c.beginPath(); c.ellipse(x - s * 1.08, y + s * 0.02, s * 0.14, s * 0.05, 0, 0, TAU); c.fill();
    }
    while (li < L.length) { const l = L[li]; swell(c, W, l.y, l.amp, l.len, idle * (1 + l.k), sea(l.k), 0.35 * l.k * fa, H); li++; }
    // rain driving across
    c.strokeStyle = `rgba(190,200,220,${0.35 * fa})`; c.lineWidth = 1 * D; c.beginPath();
    for (const rn of S.rain) { const y = ((rn.y + idle * rn.v) % 1) * H, x = ((rn.x - idle * 0.25 * rn.v) % 1 + 1) % 1 * W; c.moveTo(x, y); c.lineTo(x - rn.l * 0.35, y + rn.l); } c.stroke();
    if (flash > 0.05) dim(v, 0.25 * flash, "220,225,255");
    c.setTransform(1, 0, 0, 1, 0, 0);
    cardBand(v, seg(t, 2.55, 2.95) * (1 - seg(t, 4.95, 5.4))); entranceText(v, 2.7, 5.4);
  },
  sound(s) { s.wind(0, 5.2, 0.3); s.noise(0, 5.2, "highpass", 1800, 1800, 0.05, 0.5); s.horn(0.5, 1.6, 65); s.horn(1.6, 1.8, 58);
    for (const a of STRIKES) { s.noise(a, 0.12, "highpass", 3000, 1500, 0.5, 0.002); s.boom(a + 0.12); } s.sting(2.7, 73); },
};

/** The Caledorian dragon: dusk over Caledor — volcanic peaks smoking, a sea of cloud. A dragon flies across the sky, sunlight
 *  burning through its wings, its shadow sliding over the clouds; it wheels, and its head swoops in close, roars and breathes
 *  fire across the crags below. When it stops, the rock glows where it struck, smoking, and the dragon watches you. */
const CRAG = [[0, 0.78], [0.08, 0.72], [0.14, 0.76], [0.22, 0.68], [0.3, 0.74], [0.38, 0.8], [0.46, 0.77], [0.55, 0.84], [0.62, 0.81], [0.7, 0.88], [0.8, 0.86], [0.9, 0.92], [1, 0.9]];
const wings: Scene = {
  T: 5.5, card: 2.95, html: entranceHtml,
  init(v) { const r = rng(83), { W, H } = v; Object.assign(v.S, { r, B: Math.min(W / 1200, H / 750), flame: [] as P[], embers: [] as P[], smoke: [] as P[], burns: [] as number[][] });
    v.S.clouds = [...Array(18)].map(() => ({ x: r(), y: 0.56 + r() * 0.1, r: (120 + r() * 200) })); },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, B = S.B, idle = t + v.idle, beat = pulse(t, 0.75, 0.15) + pulse(t, 1.25, 0.15), fire = seg(t, 1.95, 2.1) * (1 - seg(t, 2.75, 2.95));
    react(v, 0.7 * seg(t, 0, 0.5), 0.45 * seg(t, 0, 0.5) + 0.3 * pulse(t, 1.1, 0.35), 0.3 * beat + 0.4 * fire);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.25 * beat + 0.3 * fire);
    const fa = seg(t, 0, 0.5), hz = H * 0.58;
    // dusk over Caledor: a burning sky, smoking volcanoes, a sea of cloud below the peaks
    const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `rgba(30,10,14,${fa})`); sky.addColorStop(0.55, `rgba(150,50,26,${fa})`); sky.addColorStop(1, `rgba(255,150,70,${fa})`);
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    glow(c, W * 0.3, hz * 0.95, 300 * B, "255,210,120", 0.5 * fa);
    for (const [vx, vh] of [[0.16, 0.34], [0.72, 0.42]]) { for (let i = 0; i < 6; i++) glow(c, vx * W + Math.sin(idle * 0.3 + i) * 20 * B + i * 14 * B, hz - vh * H - i * 40 * B, (40 + i * 22) * B, "40,28,30", 0.45 * fa); glow(c, vx * W, hz - vh * H * 0.98, 30 * B, "255,120,40", 0.7 * fa); }
    mountains(c, W, hz, H * 0.42, [[0, 0.3], [0.08, 0.55], [0.16, 0.8], [0.22, 0.5], [0.32, 0.6], [0.42, 0.4], [0.52, 0.65], [0.62, 0.55], [0.72, 1.0], [0.8, 0.6], [0.9, 0.7], [1, 0.45]], "rgb(70,26,22)", "rgba(255,190,140,.35)", fa);
    for (const cl of S.clouds) glow(c, cl.x * W, cl.y * H, cl.r * B, "255,190,150", 0.45 * fa);
    // the dragon crosses the sky, wings beating; its shadow slides over the cloud sea
    const fk = seg(t, 0.3, 1.75);
    if (fk > 0 && fk < 1) { const ds = W * 0.17, dx = lerp(W * 1.35, -W * 0.55, fk), dy = H * 0.26 + Math.sin(fk * 5) * 20 * B, flap = Math.sin(idle * 5.5);
      glow(c, dx + W * 0.06, H * 0.6, ds * 2.2, "40,14,10", 0.35); c.save(); c.translate(dx, dy); c.rotate(Math.sin(fk * 5) * 0.06); dragonFlying(c, ds, flap); c.restore(); }
    // the crags below
    crag(c, CRAG, W, H, `rgba(34,14,10,${fa})`, `rgba(255,150,80,${0.6 * fa})`);
    // where the fire struck: glowing scorch, then smoke
    for (const [bx, by, br, at] of S.burns) { const k = 1 - 0.6 * seg(t, at + 0.5, at + 4); glow(c, bx, by, br, "255,120,30", 0.5 * k * (0.8 + 0.2 * Math.sin(idle * 9 + bx))); glow(c, bx, by, br * 0.4, "255,220,140", 0.5 * k); }
    stepP(v, S.smoke, (c2, p, k) => blob(c2, p.x, p.y, p.r * (2 - k), "50,40,40", 0.35 * k));
    // the head swoops in close and roars; fire pours from the jaws across the crags
    const hk = oc(seg(t, 1.6, 2.0)), hs = Math.min(W * 0.42, H * 0.62), jaw = seg(t, 1.8, 1.95) * (1 - seg(t, 2.85, 3.1)) + 0.15 * seg(t, 3.1, 3.4);
    const hx = lerp(W + hs * 0.2, W * 0.78, hk) + Math.sin(idle * 0.9) * 6 * B, hy = H * 0.34 + Math.sin(idle * 1.1) * 5 * B;
    const mouth = [hx - hs * 0.95, hy + hs * 0.08];
    if (fire > 0) for (let i = 0; i < 22; i++) { const sweep = lerp(0.35, 0.95, seg(t, 1.95, 2.8)), tx = W * (0.62 - sweep * 0.6), ty = H * 0.8; const a = Math.atan2(ty - mouth[1], tx - mouth[0]) + (S.r() - 0.5) * 0.25, sp = (900 + S.r() * 600) * Math.max(B, 0.6);
      S.flame.push({ x: mouth[0], y: mouth[1], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: (10 + S.r() * 26) * Math.max(B, 0.6), life: 0.75, max: 0.75, col: "", g: -80, drag: 0.6, land: ty }); }
    c.globalCompositeOperation = "lighter";
    stepP(v, S.flame, (c2, p, k) => { const col = k > 0.75 ? "255,245,200" : k > 0.45 ? "255,160,50" : "210,60,20"; blob(c2, p.x, p.y, p.r * (2.4 - k * 1.4), col, 0.5 * k);
      if (p.y > p.land! - 30 * B && !p.kind) { p.kind = 1; if (S.r() < 0.12 && S.burns.length < 40) S.burns.push([p.x, p.y + 10 * B, (30 + S.r() * 40) * B, t]); if (S.r() < 0.3) S.smoke.push({ x: p.x, y: p.y, vx: (S.r() - 0.5) * 30 * B, vy: -(30 + S.r() * 50) * B, r: (20 + S.r() * 30) * B, life: 2.5, max: 2.5, col: "", g: -10 }); }
      if (S.r() < 0.006) S.embers.push({ x: p.x, y: p.y, vx: (S.r() - 0.5) * 80 * D, vy: -(60 + S.r() * 140) * D, r: (1.5 + S.r() * 2) * D, life: 2.5, max: 2.5, col: "255,170,60", g: -20 }); });
    stepP(v, S.embers, (c2, p, k) => { c2.fillStyle = `rgba(${p.col},${k})`; c2.beginPath(); c2.arc(p.x, p.y, p.r, 0, TAU); c2.fill(); });
    c.globalCompositeOperation = "source-over";
    if (hk > 0) { c.save(); c.translate(hx, hy); dragonHead(c, hs, jaw, 0.7 + 0.3 * Math.sin(idle * 3), idle * 1.5); c.restore(); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    cardBand(v, seg(t, 2.8, 3.2) * (1 - seg(t, 5.05, 5.5))); entranceText(v, 2.95, 5.5);
  },
  sound(s) { s.wind(0, 5.3, 0.22); s.whoosh(0.6, 0.6, 0.55); s.whoosh(1.1, 0.6, 0.55); s.roar(1.8, 1.3, 0.42); s.fire(1.95, 1.0); s.rumble(2.0, 1.2, 0.3); s.sting(2.95, 98); },
};

// ================================================================ DEFEATS

/** Dawn (land or sea): the night sky going blue to rose to gold, the last stars fading, long clouds lit from beneath, the sun
 *  rising with a glare. Over land: three ranges of hills with mist lying in the valleys, a fringe of trees on the nearest.
 *  Over the sea: a far headland, waves, and the sun's glitter laid across the water. A few birds once it is light. */
function dawnSky(v: V, k: number, seaHz: number | null) {
  const { c, W, H, D } = v, idle = v.t + v.idle, hz = seaHz ?? H * 0.6, B = Math.min(W / 1200, H / 750), sun = lerp(hz + 60 * D, hz - H * 0.12, k), R = Math.min(W, H) * 0.075;
  const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, `rgb(${lerp(8, 50, k)},${lerp(6, 86, k)},${lerp(18, 150, k)})`); g.addColorStop(0.6, `rgb(${lerp(14, 210, k)},${lerp(10, 130, k)},${lerp(24, 130, k)})`); g.addColorStop(1, `rgb(${lerp(20, 255, k)},${lerp(12, 200, k)},${lerp(22, 140, k)})`);
  c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
  for (let i = 0; i < 40; i++) { const sx = ((i * 211) % 997) / 997 * W, sy = ((i * 389) % 613) / 613 * hz * 0.6; c.fillStyle = `rgba(255,255,255,${0.7 * (1 - k * 1.6) * (0.6 + 0.4 * Math.sin(idle * 2 + i))})`; if (k < 0.6) c.fillRect(sx, sy, 1.5 * D, 1.5 * D); }
  // long clouds, lit from beneath as the sun comes up
  for (let i = 0; i < 5; i++) { const cy = hz * (0.12 + i * 0.13), cx = ((i * 0.37 + idle * 0.004 * (i % 2 ? 1 : -1)) % 1.3 - 0.15) * W, len = (260 + (i * 97) % 220) * B * 1.6;
    for (let j = 0; j < 6; j++) { const x = cx + (j - 2.5) * len * 0.22, y = cy + Math.sin(j * 1.3 + i) * 8 * B;
      blob(c, x, y, len * 0.18, `${Math.round(lerp(20, 120, k))},${Math.round(lerp(16, 70, k))},${Math.round(lerp(30, 90, k))}`, 0.35);
      blob(c, x, y + len * 0.05, len * 0.16, `${Math.round(lerp(30, 255, k))},${Math.round(lerp(20, 170, k))},${Math.round(lerp(40, 130, k))}`, 0.35 * k); } }
  // the sun and its glare
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.27 + Math.sin(idle * 0.25 + i * 1.7) * 0.05, w = 0.015 + ((i * 37) % 5) * 0.01, L = H * 1.2; c.beginPath(); c.moveTo(W / 2, sun); c.lineTo(W / 2 + Math.cos(a - w) * L, sun + Math.sin(a - w) * L); c.lineTo(W / 2 + Math.cos(a + w) * L, sun + Math.sin(a + w) * L); c.closePath(); c.fillStyle = `rgba(255,220,170,${0.05 * k})`; c.fill(); }
  blob(c, W / 2, sun, R * 6, "255,190,110", 0.45 * k); blob(c, W / 2, sun, R * 1.6, "255,240,200", 0.8 * k); c.restore();
  c.fillStyle = `rgba(255,250,230,${k})`; c.beginPath(); c.arc(W / 2, sun, R, 0, TAU); c.fill();
  if (seaHz) {   // the sea: a far headland, waves, the sun's glitter on the water
    c.fillStyle = `rgb(${lerp(10, 70, k)},${lerp(10, 54, k)},${lerp(20, 80, k)})`; c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= W * 0.35; x += 10 * D) c.lineTo(x, hz - Math.sin((x / (W * 0.35)) * Math.PI) * 40 * B - Math.sin(x / 23) * 3 * B); c.closePath(); c.fill();
    const sg = c.createLinearGradient(0, hz, 0, H); sg.addColorStop(0, `rgb(${lerp(20, 170, k)},${lerp(22, 120, k)},${lerp(36, 120, k)})`); sg.addColorStop(1, `rgb(${lerp(6, 30, k)},${lerp(8, 40, k)},${lerp(14, 70, k)})`); c.fillStyle = sg; c.fillRect(0, hz, W, H - hz);
    c.strokeStyle = `rgba(255,255,255,${0.05 + 0.08 * k})`; c.lineWidth = 1 * D;
    for (let i = 0; i < 30; i++) { const y = hz + Math.pow(i / 30, 1.6) * (H - hz), x = ((i * 137 + idle * 30 * (1 + i * 0.05)) % (W + 200)) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (60 + i * 8) * D, y); c.stroke(); }
    c.save(); c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 70; i++) { const u = i / 70, y = hz + 3 * D + Math.pow(u, 1.4) * (H - hz), w = R * (0.4 + 2.6 * u) * (0.4 + 0.6 * Math.abs(Math.sin(idle * 3 + i * 1.7))), x = W / 2 + Math.sin(i * 2.3 + idle) * R * (0.3 + 1.2 * u);
      c.fillStyle = `rgba(255,225,170,${0.5 * k * (1 - u * 0.6)})`; c.fillRect(x - w / 2, y, w, (1 + 2 * u) * D); }
    c.restore();
  } else {   // three ranges of hills with mist in the valleys, trees along the nearest
    const range = (base: number, amp: number, f: number, ph: number, col: number[], dk: number) => {
      c.fillStyle = `rgb(${Math.round(lerp(col[0] * 0.2, col[0], k * dk))},${Math.round(lerp(col[1] * 0.2, col[1], k * dk))},${Math.round(lerp(col[2] * 0.25, col[2], k * dk))})`;
      c.beginPath(); c.moveTo(0, H); const ys: number[] = [];
      for (let x = 0; x <= W; x += 8 * D) { const y = base - (Math.sin(x / (f * B) + ph) * 0.6 + Math.sin(x / (f * 0.37 * B) + ph * 2) * 0.3 + 0.5) * amp; ys.push(y); c.lineTo(x, y); }
      c.lineTo(W, H); c.closePath(); c.fill(); return ys; };
    range(hz, 60 * B, 160, 1, [120, 100, 150], 1); blob(c, W * 0.3, hz + 10 * B, 300 * B, "255,230,220", 0.25 * k); blob(c, W * 0.75, hz + 20 * B, 340 * B, "255,230,220", 0.25 * k);
    range(hz + 50 * B, 70 * B, 230, 3, [80, 64, 96], 0.9); blob(c, W * 0.55, hz + 70 * B, 420 * B, "255,225,210", 0.22 * k);
    const ys = range(hz + 120 * B, 60 * B, 300, 5, [44, 36, 50], 0.8);
    c.fillStyle = `rgb(${Math.round(lerp(6, 34, k))},${Math.round(lerp(5, 28, k))},${Math.round(lerp(8, 38, k))})`;
    for (let i = 0; i < ys.length; i += 2) { const x = i * 8 * D, y = ys[i], th = (10 + ((i * 53) % 9) * 3) * B; c.beginPath(); c.moveTo(x - th * 0.3, y + 2 * B); c.lineTo(x, y - th); c.lineTo(x + th * 0.3, y + 2 * B); c.closePath(); c.fill(); }
  }
  if (k > 0.5) { c.strokeStyle = `rgba(30,20,30,${(k - 0.5) * 1.6})`; c.lineWidth = 1.5 * D;   // a few birds
    for (let i = 0; i < 6; i++) { const bx = ((i * 0.17 + idle * 0.03) % 1.2 - 0.1) * W, by = hz * (0.3 + (i % 3) * 0.08) + Math.sin(idle * 2 + i) * 6 * B, w = (6 + (i % 3) * 3) * B, f = Math.sin(idle * 9 + i) * 0.5;
      c.beginPath(); c.moveTo(bx - w, by - w * (0.3 + f)); c.quadraticCurveTo(bx - w * 0.4, by - w * 0.2, bx, by); c.quadraticCurveTo(bx + w * 0.4, by - w * 0.2, bx + w, by - w * (0.3 + f)); c.stroke(); } }
}
const POWER: Record<string, string> = { khorne: "230,40,50", slaanesh: "240,110,210", nurgle: "150,190,60", tzeentch: "80,140,255", chaos: "220,210,190", dragon: "255,150,50", skaven: "120,230,80", greenskin: "200,170,60" };

/** Daemons: the daemon's heart, an obsidian orb veined with its god's light, hangs over a scorched crater ringed with runes.
 *  Cracks run across it one by one, light leaking from each; a held breath of white heat; it bursts. The shards rain down and
 *  lie glinting on the scorched ground while ash falls, then dawn comes up over the hills (or the sea at Cothique), and the
 *  shards melt into motes of light rising into it. */
const shatter = (seaView: boolean): Scene => ({
  T: 6.2, hold: true, card: 3.5, html: victoryHtml,
  init(v, d) {
    const r = rng(91), { W, H, D } = v, R = Math.min(W, H) * 0.13, B = Math.min(W / 1200, H / 750);
    v.S.cracks = [0.55, 1.0, 1.35, 1.6, 1.8, 1.95, 2.06].map(at => { const a = r() * TAU, pts = [[0, 0]]; let x = 0, y = 0, ang = a; const n = 7 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { ang += (r() - 0.5) * 0.9; const l = R * (0.22 + r() * 0.22); x += Math.cos(ang) * l; y += Math.sin(ang) * l; pts.push([x, y]); } return { at, a, pts }; });
    v.S.veins = [...Array(9)].map(() => { const pts = [[(r() - 0.5) * 0.4, (r() - 0.5) * 0.4]]; for (let i = 0; i < 5; i++) { const [x, y] = pts[pts.length - 1]; pts.push([x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6]); } return pts; });
    Object.assign(v.S, { shards: [] as P[], ash: [] as P[], motes: [] as P[], burst: false, r, R, B, col: POWER[d.power] ?? "230,40,50", FY: H * (seaView ? 0.8 : 0.76) });
    v.S.clouds = [...Array(10)].map((_, i) => ({ x: (i / 9) * W, y: H * (0.1 + r() * 0.4), r: (160 + r() * 200) * D, s: i < 5 ? -1 : 1 }));
    v.S.runes = [...Array(16)].map((_, i) => ({ a: (i / 16) * TAU, pts: [...Array(3)].map(() => [(r() - 0.5) * 1.6, (r() - 0.5) * 1.6]) }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, R = S.R, B = S.B, col = S.col, FY = S.FY, cx = W / 2, cy = H * 0.4;
    const crackHit = Math.max(...S.cracks.map((k: any) => pulse(t, k.at + 0.04, 0.06))), boom = pulse(t, 2.5, 0.15);
    react(v, 0.9 * (1 - seg(t, 3.0, 5.0)), 0.6 * (1 - seg(t, 2.6, 4.5)), 0.35 * crackHit + boom);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.3 * crackHit + 0.9 * boom);
    const dawn = io(seg(t, 2.55, 4.8));
    if (dawn > 0) dawnSky(v, dawn, seaView ? H * 0.62 : null);
    dim(v, 0.94 * (1 - dawn), "5,2,8");
    if (dawn > 0) for (const cl2 of S.clouds) blob(c, cl2.x + cl2.s * W * 0.6 * io(seg(t, 2.6, 4.6)), cl2.y, cl2.r, "12,8,16", 0.85 * (1 - seg(t, 3.0, 5.0)));
    // the scorched ground in front (rocks at Cothique's shore), lightening with the dawn
    const gk = 0.15 + 0.85 * dawn, gg = c.createLinearGradient(0, FY - 20 * B, 0, H);
    gg.addColorStop(0, `rgba(${Math.round(30 * gk)},${Math.round(22 * gk)},${Math.round(26 * gk)},0)`); gg.addColorStop(0.1, `rgb(${Math.round(36 * gk + 4)},${Math.round(26 * gk + 3)},${Math.round(30 * gk + 4)})`); gg.addColorStop(1, `rgb(${Math.round(16 * gk + 2)},${Math.round(12 * gk + 2)},${Math.round(14 * gk + 2)})`);
    c.fillStyle = gg; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10 * D) c.lineTo(x, FY + Math.sin(x / (60 * B)) * 6 * B + Math.sin(x / (21 * B)) * 3 * B - (seaView ? Math.max(0, 1 - Math.abs(x / W - 0.5) * 3) * 0 : 0)); c.lineTo(W, H); c.closePath(); c.fill();
    // the crater under the heart, its runes dying out once it bursts
    const ccx = cx, ccy = FY + (H - FY) * 0.35, crx = R * 2.4, cry = R * 0.5, rl = (1 - seg(t, 2.47, 3.2));
    c.fillStyle = `rgba(4,2,4,${0.75})`; c.beginPath(); c.ellipse(ccx, ccy, crx, cry, 0, 0, TAU); c.fill();
    c.strokeStyle = `rgba(${col},${0.6 * rl})`; c.lineWidth = 2 * B; c.beginPath(); c.ellipse(ccx, ccy, crx * 0.92, cry * 0.92, 0, 0, TAU); c.stroke();
    for (const rn of S.runes) { const x = ccx + Math.cos(rn.a) * crx * 0.8, y = ccy + Math.sin(rn.a) * cry * 0.8; c.strokeStyle = `rgba(${col},${0.8 * rl * (0.6 + 0.4 * Math.sin(idle * 4 + rn.a))})`; c.lineWidth = 1.6 * B; c.beginPath(); rn.pts.forEach(([a, b]: number[], i: number) => (i ? c.lineTo(x + a * 7 * B, y + b * 3 * B) : c.moveTo(x + a * 7 * B, y + b * 3 * B))); c.stroke(); }
    if (t < 2.47) {
      const held = seg(t, 2.06, 2.42), n = S.cracks.filter((k: any) => t >= k.at).length;
      const rgb = held > 0 ? `${Math.round(lerp(+col.split(",")[0], 255, held))},${Math.round(lerp(+col.split(",")[1], 250, held))},${Math.round(lerp(+col.split(",")[2], 240, held))}` : col;
      const bob = Math.sin(idle * 2) * 6 * B, oy = cy + bob, beatk = 0.85 + 0.15 * Math.sin(t * (6 + n * 2));
      blob(c, cx, oy, R * (2.6 + held * 1.2), rgb, (0.25 + n * 0.06) * beatk + held * 0.4);
      c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.ellipse(ccx, ccy, R * 0.9, R * 0.18, 0, 0, TAU); c.fill();   // its shadow in the crater
      // the orb: obsidian, a rim of light, veins of its god's colour throbbing inside
      const og = c.createRadialGradient(cx - R * 0.35, oy - R * 0.4, R * 0.1, cx, oy, R); og.addColorStop(0, "#3a2a36"); og.addColorStop(0.5, "#120a10"); og.addColorStop(1, "#050205");
      c.fillStyle = og; c.beginPath(); c.arc(cx, oy, R * (1 + held * 0.08), 0, TAU); c.fill();
      c.save(); c.beginPath(); c.arc(cx, oy, R, 0, TAU); c.clip(); c.globalCompositeOperation = "lighter";
      c.strokeStyle = `rgba(${rgb},${(0.35 + 0.25 * n / 7) * beatk})`; c.lineWidth = 2.2 * B; c.shadowColor = `rgba(${rgb},1)`; c.shadowBlur = 10 * B;
      for (const vn of S.veins) { c.beginPath(); vn.forEach(([a, b]: number[], i: number) => (i ? c.lineTo(cx + a * R, oy + b * R) : c.moveTo(cx + a * R, oy + b * R))); c.stroke(); }
      c.restore();
      c.save(); c.strokeStyle = `rgba(${rgb},.65)`; c.lineWidth = 2 * D; c.shadowColor = `rgba(${rgb},.9)`; c.shadowBlur = 20 * D; c.beginPath(); c.arc(cx, oy, R, 0, TAU); c.stroke(); c.restore();
      c.fillStyle = "rgba(255,255,255,.2)"; c.beginPath(); c.ellipse(cx - R * 0.38, oy - R * 0.42, R * 0.28, R * 0.14, -0.6, 0, TAU); c.fill();   // the glassy shine
      for (const k of S.cracks) { if (t < k.at) continue; const p = seg(t, k.at, k.at + 0.12), m = Math.max(1, Math.round(p * (k.pts.length - 1)));
        c.save(); c.globalCompositeOperation = "lighter";
        c.beginPath(); c.moveTo(cx, oy); c.lineTo(cx + Math.cos(k.a - 0.08) * W, oy + Math.sin(k.a - 0.08) * W); c.lineTo(cx + Math.cos(k.a + 0.08) * W, oy + Math.sin(k.a + 0.08) * W); c.closePath();
        c.fillStyle = `rgba(255,230,190,${0.06 + 0.1 * pulse(t, k.at + 0.05, 0.1) + held * 0.1})`; c.fill();
        c.strokeStyle = "rgba(255,245,220,.95)"; c.lineWidth = 2.2 * D; c.shadowColor = "rgba(255,220,160,1)"; c.shadowBlur = 14 * D; c.beginPath();
        for (let i = 0; i <= m; i++) { const [x, y] = k.pts[i]; i ? c.lineTo(cx + x, oy + y) : c.moveTo(cx + x, oy + y); } c.stroke(); c.restore(); }
      if (held > 0) dim(v, 0.25 * held, "255,250,240");
    }
    if (t >= 2.47 && !S.burst) { S.burst = true;
      for (let i = 0; i < 220; i++) { const a = S.r() * TAU, sp = (300 + S.r() * 1100) * D; S.shards.push({ x: cx + Math.cos(a) * R * 0.6, y: cy + Math.sin(a) * R * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200 * D, r: (3 + S.r() * 12) * D, life: 9, max: 9, col: S.r() < 0.4 ? col : "26,12,22", g: 1100, rot: S.r() * TAU, vr: (S.r() - 0.5) * 14, land: FY + (H - FY) * (0.05 + S.r() * 0.9) }); }
      for (let i = 0; i < 140; i++) S.ash.push({ x: S.r() * W, y: S.r() * H * 0.8, vx: (S.r() - 0.5) * 30 * D, vy: (20 + S.r() * 40) * D, r: (1 + S.r() * 2.5) * D, life: 3 + S.r() * 3, max: 6, col: "40,30,40", g: 0 }); }
    if (t >= 2.47) dim(v, pulse(t, 2.5, 0.09), "255,252,245");
    // the shards: they rain down, lie glinting on the ground, then melt into light rising into the dawn
    const melt = seg(t, 3.6, 5.6);
    stepP(v, S.shards, (c2, p, k) => {
      if (!p.kind && p.vy > 0 && p.y >= p.land!) { p.kind = 1; p.y = p.land!; p.vy = 0; p.g = 0; p.vx *= 0.2; p.drag = 7; p.vr = 0; }
      if (p.kind && melt > 0 && S.r() < 0.006 * melt) S.motes.push({ x: p.x, y: p.y, vx: (S.r() - 0.5) * 20 * D, vy: -(40 + S.r() * 60) * D, r: (1.5 + S.r() * 2) * D, life: 2, max: 2, col: "255,230,180", g: 0 });
      const a = p.kind ? (1 - melt) : 1; if (a <= 0) return;
      c2.save(); c2.translate(p.x, p.y); if (p.kind) c2.scale(1, 0.45); c2.rotate(p.rot!); const tw = p.kind ? 0.6 + 0.4 * Math.sin(idle * 6 + p.rot! * 9) : 1;
      c2.fillStyle = `rgba(${p.col},${a})`; poly(c2, [[-p.r, -p.r * 0.3], [p.r, 0], [-p.r * 0.2, p.r * 0.6]]); c2.fill();
      c2.strokeStyle = `rgba(255,240,220,${0.6 * tw * a * (0.3 + dawn)})`; c2.lineWidth = 1 * D; c2.stroke(); c2.restore(); });
    stepP(v, S.ash, (c2, p, k) => { c2.fillStyle = `rgba(${p.col},${0.6 * Math.min(1, k * 2)})`; c2.fillRect(p.x + Math.sin(p.life * 2) * 8 * D, p.y, p.r * 2, p.r); });
    c.globalCompositeOperation = "lighter"; stepP(v, S.motes, (c2, p, k) => blob(c2, p.x, p.y, p.r * 3, p.col, 0.6 * k)); c.globalCompositeOperation = "source-over";
    c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 3.3, 3.8) * 0.75); victoryText(v, 3.5);
  },
  sound(s) { s.drone(0, 2.5, 49); [0.55, 1.0, 1.35, 1.6, 1.8, 1.95, 2.06].forEach(x => s.crack(x)); s.whine(2.06, 0.38); s.boom(2.47); for (let i = 0; i < 16; i++) s.tone(2.6 + Math.random() * 1.0, 2500 + Math.random() * 3000, 2200, 0.06, "sine", 0.03); s.dawn(2.9); s.chime(3.5, 1568); },
});

/** Queek: the same sewer as his coming. The rats turn and flee back into the tunnels; a rumble, cracks race up the wall, and
 *  the arches come down — dressed blocks fall, tumble and pile until both mouths are sealed, dust boiling out and slowly
 *  settling. Silence; then the dwarfs' lanterns are lit one by one along the wall, and a rune of sealing glows on the rubble. */
const tunnel: Scene = {
  T: 6.2, hold: true, card: 4.0, html: victoryHtml,
  init(v) {
    const r = rng(101), { W, H } = v, B = Math.min(W / 1200, H / 750), FY = H * 0.5, aw = Math.min(W * 0.4, Math.max(W * 0.22, 250 * B));
    const arches = [W * 0.29, W * 0.71].map(x => ({ x, w: aw, h: Math.min(aw * 0.95, FY * 0.75) }));
    Object.assign(v.S, { r, B, FY, arches, dust: [] as P[] });
    const FUR = [[92, 80, 70], [70, 64, 58], [110, 96, 82], [58, 52, 50]];
    v.S.rats = [...Array(220)].map(() => ({ a: r() < 0.5 ? 0 : 1, x0: -0.2 + r() * 1.4, u0: 0.4 + r() * 0.7, sp: 0.5 + r() * 0.5, s: 7 + r() * 5, fur: FUR[Math.floor(r() * 4)], ph: r() * 9 }));
    // the blocks that come down from each arch and the wall over it, and where each comes to rest in the pile
    v.S.blocks = arches.flatMap((ar, ai) => [...Array(Math.max(30, Math.ceil(ar.h / (30 * B)) * 6))].map((_, i) => { const row = Math.floor(i / 6), col = i % 6;
      return { ai, x: ar.x + (col / 5 - 0.5) * ar.w * 0.95 + (r() - 0.5) * 20 * B, y0: FY - ar.h - (row + 0.5) * 40 * B - r() * 30 * B, at: 1.05 + r() * 0.9 + row * 0.08,
        w: (60 + r() * 50) * B, h: (34 + r() * 18) * B, rest: FY - (row * 0.8 + 0.5) * 38 * B - r() * 10 * B + Math.abs(col - 2.5) * 6 * B * (row / 4), rot: (r() - 0.5) * 0.5, vr: (r() - 0.5) * 5, seed: Math.floor(r() * 9999), y: 0, vy: 0, live: false, done: false }; }));
    v.S.cracks = arches.flatMap(ar => [...Array(4)].map(() => { let x = ar.x + (r() - 0.5) * ar.w, y = FY - ar.h; const pts = [[x, y]]; for (let i = 0; i < 7; i++) { x += (r() - 0.5) * 40 * B; y -= (15 + r() * 25) * B; pts.push([x, y]); } return pts; }));
    v.S.lamps = [0.06, 0.5, 0.94, 0.17, 0.83].map((x, i) => ({ x, at: 2.75 + i * 0.25 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, FY } = S, quake = seg(t, 0.9, 1.1) * (1 - seg(t, 2.1, 2.4));
    react(v, 0.85, 0.55 * (1 - seg(t, 3.5, 5)), 0.6 * quake);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); shakeCanvas(v, 0.5 * quake);
    const lampK = S.lamps.reduce((m: number, l: any) => m + seg(t, l.at, l.at + 0.3), 0) / S.lamps.length, warm = 0.35 + 0.65 * lampK;
    blockWall(c, W, FY, B, 1, [Math.round(60 + 50 * lampK), Math.round(64 + 36 * lampK), Math.round(58 + 16 * lampK)]);
    // the tunnel mouths, dark; cracks run up the wall over them as the vault gives
    for (const ar of S.arches) { const { x, w, h } = ar, top = FY - h, rr = w / 2;
      c.fillStyle = "rgba(2,3,2,1)"; c.beginPath(); c.moveTo(x - rr, FY); c.lineTo(x - rr, top + rr); c.arc(x, top + rr, rr, Math.PI, 0); c.lineTo(x + rr, FY); c.closePath(); c.fill();
      c.strokeStyle = `rgba(${Math.round(150 * warm)},${Math.round(150 * warm)},${Math.round(120 * warm)},.5)`; c.lineWidth = 9 * B; c.beginPath(); c.moveTo(x - rr - 5 * B, FY); c.lineTo(x - rr - 5 * B, top + rr); c.arc(x, top + rr, rr + 5 * B, Math.PI, 0); c.lineTo(x + rr + 5 * B, FY); c.stroke(); }
    const ck = seg(t, 0.9, 1.3); if (ck > 0) { c.strokeStyle = "rgba(0,0,0,.8)"; c.lineWidth = 2.5 * B; for (const cr of S.cracks) { const n = Math.max(1, Math.round(ck * (cr.length - 1))); c.beginPath(); cr.slice(0, n + 1).forEach(([x, y]: number[], i: number) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } }
    const sc = stoneFloor(c, W, H, FY, B, 1, FLOOR_SEWER);
    if (lampK > 0) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, FY + (H - FY) * 0.3, W * 0.6, "255,160,80", 0.14 * lampK); c.restore(); }
    // the rats turn and flee back into the dark, shrinking as they go
    for (const rt of S.rats) { const u = rt.u0 - rt.sp * t; if (u <= 0) continue; const ar = S.arches[rt.a], tx = ar.x, x = lerp(tx, rt.x0 * W, Math.pow(u, 1.2)), y = FY + (H - FY) * Math.pow(u, 1.5) * 1.05, sz = rt.s * B * lerp(0.4, 5, Math.pow(u, 1.6));
      c.save(); c.translate(x, y); c.scale(x > tx ? -1 : 1, 1); rat(c, sz, idle * 22 + rt.ph, rt.fur); c.restore(); }
    // the blocks come down, tumble, and pile against the mouths
    for (const bl of S.blocks) { if (t < bl.at) continue; if (!bl.live) { bl.live = true; bl.y = bl.y0; }
      if (!bl.done) { bl.vy += 2600 * B * v.dt; bl.y += bl.vy * v.dt; bl.rot += bl.vr * v.dt;
        if (bl.y >= bl.rest) { bl.y = bl.rest; if (bl.vy > 400 * B) { bl.vy *= -0.25; bl.vr *= 0.4; for (let i = 0; i < 4; i++) S.dust.push({ x: bl.x, y: bl.rest + bl.h * 0.4, vx: (S.r() - 0.5) * 300 * B, vy: -(30 + S.r() * 120) * B, r: (30 + S.r() * 50) * B, life: 2.4, max: 2.4, col: "140,130,110", g: -10, drag: 1.2 }); } else { bl.done = true; bl.rot = bl.rot % 0.4; } } }
      c.save(); c.translate(bl.x, bl.y); c.rotate(bl.rot); stoneBlock(c, bl.w, bl.h, [Math.round(70 * warm + 20), Math.round(72 * warm + 18), Math.round(62 * warm + 14)], bl.seed); c.restore(); }
    // the runes of sealing on the rubble once the lanterns are lit
    for (const [i, ar] of S.arches.entries()) dwarfRune(c, ar.x, FY - 60 * B, 46 * B, seg(t, 3.3 + i * 0.25, 3.8 + i * 0.25) * (0.85 + 0.15 * Math.sin(idle * 3 + i)), i);
    // the dust, filling the air and settling
    if (S.dust.length) soft(v, 4, sc => stepP(v, S.dust, (_c, p, k) => blob(sc, p.x, p.y, p.r * (2.2 - k), p.col, 0.3 * k)));   // soft dust needs no full resolution
    if (t > 1.2) { const d = seg(t, 1.2, 1.8) * (1 - seg(t, 2.2, 3.6)); dim(v, 0.55 * d, "70,64,54"); }
    // the lanterns, lit one by one along the wall
    for (const l of S.lamps) { const k = seg(t, l.at, l.at + 0.3); lantern(c, l.x * W, FY * 0.42, 22 * Math.max(B, 0.6), k, 0.85 + 0.15 * Math.sin(idle * 13 + l.x * 30)); }
    c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 3.8, 4.3) * 0.75); victoryText(v, 4.0);
  },
  sound(s) { s.skitter(0, 1.2, 120, 0.1); s.rumble(0.9, 1.8, 0.6); for (let i = 0; i < 14; i++) s.noise(1.05 + i * 0.09, 0.25, "lowpass", 700, 120, 0.35); for (let i = 0; i < 5; i++) s.chime(2.75 + i * 0.25, 660 * Math.pow(1.122, i)); s.chime(3.3, 990); s.dawn(3.6); },
};

/** Skarsnik defeated — Karak Eight Peaks reclaimed (user's call, 2026-12-10: the hold was damaged in places, not razed).
 *  Before dawn in the basin ringed by the eight peaks the East Gate still stands, but scarred: its pediment thrown down, a
 *  chunk torn out of a pillar, cracks through the lintel, the doorway shut with a greenskin barricade of planks and spikes;
 *  the ancestor statues stand headless or broken-armed, Death's Crossing holed, its parapet broken, rags and fires on it.
 *  The dwarfs raise Clan Angrund's banner over the gate and it unfurls in the first light. Then each wound is mended in
 *  turn: the barricade is torn down, the holes are closed with new stone, the statues' pieces fly back into place, the
 *  pediment and the torn chunk return, the cracks seal with a line of gold, light pours from the doorway, the braziers are
 *  lit along the bridge one by one and the runes wake. */
const EIGHT = [[0, 0.35], [0.06, 0.62], [0.12, 0.45], [0.19, 0.82], [0.26, 0.5], [0.33, 0.7], [0.4, 0.48], [0.47, 0.95], [0.53, 0.6], [0.6, 0.78], [0.67, 0.5], [0.74, 0.88], [0.8, 0.52], [0.87, 0.7], [0.93, 0.5], [1, 0.62]];
const STATUE_BROKEN = [["head", "hammer"], ["armR", "hammer"]];   // the left statue lost its head, the right its arm; both their hammers
const banner: Scene = {
  T: 6.4, hold: true, card: 4.1, html: victoryHtml,
  init(v) {
    const r = rng(113), { W, H } = v, B = Math.min(W / 1200, H / 750), port = W < H;
    const gb = H * (port ? 0.56 : 0.63), gw = Math.min(W * (port ? 0.36 : 0.22), H * 0.28), gh = gw * 0.95, u = gh * (port ? 0.85 : 1.0), sx = gw * (port ? 0.95 : 1.28);
    Object.assign(v.S, { r, B, gb, gw, gh, u, sx, dust: [] as P[], spark: [] as P[], smoke: [] as P[], planks: [] as P[] });
    v.S.statues = [-1, 1].map((side, si) => ({ x: W / 2 + side * sx, pieces: STATUE_PIECES.map((pc, i) => ({ pc, broken: STATUE_BROKEN[si].includes(pc.id), bx: side * u * (0.35 + r() * 0.35), by: -0.05 * u, brot: (r() - 0.5) * 3, at: 2.05 + si * 0.3 + i * 0.05, landed: false })) }));
    // the gate stands; only these pieces were knocked out of it: the pediment and a chunk of the left pillar
    v.S.gate = [["pillarL", -0.43, -0.48, 0.14, 0.96, 0], ["pillarR", 0.43, -0.48, 0.14, 0.96, 0], ["lintel", 0, -0.98, 1.0, 0.12, 0], ["chunk", -0.43, -0.7, 0.14, 0.2, 1], ["pediment", 0, -1.09, 0.7, 0.1, 1]]
      .map(([id, x, y, w, h, br], i) => ({ id, x, y, w, h, broken: !!br, bx: id === "chunk" ? -0.75 : 0.6, by: -0.05, brot: id === "chunk" ? 0.9 : -0.25, at: id === "chunk" ? 2.7 : 2.95, landed: false, i }));
    v.S.cracks = [[-0.43, -0.92, 0.6], [0.1, -0.98, 0.35], [0.43, -0.3, 0.45], [-0.25, -0.98, 0.3]].map(([x, y, l], i) => { let px = x, py = y; const pts = [[px, py]]; for (let q = 0; q < 6; q++) { px += (r() - 0.5) * 0.08; py += (l as number) / 6; pts.push([px, py]); } return { pts, at: 3.2 + i * 0.1 }; });
    v.S.rubble = [...Array(9)].map(() => ({ x: (r() - 0.5) * 1.4, w: 0.08 + r() * 0.08, h: 0.05 + r() * 0.04, rot: (r() - 0.5) * 0.8, seed: Math.floor(r() * 9999) }));
    v.S.gaps = [{ v: 0.32, x0: -0.75, x1: -0.2, at: 1.6 }, { v: 0.62, x0: 0.15, x1: 0.7, at: 1.85 }];   // holes in the bridge, not the whole width
    v.S.rails = [{ side: -1, v0: 0.45, v1: 0.6, at: 1.75 }, { side: 1, v0: 0.2, v1: 0.33, at: 1.95 }];   // missing stretches of parapet
    v.S.braziers = [0.92, 0.72, 0.5, 0.3, 0.13].map((vv, i) => ({ v: vv, at: 3.0 + i * 0.17, fallen: i === 1 || i === 3 }));
    v.S.totems = [-0.42, 0.42].map((x, i) => ({ x, at: 1.2 + i * 0.15, dir: i % 2 ? 1 : -1 }));
    v.S.fires = [...Array(5)].map(() => ({ x: (r() - 0.5) * 1.4, v: 0.15 + r() * 0.75, ph: r() * 9 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, gb, gw, gh, u } = S, cx = W / 2;
    react(v, 0.85 * (1 - seg(t, 3, 5)), 0.55 * (1 - seg(t, 2.5, 4.5)), 0.15 * pulse(t, 0.85, 0.1));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    const dawn = io(seg(t, 0.6, 4.4)), lk = 0.25 + 0.75 * dawn, SC = [Math.round(118 * lk + 10), Math.round(108 * lk + 9), Math.round(104 * lk + 12)];
    const stone = (k: number) => `rgb(${Math.round(Math.min(255, SC[0] * k))},${Math.round(Math.min(255, SC[1] * k))},${Math.round(Math.min(255, SC[2] * k))})`;
    const lit = (at: number, d = 0.55) => oc(seg(t, at, at + d));
    const puff = (x: number, y: number, n: number) => { for (let q = 0; q < n; q++) S.dust.push({ x, y, vx: (S.r() - 0.5) * 180 * B, vy: -(20 + S.r() * 60) * B, r: (10 + S.r() * 18) * B, life: 1.2, max: 1.2, col: "190,180,160", g: -10, drag: 1.5 }); };
    dawnSky(v, Math.max(0.03, dawn), null);
    mountains(c, W, gb + gh * 0.15, H * 0.5, EIGHT, `rgb(${Math.round(lerp(14, 78, dawn))},${Math.round(lerp(12, 62, dawn))},${Math.round(lerp(20, 82, dawn))})`, `rgba(255,${Math.round(lerp(210, 228, dawn))},${Math.round(lerp(220, 185, dawn))},${0.3 + 0.6 * dawn})`, 1);
    // the mountainside the gate is cut into
    const rock = (k: number) => `rgb(${Math.round(lerp(10, 56, dawn) * k)},${Math.round(lerp(9, 46, dawn) * k)},${Math.round(lerp(12, 50, dawn) * k)})`;
    c.fillStyle = rock(1); polyPath(c, [[cx - gw * 2.0, gb + gh * 0.2], [cx - gw * 1.75, gb - gh * 0.75], [cx - gw * 1.05, gb - gh * 1.15], [cx - gw * 0.4, gb - gh * 1.3], [cx + gw * 0.45, gb - gh * 1.27], [cx + gw * 1.1, gb - gh * 1.12], [cx + gw * 1.8, gb - gh * 0.72], [cx + gw * 2.0, gb + gh * 0.2]]); c.fill();
    c.strokeStyle = `rgba(255,205,140,${0.5 * dawn})`; c.lineWidth = 2 * B; c.beginPath(); c.moveTo(cx - gw * 1.75, gb - gh * 0.75); c.lineTo(cx - gw * 1.05, gb - gh * 1.15); c.lineTo(cx - gw * 0.4, gb - gh * 1.3); c.lineTo(cx + gw * 0.45, gb - gh * 1.27); c.lineTo(cx + gw * 1.1, gb - gh * 1.12); c.lineTo(cx + gw * 1.8, gb - gh * 0.72); c.stroke();
    c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 1.5 * B; for (let k = 1; k < 4; k++) { const y = gb - gh * 0.3 * k; c.beginPath(); c.moveTo(cx - gw * (1.85 - k * 0.2), y); c.lineTo(cx + gw * (1.85 - k * 0.2), y); c.stroke(); }
    c.fillStyle = rock(0.7); c.fillRect(cx - gw * 2.0, gb - gh * 0.04, gw * 4.0, gh * 0.1);
    // the statues: standing, but the broken pieces lie at their feet until they fly back
    for (const st of S.statues) for (const p of st.pieces) {
      const e = p.broken ? lit(p.at) : 1;
      if (p.broken && e >= 1 && !p.landed) { p.landed = true; puff(st.x + p.pc.x * u, gb + p.pc.y * u, 6); }
      const x = st.x + lerp(p.bx, p.pc.x * u, e), y = gb + lerp(p.by, p.pc.y * u, e) - Math.sin(Math.PI * e) * 0.3 * u * (p.broken ? 1 : 0), rot = lerp(p.broken ? p.brot : 0, 0, e);
      c.save(); c.translate(x, y); c.rotate(rot); p.pc.draw(c, u, stone); c.restore();
    }
    // the gate: standing, the doorway barricaded, until it is mended and light pours out
    const doorK = lit(3.2, 0.6), barK = seg(t, 1.35, 1.5);
    c.fillStyle = "rgb(4,3,4)"; c.beginPath(); const dw = gw * 0.6, dh = gh * 0.8; c.moveTo(cx - dw / 2, gb); c.lineTo(cx - dw / 2, gb - dh + dw / 2); c.arc(cx, gb - dh + dw / 2, dw / 2, Math.PI, 0); c.lineTo(cx + dw / 2, gb); c.closePath(); c.fill();
    if (doorK > 0) { c.save(); c.clip(); c.globalCompositeOperation = "lighter"; glow(c, cx, gb - dh * 0.4, dh, "255,190,100", 0.95 * doorK); c.restore(); c.save(); c.globalCompositeOperation = "lighter"; glow(c, cx, gb, dw * 2.4, "255,170,80", 0.35 * doorK); c.restore(); }
    if (barK < 1) {   // the greenskin barricade: crude planks nailed across, spikes along the top
      c.save(); c.globalAlpha = 1 - barK; const pw = dw * 1.05, wood = (k: number) => `rgb(${Math.round(70 * k * lk + 10)},${Math.round(46 * k * lk + 8)},${Math.round(26 * k * lk + 6)})`;
      for (let q = 0; q < 4; q++) { const y = gb - dh * (0.15 + q * 0.2); c.save(); c.translate(cx, y); c.rotate((q % 2 ? -1 : 1) * 0.12); c.fillStyle = wood(1 - q * 0.1); c.fillRect(-pw / 2, -dh * 0.06, pw, dh * 0.12); c.fillStyle = "rgba(0,0,0,.4)"; c.fillRect(-pw / 2, dh * 0.03, pw, dh * 0.03); c.restore(); }
      c.fillStyle = wood(0.8); for (let q = 0; q < 6; q++) { const x = cx - pw / 2 + (q + 0.5) * pw / 6; c.beginPath(); c.moveTo(x - dw * 0.04, gb - dh * 0.78); c.lineTo(x, gb - dh * 0.95); c.lineTo(x + dw * 0.04, gb - dh * 0.78); c.closePath(); c.fill(); }
      c.restore();
      if (t > 1.35 && !S.torn) { S.torn = true; for (let q = 0; q < 6; q++) S.planks.push({ x: cx + (S.r() - 0.5) * dw, y: gb - dh * (0.15 + q * 0.13), vx: (S.r() - 0.5) * 500 * B, vy: -(150 + S.r() * 250) * B, r: dw * 0.5, life: 1.6, max: 1.6, col: "70,46,26", g: 1500, rot: S.r() * TAU, vr: (S.r() - 0.5) * 10 }); }
    }
    for (const g of S.gate) {
      const e = g.broken ? lit(g.at, 0.6) : 1;
      if (g.broken && e < 1 && g.id === "chunk") { c.fillStyle = "rgba(6,5,6,.95)"; polyPath(c, [[cx + (g.x - g.w * 0.6) * gw, gb + (g.y - g.h * 0.5) * gh], [cx + (g.x + g.w * 0.55) * gw, gb + (g.y - g.h * 0.4) * gh], [cx + (g.x + g.w * 0.5) * gw, gb + (g.y + g.h * 0.55) * gh], [cx + (g.x - g.w * 0.5) * gw, gb + (g.y + g.h * 0.45) * gh]]); c.fill(); }   // the wound left by the chunk
      if (g.broken && e >= 1 && !g.landed) { g.landed = true; puff(cx + g.x * gw, gb + g.y * gh, 8); }
      const x = cx + lerp(g.bx * gw, g.x * gw, e), y = gb + lerp(g.by * gh, g.y * gh, e) - Math.sin(Math.PI * e) * 0.25 * gh * (g.broken ? 1 : 0), rot = lerp(g.broken ? g.brot : 0, 0, e);
      if (g.id === "chunk" && !g.broken) continue;
      c.save(); c.translate(x, y); c.rotate(rot); stoneBlock(c, g.w * gw, g.h * gh, SC, 7 + g.i * 100);
      if (g.id === "lintel") { const rk = lit(3.5, 0.5); for (let q = 0; q < 5; q++) dwarfRune(c, (q / 4 - 0.5) * g.w * gw * 0.8, 0, g.h * gh * 0.7, rk * (0.8 + 0.2 * Math.sin(idle * 3 + q)), q); }
      c.restore();
      if (g.id === "pillarL") { const ch = S.gate.find((q: any) => q.id === "chunk"); if (ch.broken && lit(ch.at, 0.6) < 1) { c.fillStyle = "rgba(6,5,6,.95)"; polyPath(c, [[cx + (ch.x - ch.w * 0.6) * gw, gb + (ch.y - ch.h * 0.5) * gh], [cx + (ch.x + ch.w * 0.55) * gw, gb + (ch.y - ch.h * 0.4) * gh], [cx + (ch.x + ch.w * 0.5) * gw, gb + (ch.y + ch.h * 0.55) * gh], [cx + (ch.x - ch.w * 0.5) * gw, gb + (ch.y + ch.h * 0.45) * gh]]); c.fill(); } }
    }
    // cracks through the stone, sealing with a line of gold
    for (const cr of S.cracks) { const k = seg(t, cr.at, cr.at + 0.35); if (k >= 1 && t > cr.at + 1.2) continue;
      const pts = cr.pts.map(([x, y]: number[]) => [cx + x * gw, gb + y * gh]);
      if (k < 1) { c.strokeStyle = `rgba(8,6,6,${0.9 * (1 - k)})`; c.lineWidth = 2.2 * B; c.beginPath(); pts.forEach(([x, y]: number[], i: number) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
      const gk = pulse(t, cr.at + 0.3, 0.25); if (gk > 0.02) { c.save(); c.strokeStyle = `rgba(255,210,120,${gk})`; c.lineWidth = 2 * B; c.shadowColor = "rgba(255,190,80,1)"; c.shadowBlur = 10 * B; c.beginPath(); pts.forEach(([x, y]: number[], i: number) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore(); } }
    // a little rubble fallen at the gate's foot, cleared away
    const clear = 1 - seg(t, 2.6, 3.1);
    for (const rb of S.rubble) { if (clear <= 0) break; c.save(); c.globalAlpha = clear; c.translate(cx + rb.x * gw, gb - rb.h * gh * 0.4); c.rotate(rb.rot); stoneBlock(c, rb.w * gw, rb.h * gh, SC, rb.seed); c.restore(); }
    stepP(v, S.planks, (c2, p, k) => { c2.save(); c2.translate(p.x, p.y); c2.rotate(p.rot!); c2.globalAlpha = Math.min(1, k * 2); c2.fillStyle = `rgb(${Math.round(70 * lk + 10)},${Math.round(46 * lk + 8)},${Math.round(26 * lk + 6)})`; c2.fillRect(-p.r / 2, -p.r * 0.06, p.r, p.r * 0.12); c2.restore(); });
    for (const d of [-1, 1]) { const k = lit(3.4, 0.6); if (k <= 0) continue; c.save(); c.translate(cx + d * gw * 0.43, gb - gh * 0.86); angrundBanner(c, gw * 0.26, gw * 0.33, k, idle + d, lk); c.restore(); }
    // greenskin rags hung on the gate, thrown down
    for (const tm of S.totems) { const k = seg(t, tm.at, tm.at + 0.4); if (k >= 1) continue; c.save(); c.globalAlpha = 1 - k; c.translate(cx + tm.x * gw, gb - gh * 0.1); c.rotate(tm.dir * k * k * 1.4); warBanner(c, 0, 0, gh * 0.55, idle * 2 + tm.x * 9, "rgb(14,8,6)", `rgba(255,120,60,${0.5 * (1 - dawn)})`); c.restore(); }
    // the chasm and Death's Crossing, holed in two places and its parapet broken, mended in turn
    const yv = (vv: number) => gb + (H - gb) * Math.pow(vv, 1.25), hwv = (vv: number) => lerp(gw * 0.55, W * 0.46, vv);
    const chg = c.createLinearGradient(0, gb, 0, H); chg.addColorStop(0, `rgba(${Math.round(30 * lk)},${Math.round(26 * lk)},${Math.round(34 * lk)},1)`); chg.addColorStop(1, "rgba(2,2,4,1)"); c.fillStyle = chg; c.fillRect(0, gb + gh * 0.06, W, H);
    glow(c, cx * 0.5, H * 0.9, W * 0.3, "200,190,210", 0.12 * dawn); glow(c, cx * 1.5, H * 0.85, W * 0.3, "200,190,210", 0.12 * dawn);
    c.fillStyle = stone(0.85); polyPath(c, [[cx - hwv(0), yv(0)], [cx + hwv(0), yv(0)], [cx + hwv(1.05), yv(1.05)], [cx - hwv(1.05), yv(1.05)]]); c.fill();
    c.strokeStyle = "rgba(0,0,0,.3)"; c.lineWidth = 1.2 * B; for (let k = 1; k < 12; k++) { const vv = k / 12; c.beginPath(); c.moveTo(cx - hwv(vv), yv(vv)); c.lineTo(cx + hwv(vv), yv(vv)); c.stroke(); }
    for (const gp of S.gaps) { const v0 = gp.v - 0.04, v1 = gp.v + 0.04, k = lit(gp.at, 0.5), q = [[cx + gp.x0 * hwv(v0), yv(v0)], [cx + gp.x1 * hwv(v0), yv(v0)], [cx + gp.x1 * 1.05 * hwv(v1), yv(v1)], [cx + gp.x0 * 1.05 * hwv(v1), yv(v1)]];
      c.fillStyle = "rgb(3,2,4)"; polyPath(c, q); c.fill();
      if (k > 0) { c.save(); c.globalAlpha = k; c.translate(0, (1 - k) * 40 * B); c.fillStyle = stone(1.05); polyPath(c, q); c.fill(); c.strokeStyle = "rgba(255,240,210,.3)"; c.lineWidth = 1.5 * B; c.stroke(); c.restore();
        if (k >= 1 && !gp.landed) { gp.landed = true; puff(cx + (gp.x0 + gp.x1) / 2 * hwv(gp.v), yv(gp.v), 10); } } }
    for (const d of [-1, 1]) { c.strokeStyle = stone(1.1); c.lineWidth = Math.max(2, 10 * B); c.beginPath(); let pen = false;
      for (let k = 0; k <= 40; k++) { const vv = k / 40 * 1.05, rail = S.rails.find((rl: any) => rl.side === d && vv > rl.v0 && vv < rl.v1), missing = rail && lit(rail.at, 0.4) < 1;
        const x = cx + d * hwv(vv), y = yv(vv) - 8 * B * (0.3 + vv); if (missing) { pen = false; continue; } pen ? c.lineTo(x, y) : c.moveTo(x, y); pen = true; } c.stroke(); }
    for (const rl of S.rails) { const k = lit(rl.at, 0.4); if (k <= 0 || k >= 1) continue; c.save(); c.globalAlpha = k; c.strokeStyle = stone(1.25); c.lineWidth = Math.max(2, 10 * B); c.beginPath();
      for (let q = 0; q <= 8; q++) { const vv = lerp(rl.v0, rl.v1, q / 8), x = cx + rl.side * hwv(vv), y = yv(vv) - 8 * B * (0.3 + vv) - (1 - k) * 30 * B; q ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.restore(); }
    // braziers along the parapets: two knocked over and set up again, then all lit one by one toward the gate
    for (const br of S.braziers) for (const d of [-1, 1]) { const x = cx + d * hwv(br.v), y = yv(br.v) - 10 * B * (0.3 + br.v), s = (6 + 20 * br.v) * Math.max(B, 0.5), k = lit(br.at, 0.3), up = br.fallen && d < 0 ? lit(2.4, 0.4) : 1;
      c.save(); c.translate(x, y); c.rotate((1 - up) * 1.4);
      c.fillStyle = "#1a1612"; c.fillRect(-s * 0.12, -s * 0.9, s * 0.24, s * 0.9); c.beginPath(); c.moveTo(-s * 0.55, -s * 0.9); c.lineTo(s * 0.55, -s * 0.9); c.lineTo(s * 0.35, -s * 1.25); c.lineTo(-s * 0.35, -s * 1.25); c.closePath(); c.fill(); c.restore();
      if (k > 0) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y - s * 1.4, s * 5, "255,170,80", 0.35 * k); flameTongue(c, x, y - s * 1.2, s * 0.35, s * 1.3 * (0.8 + 0.2 * Math.sin(idle * 9 + br.v * 20 + d)), Math.sin(idle * 7 + d) * s * 0.2, 30, k); c.restore(); } }
    // fires left burning on the bridge, dying as the hold is mended
    const fk = 1 - seg(t, 1.0, 3.0);
    if (fk > 0) { c.save(); c.globalCompositeOperation = "lighter"; for (const f of S.fires) { const x = cx + f.x * hwv(f.v), y = yv(f.v), s = (8 + 20 * f.v) * Math.max(B, 0.5); flameTongue(c, x, y, s * 0.5, s * 2 * (0.8 + 0.2 * Math.sin(idle * 8 + f.ph)), Math.sin(idle * 6 + f.ph) * s * 0.3, 22, fk); glow(c, x, y, s * 3, "255,120,40", 0.25 * fk); } c.restore();
      if (S.r() < 0.3 * fk) { const f = S.fires[Math.floor(S.r() * S.fires.length)]; S.smoke.push({ x: cx + f.x * hwv(f.v), y: yv(f.v) - 20 * B, vx: 10 * B, vy: -(30 + S.r() * 30) * B, r: (16 + S.r() * 20) * B, life: 2.5, max: 2.5, col: "", g: 0 }); } }
    stepP(v, S.smoke, (c2, p, k) => blob(c2, p.x, p.y, p.r * (2 - k), "30,26,30", 0.35 * k));
    stepP(v, S.dust, (c2, p, k) => blob(c2, p.x, p.y, p.r * (2 - k), p.col, 0.35 * k));
    // Clan Angrund's banner raised over the gate, unfurling in the first light; it stands on the pediment once that is back
    const ped = S.gate.find((q: any) => q.id === "pediment"), pedK = lit(ped.at, 0.6), plant = oc(seg(t, 0.5, 0.9)), unf = oc(seg(t, 0.85, 1.7)), poleBase = lerp(gb - gh * 1.04, gb - gh * 1.14, pedK), poleH = gw * 0.72 * plant;
    if (plant > 0) {
      const pg = c.createLinearGradient(cx - 3 * B, 0, cx + 3 * B, 0); pg.addColorStop(0, "#5a4220"); pg.addColorStop(0.5, "#c8a060"); pg.addColorStop(1, "#5a4220"); c.fillStyle = pg; c.fillRect(cx - 3 * Math.max(B, 0.6), poleBase - poleH, 6 * Math.max(B, 0.6), poleH);
      c.save(); c.translate(cx, poleBase - poleH + gw * 0.05); angrundBanner(c, gw * 0.54, gw * 0.64, unf, idle, lk); c.restore();
      if (unf >= 1 && !S.burst) { S.burst = true; for (let i = 0; i < 70; i++) { const a = S.r() * TAU, sp = (100 + S.r() * 320) * B; S.spark.push({ x: cx, y: poleBase - poleH + gw * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 * B, r: (1.5 + S.r() * 2.5) * B, life: 1.6, max: 1.6, col: "255,230,160", g: 120 }); } }
    }
    c.globalCompositeOperation = "lighter"; stepP(v, S.spark, (c2, p, k) => { c2.fillStyle = `rgba(${p.col},${k})`; c2.beginPath(); c2.arc(p.x, p.y, p.r, 0, TAU); c2.fill(); }); c.globalCompositeOperation = "source-over";
    c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 3.9, 4.4) * 0.75); victoryText(v, 4.1);
  },
  sound(s) { s.wind(0, 2, 0.15); s.fire(0, 2.4); s.horn(0.55, 1.8, 98); s.clank(0.88); s.thud(0.88, 0.5); s.whoosh(0.9, 0.8, 0.3);
    s.tone(1.25, 300, 90, 0.3, "square", 0.04); s.noise(1.38, 0.4, "bandpass", 900, 400, 0.3, 0.01); s.tone(1.4, 300, 90, 0.3, "square", 0.04);   // rags thrown down, the barricade torn out
    for (const x of [2.1, 2.35]) s.thud(x, 0.5); for (let i = 0; i < 14; i++) s.clank(1.6 + i * 0.1 + Math.random() * 0.04); for (const x of [2.7, 2.95]) s.thud(x, 0.6);
    for (let i = 0; i < 4; i++) s.chime(3.25 + i * 0.1, 1318); for (let i = 0; i < 5; i++) s.chime(3.0 + i * 0.17, 523 * Math.pow(1.122, i)); s.dawn(2.8); s.chime(4.1, 1046); },
};

/** Asvar Blacksail: night on a heavy sea after the battle. His longships burn — fire running up the striped sails, smoke in
 *  black columns — and one by one they list, lift their dragon prows and slide under, a burst of spray and bubbles where
 *  each went down. Morning comes up over the sea; planks and shields drift on the swell and the last smoke blows away. */
const sinking: Scene = {
  T: 6.0, hold: true, card: 3.6, html: victoryHtml,
  init(v) {
    const r = rng(127), { W, H } = v, B = Math.min(W / 1200, H / 750), hz = H * 0.6;
    Object.assign(v.S, { r, B, hz, fire: [] as P[], smoke: [] as P[], spray: [] as P[] });
    v.S.ships = [...Array(5)].map((_, i) => ({ x: (0.12 + i * 0.19 + (r() - 0.5) * 0.05), z: 0.3 + r() * 0.55, at: 0.6 + i * 0.32 + r() * 0.2, dir: r() < 0.5 ? -1 : 1, ph: r() * 9, down: false })).sort((a, b) => a.z - b.z);
    v.S.debris = [...Array(26)].map(() => ({ x: r(), z: 0.15 + r() * 0.8, k: Math.floor(r() * 3), a: (r() - 0.5) * 1.2, ph: r() * 9 }));
  },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, { B, hz } = S, dawn = io(seg(t, 2.2, 4.4));
    react(v, 0.85 * (1 - seg(t, 3, 5)), 0.5 * (1 - seg(t, 2.5, 4.5)), 0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    dawnSky(v, Math.max(0.02, dawn), hz);
    dim(v, 0.6 * (1 - dawn), "4,4,10");
    const yAt = (z: number) => hz + (H - hz) * Math.pow(z, 1.3) * 0.95, ampAt = (z: number) => (3 + 34 * z) * B, lenAt = (z: number) => (40 + 160 * z) * B;
    const water = (x: number, z: number) => yAt(z) + Math.sin(x / lenAt(z) + idle * (1 + z)) * ampAt(z) * 0.8;
    // the wreckage drifting on the swell (more of it once the ships are gone)
    for (const db of S.debris) { const vis = seg(t, 1.6, 3.0); if (vis <= 0) continue; const x = db.x * W + Math.sin(idle * 0.3 + db.ph) * 20 * B, y = water(x, db.z), sz = (8 + 26 * db.z) * B;
      c.save(); c.translate(x, y); c.rotate(db.a + Math.sin(idle + db.ph) * 0.1); c.globalAlpha = vis; const lk = 0.3 + 0.7 * dawn;
      if (db.k === 1) { c.fillStyle = `rgb(${Math.round(120 * lk)},${Math.round(30 * lk)},${Math.round(20 * lk)})`; c.beginPath(); c.ellipse(0, 0, sz, sz * 0.32, 0, 0, TAU); c.fill(); c.fillStyle = `rgba(200,190,160,${0.7 * lk})`; c.beginPath(); c.ellipse(0, -sz * 0.05, sz * 0.25, sz * 0.09, 0, 0, TAU); c.fill(); }
      else { c.fillStyle = `rgb(${Math.round(80 * lk)},${Math.round(56 * lk)},${Math.round(36 * lk)})`; c.fillRect(-sz * (db.k ? 1.6 : 1), -sz * 0.12, sz * (db.k ? 3.2 : 2), sz * 0.24); }
      c.restore(); }
    // the ships: burning, then listing, lifting the prow and sliding under
    for (const sh of S.ships) {
      const x = sh.x * W, k = seg(t, sh.at, sh.at + 1.4), s = (40 + 170 * Math.pow(sh.z, 1.3)) * Math.max(B, 0.5), y0 = water(x, sh.z), sinkY = k * k * s * 1.4, tilt = sh.dir * (0.05 + k * 0.6);
      if (k >= 1) { if (!sh.down) { sh.down = true; } continue; }
      c.save(); c.beginPath(); c.rect(0, 0, W, y0 + s * 0.04); c.clip();   // nothing below the waterline
      c.translate(x, y0 + sinkY); c.rotate(tilt); longship(c, s, idle * 1.3 + sh.ph, 0, seg(t, 0.2, sh.at + 0.8)); c.restore();
      // fire along the sail and the hull, smoke pouring up
      const fireK = (1 - k) * seg(t, 0, 0.4);
      if (fireK > 0 && S.r() < 0.8) S.fire.push({ x: x + (S.r() - 0.5) * s * 1.2, y: y0 + sinkY - s * (0.2 + S.r() * 1.2), vx: (S.r() - 0.5) * 30 * B, vy: -(60 + S.r() * 90) * B, r: (8 + S.r() * 16) * B * (0.5 + sh.z), life: 0.9, max: 0.9, col: "", g: 0 });
      if (S.r() < 0.5) S.smoke.push({ x: x + (S.r() - 0.5) * s * 0.6, y: y0 + sinkY - s * 1.4, vx: (12 + S.r() * 20) * B, vy: -(40 + S.r() * 50) * B, r: (24 + S.r() * 30) * B * (0.6 + sh.z), life: 3.2, max: 3.2, col: "", g: 0 });
      if (k > 0.55 && S.r() < 0.7) S.spray.push({ x: x + (S.r() - 0.5) * s * 0.8, y: y0, vx: (S.r() - 0.5) * 120 * B, vy: -(80 + S.r() * 220) * B, r: (2 + S.r() * 4) * B, life: 0.9, max: 0.9, col: "220,230,240", g: 900 });
    }
    // the swell in front of everything, and the bubbles where ships went down
    for (const sh of S.ships) if (sh.down) { const x = sh.x * W, y = water(x, sh.z), e = seg(t, sh.at + 1.4, sh.at + 3.5); if (e < 1) for (let q = 0; q < 6; q++) { const ph = (idle * 1.5 + q * 0.17) % 1; c.strokeStyle = `rgba(220,230,240,${0.5 * (1 - e) * (1 - ph)})`; c.lineWidth = 1 * D; c.beginPath(); c.ellipse(x + Math.sin(q * 2.1) * 20 * B, y, (4 + 20 * ph) * B, (1.5 + 6 * ph) * B, 0, 0, TAU); c.stroke(); } }
    c.globalCompositeOperation = "lighter"; stepP(v, S.fire, (c2, p, k) => blob(c2, p.x, p.y, p.r * (1.8 - k), k > 0.55 ? "255,170,60" : "200,70,30", 0.55 * k)); c.globalCompositeOperation = "source-over";
    stepP(v, S.smoke, (c2, p, k) => blob(c2, p.x, p.y, p.r * (2.4 - k * 1.2), `${Math.round(20 + 60 * dawn)},${Math.round(18 + 50 * dawn)},${Math.round(22 + 50 * dawn)}`, 0.4 * k));
    stepP(v, S.spray, (c2, p, k) => { c2.fillStyle = `rgba(${p.col},${0.8 * k})`; c2.beginPath(); c2.arc(p.x, p.y, p.r, 0, TAU); c2.fill(); });
    c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 3.4, 3.9) * 0.75); victoryText(v, 3.6);
  },
  sound(s) { s.fire(0.1, 2.6); s.tone(0.4, 70, 40, 2.4, "sawtooth", 0.05, 0.6); for (let i = 0; i < 5; i++) { s.noise(1.5 + i * 0.35, 0.9, "lowpass", 900, 200, 0.25, 0.05); s.tone(1.6 + i * 0.35, 140, 50, 0.8, "sine", 0.06); } s.wind(1.6, 3, 0.18); s.dawn(2.6); s.chime(3.6, 1318); },
};

/** The dragon tamed: the high peaks of Caledor at a golden dawn. The dragon's neck arches down from the crag, embers circling
 *  it and tightening into a ring; the great head lowers in a bow, the fire in its eye softening, smoke curling from its jaws. */
const bow: Scene = {
  T: 5.8, hold: true, card: 3.2, html: victoryHtml,
  init(v) { const r = rng(131); v.S.orb = [...Array(160)].map(() => ({ a: r() * TAU, r: 0.6 + r() * 0.6, s: (1.5 + r() * 2.5), sp: 1 + r() * 1.5 })); v.S.B = Math.min(v.W / 1200, v.H / 750); },
  frame(v) {
    const { c, W, H, D, t } = v, S = v.S, idle = t + v.idle, warm = io(seg(t, 1.6, 4.0)), B = S.B;
    react(v, 0.7 * (1 - seg(t, 3, 5)), 0.5 * (1 - seg(t, 2.4, 4.4)), 0.2 * pulse(t, 0.3, 0.2));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    dawnSky(v, 0.15 + 0.85 * warm, null);
    mountains(c, W, H * 0.66, H * 0.42, [[0, 0.3], [0.1, 0.6], [0.2, 0.45], [0.3, 0.85], [0.4, 0.5], [0.5, 0.7], [0.62, 0.4], [0.75, 0.9], [0.85, 0.55], [1, 0.7]], `rgb(${Math.round(lerp(30, 110, warm))},${Math.round(lerp(18, 70, warm))},${Math.round(lerp(26, 80, warm))})`, `rgba(255,220,170,${0.3 + 0.6 * warm})`, 1);
    crag(c, [[0.45, 0.62], [0.55, 0.55], [0.65, 0.5], [0.78, 0.46], [0.9, 0.5], [1, 0.48]], W, H, `rgb(${Math.round(lerp(14, 50, warm))},${Math.round(lerp(10, 32, warm))},${Math.round(lerp(12, 34, warm))})`, `rgba(255,200,140,${0.4 + 0.5 * warm})`);
    crag(c, [[0, 0.86], [0.15, 0.82], [0.3, 0.88], [0.45, 0.9], [0.6, 0.94], [1, 0.96]], W, H, `rgb(${Math.round(lerp(8, 34, warm))},${Math.round(lerp(6, 24, warm))},${Math.round(lerp(8, 26, warm))})`, `rgba(255,190,130,${0.3 + 0.4 * warm})`);
    // embers circling, tightening into a ring
    const R = Math.min(W, H) * lerp(0.6, 0.28, io(seg(t, 0, 1.6))); c.globalCompositeOperation = "lighter";
    for (const o of S.orb) { const a = o.a + idle * o.sp * 0.6, rr = R * o.r; c.fillStyle = `rgba(255,${160 + 60 * warm},80,${0.8 * (1 - 0.5 * warm)})`; c.beginPath(); c.arc(W / 2 + Math.cos(a) * rr, H * 0.5 + Math.sin(a) * rr * 0.55, o.s * D, 0, TAU); c.fill(); }
    c.globalCompositeOperation = "source-over";
    // the head lowers in a bow, the fire in its eye softening
    const k = io(seg(t, 1.1, 2.6)), hs = Math.min(W * 0.5, H * 0.7), hx = lerp(W * 1.0, W * 0.74, k), hy = lerp(-hs * 0.3, H * 0.4, k), rot = lerp(0.3, -0.38, k);   // from head held high to the snout lowered: a bow
    c.save(); c.translate(hx, hy); c.rotate(rot); dragonHead(c, hs, 0.08 * (1 - k) + 0.04, lerp(1, 0.45, warm), idle * 1.2); c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0); cardBand(v, seg(t, 3.0, 3.5) * 0.75); victoryText(v, 3.2);
  },
  sound(s) { s.roar(0, 1.4, 0.3); s.fire(0, 1.2); s.whoosh(1.2, 1.2, 0.35); s.thud(2.55, 0.6); s.dawn(2.6); s.chime(3.2, 1046); },
};

// ================================================================ engine

export const ENTRANCES: Record<string, Scene> = { rats, waagh, axe, mist: wine(false), "mist-chained": wine(true), plague, warpfire, sails, wings };
export const DEFEATS: Record<string, Scene> = { shatter: shatter(false), "shatter-sea": shatter(true), tunnel, banner, sinking, bow };

export interface PlayOpts { seek?: number; freeze?: boolean; onEnd?: () => void }
/** Plays a scene over everything (#cutin, so the campaign clock waits). seek/freeze are for screenshots in development. */
export function play(scene: Scene, d: any, opts: PlayOpts = {}) {
  document.getElementById("cutin")?.remove();
  const o = document.createElement("div"); o.id = "cutin"; o.className = `bfx${scene.hold ? " v" : ""}`;
  o.innerHTML = `<canvas aria-hidden="true"></canvas>${scene.html(d)}<span class="bf-skip">누르면 넘어갑니다</span>${scene.hold ? `<span class="bf-hint">누르면 닫힙니다</span>` : ""}`;
  document.body.appendChild(o);
  const cv = o.querySelector("canvas")!, c = cv.getContext("2d")!, G = document.getElementById("camp");
  const v: V = { c, W: 0, H: 0, D: 1, t: 0, dt: 1 / 60, idle: 0, G, o, S: {}, q: s => o.querySelector<HTMLElement>(s) };
  // the canvas resolution is capped at 1.5x: a retina-sized canvas quadrupled the fill work (2026-12-10)
  const fit = () => { v.D = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.round(innerWidth * v.D); cv.height = Math.round(innerHeight * v.D); v.W = cv.width; v.H = cv.height; };
  fit(); addEventListener("resize", fit);
  if (G) G.style.willChange = "filter, transform";   // the greyed, shaking game screen on its own layer: no full repaint each frame
  scene.init?.(v, d);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, T = scene.T;
  const snd = opts.seek || reduce ? null : new Snd(); if (snd) scene.sound?.(snd, d);
  if (opts.seek) { while (v.t < opts.seek) { v.t = Math.min(opts.seek, v.t + 1 / 60); scene.frame(v, d); } }
  if (reduce) { v.t = T; }
  let last = performance.now(), done = false;
  const end = () => {
    if (done) return; done = true; removeEventListener("resize", fit); snd?.stop(0.6);
    if (G) { G.style.filter = ""; G.style.transform = ""; G.style.willChange = ""; }
    o.classList.add("out"); setTimeout(() => o.remove(), 600); opts.onEnd?.();
  };
  o.addEventListener("click", () => {
    if (scene.hold && v.t < T - 0.05) { snd?.stop(0.4); v.t = T; v.S.jumped = true; o.querySelectorAll<HTMLElement>(".ch").forEach(s => { s.style.opacity = "1"; s.style.filter = ""; s.style.transform = ""; }); }
    else end();
  });
  const tick = (now: number) => {
    if (done || !o.isConnected) return;
    const rd = (now - last) / 1000; last = now; v.dt = opts.freeze ? 0 : rd > 0.2 ? 1 / 30 : rd;
    if (v.t < T) v.t = Math.min(T, v.t + v.dt);
    else if (!scene.hold) { end(); return; }
    else { v.idle += v.dt; o.classList.add("held"); }
    try { scene.frame(v, d); } catch (e) { console.error("bossfx", e); end(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
