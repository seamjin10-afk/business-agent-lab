// Campaign screens (DOM): title, company creation, the event loop, party, growth, shop,
// battle hand-off and endings. All rules live in engine.ts; this file only shows them.
import Phaser from "phaser";
import { E, I18N } from "../rules/engine.js";
import { rules as R, ownedItems } from "../rules/builder.js";
import { BattleScene, runExternalBattle } from "../battle/BattleScene";
import * as G from "./engine";
import { autoBattle, battleResult, createBattle } from "./battle";
import { ICON } from "./icons";
import { allyArt } from "../battle/sprites";

import { newForge, forgeView, forgeAct, forgeInput, loadPhoto, paintPhoto, photoView, type Forge } from "./forge";

const SAVE_KEY = "owc-run";
const $ = (sel: string) => document.querySelector(sel) as HTMLElement;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ------------------------------------------------------------------ art

const ART = import.meta.glob("../../../docs/art/*.{webp,png,jpg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const art = (file: string) => ART[`../../../docs/art/${file}`];
const BG = import.meta.glob("../assets/bg/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const UI_ART = import.meta.glob("../assets/ui/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const uiArt = (name: string) => UI_ART[`../assets/ui/${name}.webp`] || "";
/** Background picture; while the world is still calm (Doom tier 0) the bright version is used. */
function bgUrl(name?: string) {
  if (!name) return "";
  const bright = ui.run && G.doomTier(ui.run.doom) === 0 ? BG[`../assets/bg/${name}-bright.webp`] : "";
  return bright || BG[`../assets/bg/${name}.webp`] || "";
}
const SPECIES_ART: Record<string, string> = { Human: "Human.webp", Dwarf: "Dwarf.webp", "High Elf": "High-Elf.webp", "Wood Elf": "Wood-Elf.webp", Halfling: "Halfling-portrait.webp" };
const SPRITES = import.meta.glob("../assets/sprites/*/idle.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
/** Portrait: the player's picture, else the career illustration, else the delivered battle picture of that type, else the species art. */
function portraitOf(m: { state: any; portrait?: string }) {
  const s = m.state, cls = R.careers.find((c: any) => c.id === s.career)?.class;
  const code = allyArt({ species: s.species, careerClass: cls, mountProfile: s.mount?.mounted ? s.mount : null });
  return m.portrait || s.portrait || art(`career-${s.career}.webp`) || SPRITES[`../assets/sprites/${code}/idle.webp`] || art(SPECIES_ART[s.species]) || "";
}
const REGION_BG: Record<string, string> = { empire: "event-empire-town", ulthuan: "event-ulthuan-court", karaz: "event-karaz-gate" };

// ------------------------------------------------------------------ state

type View = "title" | "create" | "forge" | "play" | "growth" | "shop";
const ui = {
  view: "title" as View,
  run: null as G.Run | null,
  step: null as G.Step | null,
  outcome: null as G.Outcome | null,   // shown after a choice or a battle
  before: null as ReturnType<typeof G.snapshot> | null,  // resources before that choice/battle
  fightAuto: false,
  tab: "party" as "party" | "journal" | "log",
  growthMember: "",
  shopMember: "",
  draft: [] as (any | null)[],         // company being created: [hero, companions...]
  error: "",
  confirmDismiss: "",
  guideClosed: false,
  forge: null as Forge | null,         // a character being made step by step (workshop rules)
  photoEdit: null as (Forge & { memberId: string }) | null,   // a member's portrait being reframed during play
  cutin: null as G.FightRequest | null,  // the boss fight whose entrance was already shown
  // flowing clock (city-year / Cityborn style): turns pass on their own, big choices stop it
  clock: { speed: 1, paused: false, auto: false, acc: 0, wait: 0, read: 0 },
  feed: [] as { date: string; text: string; tone?: string }[],
};

/** x1 = one turn (2 months) every 10 s = one year a minute, as in the Cityborn game. */
const TURN_MS = 10000;
/** A minor choice waits 10 real seconds whatever the speed, then it is let pass (Cityborn: qs = 1e4). */
const MINOR_MS = 10000;
const SPEEDS = [1, 2, 4, 8, 16];
/** A result card moves on by itself after this long (real time); the clock's pause holds it. */
const OUTCOME_MS = 6000;
/** x1 6 s, x2 3 s, x4 and faster 2 s: fast play still leaves a glance at the result. */
const readMs = () => OUTCOME_MS / Math.min(ui.clock.speed, 3);
try {
  const c = JSON.parse(localStorage.getItem("owc-clock") || "{}");
  if (SPEEDS.includes(c.speed)) ui.clock.speed = c.speed;
  ui.clock.auto = !!c.auto;
} catch { /* storage blocked: defaults */ }
function saveClock() { try { localStorage.setItem("owc-clock", JSON.stringify({ speed: ui.clock.speed, auto: ui.clock.auto })); } catch { /* fine */ } }

function save() { if (ui.run) try { localStorage.setItem(SAVE_KEY, G.save(ui.run)); } catch { /* storage full or blocked */ } }
function loadSaved(): G.Run | null { try { const s = localStorage.getItem(SAVE_KEY); return s ? G.load(s) : null; } catch { return null; } }

export function boot() {
  render();
  let last = performance.now();
  setInterval(() => { const now = performance.now(); tick(Math.min(500, now - last)); last = now; }, 100);
  document.addEventListener("keydown", e => {
    const t = (e.target as HTMLElement)?.tagName;
    if (ui.view !== "play" || !ui.run || t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
    if (e.code === "Space") { e.preventDefault(); act("pause", document.body); }
    else if (e.key === "a" || e.key === "A") act("auto", document.body);
    else if (/^[1-5]$/.test(e.key)) act("speed-" + SPEEDS[Number(e.key) - 1], document.body);
  });
}

function go(view: View) { ui.view = view; ui.error = ""; render(); window.scrollTo(0, 0); }

function render() {
  const root = $("#camp");
  if (ui.view === "title") root.innerHTML = titleView();
  else if (ui.view === "create") root.innerHTML = createView();
  else if (ui.view === "forge" && ui.forge) root.innerHTML = forgeView(ui.forge, ui.forge.slot === 0 ? "주인공" : `동료 ${ui.forge.slot}`, sp => art(SPECIES_ART[sp]) || "");
  else if (ui.view === "growth") root.innerHTML = bar() + growthView();
  else if (ui.view === "shop") root.innerHTML = bar() + shopView();
  else root.innerHTML = bar() + playView();
  paintPhoto(ui.view === "forge" ? ui.forge : ui.photoEdit);   // the portrait preview is drawn on its canvas after the page
  bind(root);
  // the whole screen darkens with the world: 0 고요 · 1 불안 · 2 암흑 · 3 종말 직전 (title and creation stay clean)
  document.body.dataset.doom = ui.run && !ui.run.ended && ["play", "growth", "shop"].includes(ui.view) ? String(G.doomTier(ui.run.doom)) : "0";
  if (ui.view === "play" && ui.step?.kind === "fight" && ui.cutin !== ui.step.fight) { ui.cutin = ui.step.fight; bossCutin(ui.step.fight); }
}

// ------------------------------------------------------------------ boss victory

const RAYS = Array.from({ length: 9 }, (_, i) => `<i style="--a:${-40 + i * 10}deg;--d:${(i % 3) * 0.25}s"></i>`).join("");
const BOLT = `<svg class="vs-bolt" viewBox="0 0 200 400" preserveAspectRatio="none">
  <polyline class="b0" points="112,0 98,46 118,62 90,118 108,132 74,206 92,214 60,300 76,306 48,400"/>
  <polyline class="b1" points="108,132 140,176 132,190 168,250"/><polyline class="b1" points="92,214 60,236 64,252 30,296"/>
  <polyline class="b2" points="118,62 146,88"/><polyline class="b2" points="76,306 104,342 98,356 120,392"/></svg>`;
const PEAKS = `<svg class="vs-peaks" viewBox="0 0 1200 400" preserveAspectRatio="none">
  <polygon class="far" points="0,400 0,250 90,170 170,240 260,130 350,220 430,150 520,230 600,90 680,220 770,140 850,230 940,120 1030,220 1110,160 1200,230 1200,400"/>
  <polygon class="near" points="0,400 0,320 140,250 260,320 400,230 520,300 600,180 680,300 800,240 940,320 1060,260 1200,330 1200,400"/></svg>`;
const BANNER = `<div class="vs-pole"><div class="vs-flag"><svg viewBox="0 0 60 90"><path d="M0 0H60V70L30 90L0 70Z" fill="#8e1d24"/><path d="M4 4H56V67L30 84L4 67Z" fill="none" stroke="#d5b878" stroke-width="3"/>
  <path d="M30 18L42 34L30 50L18 34Z M30 50V70 M22 60H38" fill="none" stroke="#d5b878" stroke-width="4"/></svg></div></div>`;
const EMBERS = Array.from({ length: 44 }, (_, i) => `<i style="--x:${(i * 53 + 17) % 100}%;--d:${((i * 0.37) % 3).toFixed(2)}s;--t:${(2.4 + (i % 5) * 0.4).toFixed(1)}s;--s:${3 + (i % 4) * 2}px"></i>`).join("");

/** A named boss fell: the sky clears, a banner rises, or the dragon bows (config.bosses[id].victory). Click skips. */
function bossVictory(f: G.FightRequest) {
  const B = G.config.bosses ?? {};
  const id = f.enemies.find(e => B[e]?.victory);
  if (!id) return;
  const b = B[id], kind = b.victory;
  const scene = kind === "banner" ? `<div class="vs-sky"></div><div class="vs-sun"></div>${PEAKS}${BANNER}`
    : kind === "dragon" ? `<div class="vs-sky"></div><div class="vs-sun"></div><div class="vs-embers">${EMBERS}</div>`
    : `<div class="vs-sky"></div><div class="vs-sun"></div><div class="vs-rays">${RAYS}</div><div class="vs-clouds"><b></b><b></b><b></b><b></b><b></b></div>${BOLT}<div class="vs-flash"></div>`;
  const el = document.createElement("div");
  el.id = "cutin"; el.className = `victory vs-${kind}`;
  el.innerHTML = `${scene}<div class="vs-sp">${SPARKS(18)}</div><div class="vs-text"><div class="vs-eye">승리</div><div class="vs-name">${esc(b.headline ?? `${bossTitle(id)} 쓰러지다`)}</div>
    <div class="vs-caption">${esc(b.caption ?? "")}</div></div><div class="cf-skip">클릭하면 넘어갑니다</div>`;
  const close = () => { if (!el.isConnected) return; el.classList.add("out"); setTimeout(() => el.remove(), 600); };
  el.addEventListener("click", close);
  setTimeout(close, 6000);
  document.getElementById("cutin")?.remove();
  document.body.appendChild(el);
}

// ------------------------------------------------------------------ boss entrance

/**
 * A named boss (config.bosses) in the fight: a confrontation band (Holy Grail War sim style) — our hero slides in from the
 * left, the boss from the right, their blades cross with a flash, the boss's line on top and the fight's name below.
 */
const CLASH = `<svg class="cf-clash" viewBox="0 0 200 200"><defs><filter id="cfBlur"><feGaussianBlur stdDeviation="3"/></filter></defs>
  <g class="cf-bl l"><line class="glow" x1="20" y1="180" x2="150" y2="50"/><line class="core" x1="20" y1="180" x2="150" y2="50"/></g>
  <g class="cf-bl r"><line class="glow" x1="180" y1="180" x2="50" y2="50"/><line class="core" x1="180" y1="180" x2="50" y2="50"/></g>
  <circle class="cf-fl" cx="100" cy="100" r="34"/></svg>`;
const SPARKS = (n: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = 60 + (i % 3) * 26;
  return `<i style="--dx:${Math.round(Math.cos(a) * r)}px;--dy:${Math.round(Math.sin(a) * r)}px;--s:${3 + (i % 3)}px"></i>`; }).join("");
const bossTitle = (id: string) => G.enemyName(id).replace(/\s*·\s*\d+판 환산$/, "");

function bossCutin(f: G.FightRequest) {
  const B = G.config.bosses ?? {};
  const id = f.enemies.find(e => B[e]);
  if (!id || !ui.run) return;
  const b = B[id], art = SPRITES[`../assets/sprites/${id.startsWith("nkari") ? "keeper-of-secrets" : id}/idle.webp`];
  const me = G.hero(ui.run), mine = portraitOf(me), n = ui.run.members.length;
  const el = document.createElement("div");
  el.id = "cutin"; el.className = `cfx power-${b.power}`; el.style.setProperty("--d", "3.6s");
  el.innerHTML = `<div class="cf-band">
    <div class="cf-shout">${b.shout ? `<span>${esc(b.shout)}</span>` : ""}</div>
    <div class="cf-stage">
      <div class="cf-side me">${mine ? `<img src="${mine}" alt="">` : ""}<div class="cf-lab"><div class="cf-nm">${esc(G.nameOf(me))}</div><div class="cf-k">모험단 · ${n}명</div></div></div>
      ${CLASH}<div class="cf-sp">${SPARKS(14)}</div>
      <div class="cf-side en">${art ? `<img src="${art}" alt="">` : ""}<div class="cf-lab"><div class="cf-nm">${esc(bossTitle(id))}</div><div class="cf-k">${esc(b.epithet)}</div></div></div>
    </div>
    <div class="cf-res"><b>${esc(f.label)}</b><small>피할 수 없는 싸움이 시작된다</small></div>
  </div><div class="cf-skip">클릭하면 넘어갑니다</div>`;
  const close = () => { if (!el.isConnected) return; el.classList.add("out"); setTimeout(() => el.remove(), 400); };
  el.addEventListener("click", close);
  setTimeout(close, 3900);
  document.getElementById("cutin")?.remove();
  document.body.appendChild(el);
}


// ------------------------------------------------------------------ title

function titleView() {
  const saved = loadSaved();
  return `<div class="title-bg" style="background-image:url('${uiArt("title")}')"></div><div class="title">
    <h1>Old World Company</h1>
    <p class="muted">워해머 판타지 세계에서 모험단을 이끌고 스무 해를 살아남는 이야기</p>
    <div class="card">
      <button class="primary" data-act="new">새 모험단</button>
      ${saved ? `<button data-act="continue">이어하기 · ${esc(G.dateLabel(saved))} · ${esc(G.nameOf(G.hero(saved)))}</button>` : ""}
      <label class="row" style="justify-content:center"><span class="muted">저장 파일 불러오기</span><input type="file" accept=".json" data-act="import"></label>
      <a class="muted" href="battle.html">전투 시험 화면</a>
    </div></div>`;
}

// ------------------------------------------------------------------ company creation

const SPECIES = ["Human", "Dwarf", "High Elf", "Wood Elf", "Halfling"];
const SPECIES_KO: Record<string, string> = { Human: "인간", Dwarf: "드워프", "High Elf": "하이엘프", "Wood Elf": "우드엘프", Halfling: "하플링" };
const CLASS_KO: Record<string, string> = { Warrior: "전사", Ranger: "레인저", Academic: "학자", Rogue: "도적", Burgher: "시민", Courtier: "궁정인", Peasant: "농민", Riverfolk: "뱃사람" };

const careerName = (s: any) => G.careerLevelName(s);

function sheet(s: any) {
  const st = E.STATS.map((k: string) => `<div>${G.statName(k)}<b>${G.totalStat(s, k)}</b></div>`).join("");
  const d = E.derived(s);
  const weapons = ownedItems(s).filter((r: any) => r.equipped && r.item).map((r: any) => r.item.name).join(", ");
  const sk = Object.entries(E.skillRanks(s)).filter(([, n]) => (n as number) > 0).map(([k]) => G.skillName(k)).slice(0, 10).join(", ");
  return `<div class="statgrid">${st}</div>
    <p class="muted" style="font-size:13px;margin:6px 0">운드 ${d.wounds} · 운명점 ${d.fate} · 행운점 ${d.fortune} · XP ${s.xp}<br>
    장비: ${esc(weapons || "없음")}<br>기술: ${esc(sk || "-")}<br>재능: ${esc(E.selectedTalents(s).slice(0, 8).map(G.talentName).join(", ") || "-")}</p>`;
}

function slotView(i: number) {
  const s = ui.draft[i];
  const head = i === 0 ? "주인공" : `동료 ${i}`;
  const speciesSel = `<select data-f="species-${i}"><option value="">무작위</option>${SPECIES.map(x => `<option value="${x}">${SPECIES_KO[x]}</option>`).join("")}</select>`;
  return `<div class="card">
    <div class="row" style="justify-content:space-between"><h3>${head}</h3>${i ? `<button class="quiet" data-act="drop-${i}">빼기</button>` : ""}</div>
    <div class="row"><input placeholder="이름 (비우면 무작위)" data-f="name-${i}" size="14">${speciesSel}
      <select data-f="career-${i}"><option value="">커리어 무작위</option></select></div>
    <div class="row" style="margin-top:6px">
      <button class="primary" data-act="forge-${i}">직접 만들기 (공방 생성 단계)</button>
      <button data-act="roll-${i}">무작위로 굴리기</button>
      <label class="row"><span class="muted">공방 저장 파일</span><input type="file" accept=".json" data-act="workshop-${i}"></label>
    </div>
    ${s ? `<h3 style="margin-top:10px">${esc(s.profile.name)} <small class="muted">${SPECIES_KO[s.species]} · ${esc(careerName(s))}</small></h3>${sheet(s)}` : `<p class="muted">아직 만들지 않았습니다.</p>`}
  </div>`;
}

function createView() {
  if (!ui.draft.length) ui.draft = [null];
  return `<div class="sheet">
    <h2>모험단 만들기</h2>
    <p class="muted"><b>직접 만들기</b>를 누르면 워해머 공방과 같은 순서(종족 → 커리어 → 능력치 → 기술 → 재능 → 장비 → 이름)로 한 단계씩 만듭니다.
      종족·커리어만 정하고 <b>무작위로 굴리기</b>를 해도 되고, 공방에서 만든 캐릭터를 저장 파일(.json)로 불러와도 됩니다. 직접 만든 동료는 지금만 넣을 수 있습니다. 이후 동료는 이야기 속에서 만나는 인물들입니다.</p>
    <div class="grid2">${ui.draft.map((_, i) => slotView(i)).join("")}</div>
    <div class="row" style="margin-top:12px">
      ${ui.draft.length < G.config.partyMax ? `<button data-act="add-slot">동료 추가</button>` : ""}
      <button class="primary" data-act="begin" ${ui.draft[0] ? "" : "disabled"}>모험 시작</button>
      <button class="quiet" data-act="title">돌아가기</button>
      ${ui.error ? `<span class="err">${esc(ui.error)}</span>` : ""}
    </div></div>`;
}

function fillCareers(root: HTMLElement, i: number) {
  const sp = (root.querySelector(`[data-f="species-${i}"]`) as HTMLSelectElement).value;
  const sel = root.querySelector(`[data-f="career-${i}"]`) as HTMLSelectElement;
  const list = R.careers.filter((c: any) => !sp || c.species.includes(sp));
  const by: Record<string, any[]> = {};
  for (const c of list) (by[c.class] ||= []).push(c);
  sel.innerHTML = `<option value="">커리어 무작위</option>` + Object.entries(by).map(([k, cs]) =>
    `<optgroup label="${CLASS_KO[k] || k}">${cs.map(c => `<option value="${c.id}">${esc(I18N.careerNames[c.id]?.name || c.levels[0]?.name || c.name)}</option>`).join("")}</optgroup>`).join("");
}

// ------------------------------------------------------------------ top bar

function bar() {
  const run = ui.run!;
  const rep = (r: G.Race, icon: string) => `<span class="res ${run.rep[r] < 0 ? "rep-neg" : ""}" title="${G.RACE_NAME[r]} 평판${run.rep[r] < 0 ? " (원한)" : ""}">${icon}<b>${run.rep[r]}</b></span>`;
  return `<div class="bar">
    <span class="res"><b>${esc(G.dateLabel(run))}</b></span>
    <span class="res">${esc(G.regionName(run.region))}</span>
    <span class="res" title="골드">${ICON.gold}<b>${run.gold}</b></span>
    ${rep("human", ICON.human)}${rep("dwarf", ICON.dwarf)}${rep("elf", ICON.elf)}
    <span class="res doom" title="파멸(Doom) · ${esc(G.doomName(run.doom))}">${ICON.doom}<b>${run.doom}</b> <span class="muted">${esc(G.doomName(run.doom))}</span></span>
    <span class="res" title="명성">${ICON.fame}<b>${esc(G.fameName(run.fame))}</b></span>
    <span class="res muted">성향 ${esc(G.alignLabel(run.align))}</span>
    <span class="spacer"></span>
    <button class="quiet" data-act="map">지도</button>
    <button class="quiet" data-act="play">모험</button>
    <button class="quiet" data-act="shop">상점</button>
    <button class="quiet ${run.members.some(m => m.growth === "manual" && G.canGrow(m)) ? "attn" : ""}" data-act="growth">성장</button>
    <button class="quiet" data-act="export">저장 파일</button>
    <button class="quiet" data-act="title">타이틀</button>
  </div>`;
}

// ------------------------------------------------------------------ the event loop

/** Moves the story on by one step (a new turn, or a chained event that comes at once). */
function advanceOne() {
  const run = ui.run!;
  ui.step = G.advance(run);
  ui.clock.acc = 0;
  if (ui.step.kind === "event" && ui.step.turnNotes.length) feed(ui.step.turnNotes.join(" · "), "note");
  ui.clock.wait = MINOR_MS;
  save();
}

function feed(text: string, tone?: string) {
  ui.feed.push({ date: G.dateLabel(ui.run!), text, tone });
  if (ui.feed.length > 60) ui.feed.splice(0, ui.feed.length - 60);
}

/** After a step is resolved: a fight or a chained event follows at once, otherwise the season runs on. */
function settle() {
  const run = ui.run!;
  ui.step = null; ui.clock.acc = 0;
  if (!run.ended && (run.pending || run.queue.length)) advanceOne();
  save();
}

/** The clock: called ~10 times a second. Big choices, fights, results and other screens stop it. */
function tick(dt: number) {
  const run = ui.run, c = ui.clock;
  if (ui.view !== "play" || !run || c.paused || document.hidden || ui.photoEdit || document.getElementById("cutin")) return;
  if (!$("#battle-layer")?.hidden) return;
  if (ui.outcome) {
    c.read -= dt;
    if (c.read <= 0 && !run.ended) { ui.outcome = null; settle(); render(); } else bars();
    return;
  }
  const step = ui.step;
  // with auto decision on, a fight that came out of a minor event is fought automatically and logged
  if (step?.kind === "fight" && c.auto && step.fight.eventKind === "common") { startFight(false, true); return; }
  if (!step) {
    c.acc += dt * c.speed;
    if (c.acc >= TURN_MS) { advanceOne(); render(); } else bars();
    return;
  }
  const w = G.weightOf(step);
  if (w === "major" || step.kind !== "event") return;
  if (w === "quiet") {
    const o = G.choose(run, step.view.choices[0].i);
    feed(`${step.view.title}${o.text ? " — " + o.text : ""}`, "quiet");
    settle(); render(); return;
  }
  if (c.auto) { const i = G.autoPick(run, step.view); if (i >= 0) { minorChoice(i, true); return; } }
  c.wait -= dt;
  if (c.wait <= 0) {
    G.pass(run); feed(`${step.view.title} — 흘려보냈다`, "quiet");
    settle(); render();
  } else bars();
}

/** A minor choice resolves into the feed (no result card); its dice and changes become one line. */
function minorChoice(i: number, auto = false) {
  const run = ui.run!, step = ui.step;
  if (step?.kind !== "event") return;
  const label = step.view.choices.find(c => c.i === i)?.label ?? "";
  const o = G.choose(run, i);
  feed(`${step.view.title} — ${auto ? "(자동) " : ""}${label}${o.text ? ": " + o.text : ""}${o.chips.length ? " [" + o.chips.join(", ") + "]" : ""}`);
  settle(); render();
}

/** Progress bars move without re-rendering the page. */
function bars() {
  const t = document.querySelector<HTMLElement>("#turn-bar i"), m = document.querySelector<HTMLElement>("#minor-bar i");
  if (t) t.style.width = `${Math.min(100, ui.clock.acc / TURN_MS * 100)}%`;
  if (m) m.style.width = `${Math.max(0, ui.clock.wait / MINOR_MS * 100)}%`;
  const o = document.querySelector<HTMLElement>("#read-bar i");
  if (o) o.style.width = `${Math.max(0, ui.clock.read / readMs() * 100)}%`;
}

/** The workshop's portrait editor over the play screen, for a member of the company. */
function photoLayer() {
  const p = ui.photoEdit, m = p && ui.run?.members.find(x => x.id === p.memberId);
  if (!p || !m) return "";
  return `<div id="photo-layer"><div class="card"><div class="row" style="justify-content:space-between"><h3>${esc(G.nameOf(m))}의 초상화</h3><button class="quiet" data-act="photo-close">닫기</button></div>
    ${p.msg ? `<p class="fg-note">${esc(p.msg)}</p>` : ""}${photoView(p, sp => art(SPECIES_ART[sp]) || "")}</div></div>`;
}

function playView() {
  return `${photoLayer()}<div class="main"><div class="stage">${ui.error ? `<div class="card err">${esc(ui.error)}</div>` : ""}${guideView()}${clockBar()}${feedView()}${stageView()}</div><div>${sideView()}</div></div>`;
}

function clockBar() {
  const c = ui.clock, run = ui.run!;
  const stopped = !!ui.outcome || (ui.step && G.weightOf(ui.step) === "major" && !run.ended);
  return `<div class="clock">
    <button class="quiet ${c.paused ? "on" : ""}" data-act="pause" title="스페이스">${c.paused ? "▶ 계속" : "❚❚ 일시정지"}</button>
    ${SPEEDS.map((x, k) => `<button class="quiet spd ${c.speed === x ? "on" : ""}" data-act="speed-${x}" title="${k + 1}">x${x}</button>`).join("")}
    <button class="quiet ${c.auto ? "on" : ""}" data-act="auto" title="A · 작은 선택만 성향대로 고른다">자동 결정 ${c.auto ? "켜짐" : "꺼짐"}</button>
    <span class="muted">${c.paused ? "멈춤" : stopped ? "큰 선택 앞에서 시간이 멈췄다" : ""}</span>
  </div>`;
}

function feedView() {
  if (!ui.feed.length) return "";
  return `<div class="feed">${ui.feed.slice(-8).map(f => `<div class="${f.tone ?? ""}"><span class="muted">${esc(f.date)}</span> ${esc(f.text)}</div>`).join("")}</div>`;
}

/** First-play guide, until dismissed (remembered in this browser when storage works). */
function guideView() {
  let seen = false;
  try { seen = localStorage.getItem("owc-guide") === "1"; } catch { /* storage blocked: show it */ }
  if (seen || ui.guideClosed) return "";
  return `<div class="card guide"><h3>처음 하는 분께</h3><ul>
    <li><b>시간은 저절로 흐릅니다</b> (x1이면 1년에 1분). 메인 이야기·대형 퀘스트·전투 같은 <b>큰 선택</b>에서는 멈추고, <b>작은 일</b>은 10초 안에 고르지 않으면 흘려보냅니다. 스페이스로 일시정지, 1~5로 배속, A로 자동 결정(작은 선택만 성향대로).</li>
    <li><b>이야기</b>: 지역마다 큰 줄기의 메인 이야기가 있고, 그 사이에 작은 사건이 끼어듭니다. 진행 상황은 오른쪽 <b>일지</b>와 위쪽 <b>지도</b>에서 볼 수 있습니다.</li>
    <li><b>선택지</b> 아래 작은 꼬리표는 무엇이 달라질지 알려 주는 암시입니다 (평판 ▲▼, 전투 등).</li>
    <li><b>성장</b>: 단원마다 "자동"이면 XP가 직업의 주요 능력치에 저절로 쓰이고, "직접 고르기"면 XP가 쌓였을 때 <b>성장 가능</b> 단추가 뜹니다.</li>
    <li><b>엔데버</b>: 2개월마다 단원이 능력치 하나를 1씩 단련합니다. 자동이거나 원하는 능력치를 고릅니다. 같은 칸에서 <b>직업 변경</b>을 고르면 그 턴에 XP를 내고 다른 일반 직업으로 바꿉니다. 아이언브레이커·소드마스터 같은 <b>상위 직업</b>은 이야기 속 전직 사건으로만 될 수 있습니다.</li>
    <li><b>평판</b>을 쌓으면 그 종족의 지원과 보답, 대형 퀘스트가 열립니다. <b>파멸</b>은 카오스를 막지 못했을 때 오릅니다.</li>
  </ul><button data-act="guide-close">알겠습니다</button></div>`;
}

function stageView() {
  const run = ui.run!, step = ui.step;
  if (ui.outcome) return outcomeView(ui.outcome);
  if (!step) return `<div class="card idle"><span>계절이 흐른다…</span><div class="meter" id="turn-bar"><i style="width:${Math.min(100, ui.clock.acc / TURN_MS * 100)}%"></i></div>
    <button class="quiet" data-act="skip">다음 일로 ⏭</button></div>`;
  if (step.kind === "ended") {
    const e = step.ending;
    return `<div class="card event"><div class="bg ${bgUrl(e.bg) ? "" : "none"}" style="background-image:url('${bgUrl(e.bg)}')"></div>
      <div class="text"><div class="kind">결말</div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>
      <p class="muted">${esc(G.dateLabel(run))} · 명성 ${esc(G.fameName(run.fame))} · Doom ${run.doom} · 쓰러진 이 ${run.fallen.length}명</p>
      <div class="row"><button class="primary" data-act="new">새 모험단</button></div></div></div>`;
  }
  if (step.kind === "fight") return fightView(step.fight);
  const v = step.view;
  const bg = bgUrl(v.bg) || bgUrl(REGION_BG[run.region]);
  const notes = "";   // turn notes (endeavour, growth) go to the feed
  const moveTo = v.id === "@move" ? (step as any).view.choices[0]?.label && Object.keys(MAP_POS).find(r => v.choices[0].label.startsWith(G.regionName(r))) : "";
  if (moveTo) return `<div class="card">${notes}<h2>${esc(v.title)}</h2><p>${esc(v.text)}</p>${mapBoard(moveTo)}
    <div class="choices" style="margin-top:10px">${v.choices.map(c => `<button class="choice" data-act="choose-${c.i}"><span>${esc(c.label)}</span></button>`).join("")}</div></div>`;
  const minor = G.weightOf(step) === "minor";
  return `<div class="card event ${minor ? "minor" : "major"}"><div class="bg ${bg ? "" : "none"}" style="background-image:url('${bg}')"></div>
    <div class="text"><div class="kind">${minor ? "작은 일" : KIND_KO[v.kind] || "큰 선택"}</div><h2>${esc(v.title)}</h2><p>${esc(v.text)}</p>
    ${minor ? `<div class="meter countdown" id="minor-bar" title="시간이 지나면 흘려보낸다"><i style="width:${Math.max(0, ui.clock.wait / MINOR_MS * 100)}%"></i></div>` : ""}
    <div class="choices">${v.choices.map(c => `<button class="choice" data-act="choose-${c.i}" ${c.locked ? "disabled" : ""}>
      <span>${esc(c.label)}${c.locked ? ` <small class="muted">(${esc(c.locked)})</small>` : ""}</span>
      <span class="tags">${alignTags(c.align)}${c.check ? `<span class="tag">${esc(c.check)}</span>` : ""}</span>
      ${c.hints.length ? `<span class="hints">${c.hints.map(h => `<span class="hint-tag ${/▼|지출|위태|실패/.test(h) ? "neg" : ""}">${esc(h)}</span>`).join("")}</span>` : ""}</button>`).join("")}
      ${minor ? `<button class="choice pass" data-act="pass"><span>흘려보낸다</span></button>` : ""}</div>
    </div></div>`;
}
const KIND_KO: Record<string, string> = { scenario: "", common: "", grudge: "원한", doom: "파멸의 징조", major: "대형 퀘스트", system: "" };

function alignTags(a?: G.Align) {
  if (!a) return "";
  const t: string[] = [];
  if (a.law > 0) t.push(`<span class="tag law">질서</span>`); if (a.law < 0) t.push(`<span class="tag chaos">혼돈</span>`);
  if (a.good > 0) t.push(`<span class="tag good">선</span>`); if (a.good < 0) t.push(`<span class="tag evil">악</span>`);
  return t.join("");
}

function deltaView() {
  const run = ui.run!, b = ui.before;
  if (!b) return "";
  const rows: string[] = [];
  const row = (icon: string, label: string, from: number, to: number) => {
    if (from === to) return;
    rows.push(`<div class="delta ${to > from ? "up" : "down"}">${icon}<span>${esc(label)}</span><b>${from} → ${to}</b></div>`);
  };
  row(ICON.gold, "골드", b.gold, run.gold);
  row(ICON.human, "인간 평판", b.rep.human, run.rep.human);
  row(ICON.dwarf, "드워프 평판", b.rep.dwarf, run.rep.dwarf);
  row(ICON.elf, "엘프 평판", b.rep.elf, run.rep.elf);
  row(ICON.doom, "파멸(Doom)", b.doom, run.doom);
  row(ICON.fame, "명성", b.fame, run.fame);
  const xpGain = run.members.map(m => m.state.xp - (b.xp[m.id] ?? m.state.xp)).filter(n => n > 0);
  if (xpGain.length) rows.push(`<div class="delta up"><span class="ico">✦</span><span>경험</span><b>전원 +${Math.max(...xpGain)} XP</b></div>`);
  return rows.length ? `<div class="deltas">${rows.join("")}</div>` : "";
}
/** Chips that the before/after table already shows are left out. */
const SHOWN = /^(골드|인간 평판|드워프 평판|엘프 평판|Doom|명성|XP) /;

function outcomeView(o: G.Outcome) {
  const rest = o.chips.filter(c => !SHOWN.test(c));
  return `<div class="card">
    ${o.roll ? diceView(o.roll) : ""}
    ${o.text ? `<p style="white-space:pre-wrap">${esc(o.text)}</p>` : ""}
    ${deltaView()}
    ${rest.length ? `<div class="chips">${rest.map(c => `<span class="chip">${esc(c)}</span>`).join("")}</div>` : ""}
    <div class="row"><button class="primary" data-act="next">${o.fight ? "전투 준비" : "계속"}</button>
      <div class="meter" id="read-bar" style="flex:1" title="잠시 뒤 저절로 넘어간다"><i style="width:${Math.max(0, ui.clock.read / readMs() * 100)}%"></i></div></div></div>`;
}

/** d100 shown as two d10 faces (tens, units), rolling before they settle (city-year style: owner and verdict on the die). */
function diceView(r: G.Roll) {
  const tens = Math.floor((r.roll % 100) / 10), units = r.roll % 10;
  return `<div class="dice rolling" data-roll="${r.roll}" data-ok="${r.ok ? 1 : 0}">
    <div><div class="who">${esc(r.who)} · ${esc(r.label)}</div><div class="who">목표 ${r.target} 이하</div></div>
    <div class="faces"><div class="face" data-final="${tens}">?</div><div class="face" data-final="${units}">?</div></div>
    <div class="verdict ${r.ok ? "ok" : "no"}" style="visibility:hidden">${r.roll} · ${r.ok ? "성공" : "실패"} (SL ${r.sl >= 0 ? "+" : ""}${r.sl})</div></div>`;
}
function animateDice(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".dice.rolling").forEach(d => {
    const faces = [...d.querySelectorAll<HTMLElement>(".face")];
    const timer = setInterval(() => faces.forEach(f => { f.textContent = String(Math.floor(Math.random() * 10)); }), 60);
    setTimeout(() => {
      clearInterval(timer);
      faces.forEach(f => { f.textContent = f.dataset.final!; });
      d.classList.remove("rolling");
      (d.querySelector(".verdict") as HTMLElement).style.visibility = "visible";
    }, 900);
  });
}

function fightView(f: G.FightRequest) {
  const names = f.enemies.map(id => G.enemyName(id)).join(", ");
  return `<div class="card">
    <div class="kind muted">전투</div><h2>${esc(f.label)}</h2>
    <p>적: ${esc(names)}${f.doomTier ? ` <span class="muted">(Doom ${f.doomTier}단계 · 적 강화)</span>` : ""}</p>
    ${f.support ? `<p class="muted">${esc(f.support)}</p>` : ""}
    <div class="row"><button class="primary" data-act="fight-manual">직접 지휘</button><button data-act="fight-auto">자동 전투</button></div></div>`;
}

// ------------------------------------------------------------------ side panel

function sideView() {
  const run = ui.run!;
  const tabs = `<div class="tabs"><button class="${ui.tab === "party" ? "on" : ""}" data-act="tab-party">모험단</button><button class="${ui.tab === "journal" ? "on" : ""}" data-act="tab-journal">일지</button><button class="${ui.tab === "log" ? "on" : ""}" data-act="tab-log">기록</button></div>`;
  if (ui.tab === "journal") return `<div class="card">${tabs}${journalView()}</div>`;
  if (ui.tab === "log") return `<div class="card">${tabs}<div class="log">${[...run.log].reverse().map(l => `<div>${l.turn}턴 · ${esc(l.text)}</div>`).join("")}</div></div>`;
  return `<div class="party">${tabs}${run.members.map(memberCard).join("")}</div>`;
}

function memberCard(m: G.Member) {
  const s = m.state, run = ui.run!;
  const stats = E.STATS.map((k: string) => `<option value="${k}" ${m.endeavour === k ? "selected" : ""}>${G.statName(k)} ${G.baseStat(s, k)}</option>`).join("");
  const job = run.runeJobs?.find(j => j.smith === m.id);
  const rune = G.isRunesmith(m) ? runePanel(m, job) : "";
  return `<div class="member ${m.hero ? "hero" : ""}">
    <div><div class="portrait" style="background-image:url('${portraitOf(m)}')"></div>
      <button class="quiet" style="font-size:11px;padding:1px 6px" data-act="portrait-${m.id}">초상화</button></div>
    <div>
      <div class="name">${esc(G.nameOf(m))} ${m.hero ? `<small>주인공</small>` : ""}</div>
      <small>${SPECIES_KO[s.species]} · ${esc(careerName(s))}</small>
      <div class="stats">운명점 ${G.fateOf(s)} · XP ${s.xp} · 운드 ${E.derived(s).wounds}${s.corruption ? ` · <span style="color:#c58bd8">오염 ${s.corruption}</span>` : ""}${m.hero ? "" : ` · ${esc(G.alignLabel(m.align, false))}`}</div>
      ${m.companion ? companionLine(m) : m.hero ? "" : `<div class="stats">신뢰 ${m.trust}</div><div class="meter"><i style="width:${m.trust}%"></i></div>`}
      <div class="row" style="margin-top:4px"><span class="muted" style="font-size:12px">성장</span>
        <select data-f="growth-${m.id}"><option value="auto" ${(m.growth ?? "auto") === "auto" ? "selected" : ""}>자동 (직업 주요 능력치)</option><option value="manual" ${m.growth === "manual" ? "selected" : ""}>직접 고르기</option></select>
        ${m.growth === "manual" && G.canGrow(m) ? `<button class="grow-badge" data-act="growfor-${m.id}">성장 가능</button>` : ""}</div>
      ${job ? "" : `<div class="row" style="margin-top:4px"><span class="muted" style="font-size:12px">엔데버</span>
        <select data-f="endeavour-${m.id}"><option value="auto" ${m.endeavour === "auto" ? "selected" : ""}>자동</option><optgroup label="능력치 단련">${stats}</optgroup>${careerOpts(m)}</select></div>`}
      ${rune}
      ${m.hero || m.temp ? "" : `<button class="quiet" style="font-size:12px;padding:2px 6px" data-act="dismiss-${m.id}">${ui.confirmDismiss === m.id ? "정말 내보내기 (한 번 더)" : "내보내기"}</button>`}
    </div></div>`;
}

/** Ordinary careers this member may switch to by endeavour (elite careers come through story events only). */
function careerOpts(m: G.Member) {
  const list = G.careerOptions(m);
  if (!list.length) return "";
  return `<optgroup label="직업 변경 (이번 턴 단련 대신 · 같은 클래스 100 / 다른 클래스 200 XP)">${list.map(c => `<option value="career:${c.id}" ${m.endeavour === "career:" + c.id ? "selected" : ""}>→ ${esc(c.name)} (${G.careerChangeCost(m.state, c.id)} XP)</option>`).join("")}</optgroup>`;
}

/** A quest companion: how far they trust us, and whether they travel for this quest only or fight from the back. */
function companionLine(m: G.Member) {
  const c = ui.run!.companions?.[m.companion!], n = c?.bond ?? 0, sb = G.companionConfig.supportBonus;
  const tag = m.support ? `임시 동행 · 뒤에서 지원 (아군 WS/BS +${sb.per}, 최대 +${sb.max})` : m.temp ? "임시 동행 (이번 의뢰까지)" : "정식 동료";
  return `<div class="stats">${tag}</div><div class="stats">관계: ${esc(G.bondWord(n))}</div><div class="meter"><i style="width:${Math.max(0, Math.min(100, n))}%"></i></div>`;
}

function runePanel(m: G.Member, job?: G.RuneJob) {
  const run = ui.run!;
  if (job) {
    const t = run.members.find(x => x.id === job.target);
    return `<div class="stats">룬 작업: ${esc(G.runeName(job.rune))} → ${esc(t ? G.nameOf(t) : "?")} (${job.sl}/${job.need} SL) <button class="quiet" style="font-size:12px;padding:1px 6px" data-act="rune-cancel-${m.id}">중단</button></div>`;
  }
  const runes = E.learnedRunes(m.state).filter((no: number) => Number(G.runeInfo(no)?.["필요 SL"]) > 0);
  const targets = run.members.flatMap(t => ownedItems(t.state).filter((r: any) => r.equipped && r.item && !/맨손/.test(r.name)).map((r: any) => ({ v: `${t.id}|${r.key}`, l: `${G.nameOf(t)} · ${r.item.name}` })));
  return `<div class="row" style="margin-top:4px;font-size:12px"><span class="muted">룬 작업 (엔데버 대신)</span>
    <select data-f="rune-no-${m.id}">${runes.map((no: number) => `<option value="${no}">${esc(G.runeName(no))} (SL ${G.runeInfo(no)["필요 SL"]})</option>`).join("")}</select>
    <select data-f="rune-target-${m.id}">${targets.map(t => `<option value="${t.v}">${esc(t.l)}</option>`).join("")}</select>
    <button style="font-size:12px;padding:2px 8px" data-act="rune-start-${m.id}">시작</button></div>`;
}

/** Where each region sits on map.webp (percent of width/height). */
const MAP_POS: Record<string, [number, number]> = { ulthuan: [17, 38], empire: [60, 22], karaz: [78, 34] };

/** The journey board: regions on the map with their story progress, where the company is, and Doom darkening it. */
function mapBoard(highlight?: string) {
  const run = ui.run!;
  const marks = Object.keys(MAP_POS).map(r => {
    const [x, y] = MAP_POS[r], done = G.mainDone(run, r), total = G.mainTotal(r);
    const majors = G.visibleMajors(run, r);
    const won = majors.filter(e => run.flags["done-" + e.id.replace(/^major-/, "")]).length;
    const here = run.region === r, known = run.visited.includes(r);
    return `<div class="map-mark ${here ? "here" : ""} ${highlight === r ? "target" : ""}" style="left:${x}%;top:${y}%">
      <b>${esc(G.regionName(r))}</b>${here ? " <span>· 모험단</span>" : ""}
      <small>${known ? `이야기 ${done}/${total}${majors.length ? ` · 대형 퀘스트 ${won}/${majors.length}` : ""}` : "아직 가 보지 않음"}</small></div>`;
  }).join("");
  const dark = Math.min(0.7, run.doom / 100 * 0.8);
  return `<div class="map-board"><img src="${uiArt("map")}" alt="구세계 지도"><div class="map-doom" style="opacity:${dark}"></div>${marks}</div>`;
}

function mapLayer() {
  const run = ui.run!;
  return `<div id="map-layer"><div class="card">${mapBoard()}
    <p>지금 있는 곳: <b>${esc(G.regionName(run.region))}</b> · 파멸 ${run.doom} (${esc(G.doomName(run.doom))}) <span class="muted">— 파멸이 오를수록 지도가 어두워집니다. 아무 곳이나 누르면 닫힙니다.</span></p></div></div>`;
}

function journalView() {
  const run = ui.run!;
  const regions = Object.keys(MAP_POS).filter(r => run.visited.includes(r));
  return regions.map(r => {
    const evs = G.mainEvents(r), done = G.mainDone(run, r);
    const next = evs[done];
    const majors = G.visibleMajors(run, r);
    return `<div class="journal"><h3>${esc(G.regionName(r))} ${run.region === r ? `<small class="muted">· 지금 여기</small>` : ""}</h3>
      <ol>${evs.slice(0, done).map(e => `<li class="done">${esc(e.title)}</li>`).join("")}
      ${next ? `<li class="next">${run.region === r ? "다음 이야기가 곧 찾아온다" : "이 지역에 돌아오면 이어진다"}</li>` : `<li class="done">이 지역의 이야기를 모두 겪었다</li>`}</ol>
      ${majors.map(e => { const won = run.flags["done-" + e.id.replace(/^major-/, "")]; return `<div class="muted">${won ? "✔" : "·"} ${esc(e.title.replace(/^대형 퀘스트 · /, ""))} ${won ? "완료" : `(대형 퀘스트 · ${G.RACE_NAME[(G.regions[r].race) as G.Race]} 평판이 높아지면 열림)`}</div>`; }).join("")}</div>`;
  }).join("") || `<p class="muted">아직 기록된 이야기가 없습니다.</p>`;
}

// ------------------------------------------------------------------ growth

function growthView() {
  const run = ui.run!;
  const m = run.members.find(x => x.id === ui.growthMember) ?? run.members[0];
  ui.growthMember = m.id;
  const s = m.state;
  const row = (type: string, key: string, label: string, cur: string) => {
    const cost = E.advancementCost(R, s, type, key);
    return `<tr><td>${esc(label)}</td><td>${cur}</td><td>${cost ?? "-"}</td><td><button style="padding:2px 10px" data-act="buy-${type}-${encodeURIComponent(key)}" ${cost == null || cost > s.xp ? "disabled" : ""}>성장</button></td></tr>`;
  };
  const stats = E.availableStats(R, s).map((k: string) => row("stat", k, G.statName(k), String(G.totalStat(s, k)))).join("");
  const ranks = E.skillRanks(s);
  const skills = E.availableSkills(R, s).map((k: string) => { const key = E.resolve(s, k); return row("skill", key, G.skillName(key), `+${(ranks[key] || 0) * 5}`); }).join("");
  const talents = E.availableTalents(R, s).map((k: string) => row("talent", k, G.talentName(k), E.selectedTalents(s).includes(k) ? "보유" : "")).join("");
  const need = E.promotionNeed(s);
  return `<div class="sheet">
    <div class="row">${run.members.map(x => `<button class="${x.id === m.id ? "primary" : ""}" data-act="grow-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>
    <div class="grid2" style="margin-top:12px">
      <div class="card"><h2>${esc(G.nameOf(m))} <small class="muted">${esc(careerName(s))}</small></h2>${sheet(s)}
        <p>XP <b>${s.xp}</b> · 성장 추적 ${s.tracker}/${need || "-"}
        <button data-act="promote" ${need && s.tracker >= need && s.xp >= 100 ? "" : "disabled"}>다음 커리어 단계로 승급 (100 XP)</button></p>
        ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}</div>
      <div class="card"><h3>능력치</h3><table class="list"><tr><th>항목</th><th>현재</th><th>XP</th><th></th></tr>${stats}</table>
        <h3>기술</h3><table class="list"><tr><th>항목</th><th>현재</th><th>XP</th><th></th></tr>${skills}</table>
        <h3>재능</h3><table class="list"><tr><th>항목</th><th></th><th>XP</th><th></th></tr>${talents}</table></div>
    </div></div>`;
}

// ------------------------------------------------------------------ shop

function shopView() {
  const run = ui.run!;
  const items = G.shopItems(run);
  const who = run.members.find(x => x.id === ui.shopMember) ?? run.members[0];
  ui.shopMember = who.id;
  return `<div class="sheet"><h2>${esc(G.regionName(run.region))} 상점 <small class="muted">골드 ${run.gold} · 명성 할인 ${Math.round(G.config.fame.levels[G.fameLevel(run.fame)].discount * 100)}%</small></h2>
    <div class="row">받을 사람 ${run.members.map(x => `<button class="${x.id === who.id ? "primary" : ""}" data-act="shopfor-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>
    ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}
    <table class="list" style="margin-top:10px"><tr><th>물건</th><th>종류</th><th>수치</th><th>값</th><th></th></tr>
    ${items.map(it => `<tr><td>${esc(it.name)}</td><td class="muted">${esc(it.category)}</td><td class="muted">${esc(it.stats)}</td><td>${it.price}</td>
      <td><button style="padding:2px 10px" data-act="buyitem-${encodeURIComponent(it.id)}" ${it.price > run.gold ? "disabled" : ""}>사기</button></td></tr>`).join("")}
    </table></div>`;
}

// ------------------------------------------------------------------ battle

let game: Phaser.Game | null = null;
const PLACEHOLDER: Record<string, string> = { Human: "human-swordsman", Dwarf: "dwarf-warrior", "High Elf": "elf-mage", "Wood Elf": "elf-mage", Halfling: "human-swordsman" };

function startFight(manual: boolean, quietly = false) {
  const run = ui.run!, step = ui.step;
  if (step?.kind !== "fight") return;
  const seed = (run.seed * 7919 + run.turn * 104729 + run.log.length) >>> 0;
  ui.before = G.snapshot(run);
  if (!manual) {
    const r = autoBattle(run, step.fight, seed);
    const o = G.finishFight(run, r);
    if (quietly && r.winner === "allies" && !run.ended) {   // a won minor fight is one log line
      feed(`${step.fight.label} — (자동) 승리${o.text ? ": " + o.text : ""}${o.chips.length ? " [" + o.chips.join(", ") + "]" : ""}`);
      settle(); render(); return;
    }
    ui.outcome = o; ui.clock.read = readMs();
    ui.outcome.chips.unshift(r.winner === "allies" ? "자동 전투 · 승리" : "자동 전투 · 전멸");
    feed(`${step.fight.label} — ${r.winner === "allies" ? "승리" : "전멸"}`, "major");
    ui.step = null; save(); render();
    if (r.winner === "allies") bossVictory(step.fight);
    return;
  }
  const b = createBattle(run, step.fight, seed, "manual");
  const sprites: Record<string, string> = {};
  b.actors.forEach((a: any) => {
    sprites[a.id] = a.team === "allies" ? PLACEHOLDER[a.species] || "human-swordsman" : String(a.profileId || "").replace(/-swarm$/, "");
  });
  $("#battle-layer").hidden = false;
  runExternalBattle({
    battle: b, sprites, background: step.fight.background + (G.doomTier(run.doom) === 0 ? "-bright" : ""),
    onFinish: done => {
      $("#battle-layer").hidden = true;
      const res = battleResult(run, done);
      ui.outcome = G.finishFight(run, res); ui.clock.read = readMs();
      ui.step = null; save(); render();
      if (res.winner === "allies") bossVictory(step.fight);
    },
  });
  if (!game) game = new Phaser.Game({
    type: Phaser.AUTO, parent: "board", width: 1280, height: 848, pixelArt: true, backgroundColor: "#0b0a0e",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    scene: [BattleScene],
  });
}

// ------------------------------------------------------------------ events

function readJson(input: HTMLInputElement): Promise<any> {
  return new Promise((ok, fail) => {
    const f = input.files?.[0];
    if (!f) return fail(Error("파일이 없습니다."));
    const r = new FileReader();
    r.onload = () => { try { ok(JSON.parse(String(r.result))); } catch { fail(Error("JSON 파일이 아닙니다.")); } };
    r.readAsText(f);
  });
}

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function act(name: string, el: HTMLElement) {
  const run = ui.run;
  const val = (f: string) => (document.querySelector(`[data-f="${f}"]`) as HTMLInputElement | HTMLSelectElement | null)?.value ?? "";
  try {
    ui.error = "";
    if (name === "new") { ui.draft = [null]; ui.run = null; ui.step = null; ui.outcome = null; return go("create"); }
    if (name === "continue") { ui.run = loadSaved(); ui.step = null; ui.outcome = null; ui.feed = []; ui.clock.acc = TURN_MS; return go("play"); }
    if (name === "title") return go("title");
    if (name === "play") return go("play");
    if (name === "map") { const m = $("#map-layer"); if (m) { m.remove(); return; } document.body.insertAdjacentHTML("beforeend", mapLayer()); (document.querySelector("#map-layer") as HTMLElement).onclick = () => document.querySelector("#map-layer")?.remove(); return; }
    if (name === "shop") return go("shop");
    if (name === "growth") return go("growth");
    if (name === "export" && run) return download(`old-world-company-${run.turn}.json`, G.save(run));
    if (name === "add-slot") { ui.draft.push(null); return render(); }
    if (name.startsWith("forge-")) { ui.forge = newForge(Number(name.slice(6))); return go("forge"); }
    if (name === "fg-close") { ui.forge = null; return go("create"); }
    if (name.startsWith("portrait-") && run) {
      const m = run.members.find(x => x.id === name.slice(9));
      if (m) { const f = newForge(0); f.S = m.state; f.photoOpen = true; ui.photoEdit = { ...f, memberId: m.id }; }
      return render();
    }
    if (name === "photo-close") { if (ui.photoEdit?.photo?.url) URL.revokeObjectURL(ui.photoEdit.photo.url); ui.photoEdit = null; return render(); }
    if (name.startsWith("fg-photo") && ui.photoEdit && ui.view !== "forge") {
      const p = ui.photoEdit, m = run?.members.find(x => x.id === p.memberId);
      p.msg = "";
      forgeAct(p, name.slice(3), el);
      if (m && (name === "fg-photo-save" || name === "fg-photo-remove")) { delete m.portrait; save(); }   // the character's own portrait wins
      if (!p.photoOpen && name !== "fg-photo-remove") ui.photoEdit = null;
      else if (name === "fg-photo-remove") p.photoOpen = true;
      return render();
    }
    if (name.startsWith("fg-") && ui.forge) {
      const done = forgeAct(ui.forge, name.slice(3), el);
      if (done) { ui.draft[ui.forge.slot] = done; ui.forge = null; return go("create"); }
      if (name === "fg-step") window.scrollTo(0, 0);
      return render();
    }
    if (name.startsWith("drop-")) { ui.draft.splice(Number(name.slice(5)), 1); return render(); }
    if (name.startsWith("roll-")) {
      const i = Number(name.slice(5));
      const taken = ui.draft.filter(Boolean).map((s: any) => s.profile.name);
      ui.draft[i] = G.randomCharacter({ species: val(`species-${i}`) || undefined, careerId: val(`career-${i}`) || undefined, name: val(`name-${i}`).trim() || undefined }, taken);
      return render();
    }
    if (name === "begin") {
      const [hero, ...companions] = ui.draft;
      if (!hero) throw Error("주인공을 먼저 만드세요.");
      ui.run = G.createRun({ hero, companions: companions.filter(Boolean) });
      ui.step = null; ui.outcome = null; ui.feed = []; ui.clock.acc = TURN_MS; save();
      return go("play");
    }
    if (!run) return;
    if (name.startsWith("choose-")) {
      const i = Number(name.slice(7));
      if (ui.step && G.weightOf(ui.step) !== "major") return minorChoice(i);
      const v = ui.step?.kind === "event" ? ui.step.view : null;
      ui.before = G.snapshot(run); ui.outcome = G.choose(run, i); ui.step = null; ui.clock.read = readMs(); save();
      if (v) feed(`${v.title} — ${v.choices.find(c => c.i === i)?.label ?? ""}`, "major");
      return render();
    }
    if (name === "next") { ui.outcome = null; settle(); return render(); }
    if (name === "pass" && ui.step?.kind === "event") { const t = ui.step.view.title; G.pass(run); feed(`${t} — 흘려보냈다`, "quiet"); settle(); return render(); }
    if (name === "skip") { if (!ui.step && !ui.outcome) advanceOne(); return render(); }
    if (name === "pause") { ui.clock.paused = !ui.clock.paused; return render(); }
    if (name === "auto") { ui.clock.auto = !ui.clock.auto; saveClock(); return render(); }
    if (name.startsWith("speed-")) { ui.clock.speed = Number(name.slice(6)); saveClock(); return render(); }
    if (name === "guide-close") { ui.guideClosed = true; try { localStorage.setItem("owc-guide", "1"); } catch { /* fine */ } return render(); }
    if (name === "fight-manual") return startFight(true);
    if (name === "fight-auto") return startFight(false);
    if (name === "tab-party" || name === "tab-log" || name === "tab-journal") { ui.tab = name.slice(4) as any; return render(); }
    if (name.startsWith("dismiss-")) {
      // two clicks instead of confirm() (dialogs may be blocked where the page is embedded)
      const id = name.slice(8);
      if (ui.confirmDismiss === id) { G.dismiss(run, id); ui.confirmDismiss = ""; save(); } else ui.confirmDismiss = id;
      return render();
    }
    if (name.startsWith("rune-start-")) {
      const id = name.slice(11), [target, key] = val(`rune-target-${id}`).split("|");
      G.startRuneJob(run, id, target, key, Number(val(`rune-no-${id}`)));
      save(); return render();
    }
    if (name.startsWith("rune-cancel-")) { G.cancelRuneJob(run, name.slice(12)); save(); return render(); }
    if (name.startsWith("grow-")) { ui.growthMember = name.slice(5); return render(); }
    if (name.startsWith("growfor-")) { ui.growthMember = name.slice(8); return go("growth"); }
    if (name.startsWith("buy-")) {
      const [, type, key] = name.match(/^buy-(\w+)-(.*)$/)!;
      const m = run.members.find(x => x.id === ui.growthMember)!;
      E.buy(R, m.state, type, decodeURIComponent(key)); save(); return render();
    }
    if (name === "promote") { const m = run.members.find(x => x.id === ui.growthMember)!; const why = G.promoteBlock(m.state); if (why) throw Error(why); E.promote(m.state, R); G.ensureMount(m.state); save(); return render(); }
    if (name.startsWith("shopfor-")) { ui.shopMember = name.slice(8); return render(); }
    if (name.startsWith("buyitem-")) { G.buy(run, ui.shopMember, decodeURIComponent(name.slice(8))); save(); return render(); }
  } catch (e) {
    ui.error = (e as Error).message;
    if (ui.view === "forge" && ui.forge) ui.forge.msg = ui.error;
    else if (ui.photoEdit) ui.photoEdit.msg = ui.error;
    render();
  }
}

function bind(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-act]").forEach(el => {
    const name = el.dataset.act!;
    if (el instanceof HTMLInputElement && el.type === "file") {
      el.onchange = async () => {
        try {
          if (name === "import") { ui.run = G.load(JSON.stringify(await readJson(el))); ui.step = null; ui.outcome = null; save(); go("play"); }
          else if (name.startsWith("workshop-")) {
            const s = await readJson(el);
            if (!s?.finalized || !s.profile || !s.career) throw Error("완성된 공방 캐릭터 저장 파일이 아닙니다.");
            E.validateImport(R, s);
            s.trained = s.trained || {};
            ui.draft[Number(name.slice(9))] = s; render();
          }
        } catch (e) { ui.error = (e as Error).message; render(); }
      };
    } else el.onclick = () => act(name, el);
  });
  root.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-fg]").forEach(el => {
    const f = ui.view === "forge" ? ui.forge : ui.photoEdit;
    if (!f) return;
    if (el.dataset.fg === "photo-file") {
      el.onchange = async () => { try { await loadPhoto(f, (el as HTMLInputElement).files?.[0]); f.msg = ""; } catch (e) { f.msg = (e as Error).message; } render(); };
      return;
    }
    if (el.dataset.fg!.startsWith("photo-")) { el.oninput = () => { try { forgeInput(f, el); } catch (e) { f.msg = (e as Error).message; render(); } }; return; }
    const typing = el instanceof HTMLInputElement && el.type === "text" || (el instanceof HTMLInputElement && !el.type);
    const apply = (redraw: boolean) => { try { forgeInput(f, el); f.msg = ""; } catch (e) { f.msg = (e as Error).message; redraw = true; } if (redraw) render(); };
    if (typing && el.dataset.fg!.startsWith("profile-")) el.oninput = () => apply(false);   // names: no redraw while typing
    else el.onchange = () => apply(true);
  });
  root.querySelectorAll<HTMLSelectElement>("[data-f^='species-']").forEach(sel => {
    const i = Number(sel.dataset.f!.slice(8));
    sel.onchange = () => fillCareers(root, i);
    fillCareers(root, i);
  });
  root.querySelectorAll<HTMLSelectElement>("[data-f^='growth-']").forEach(sel => {
    sel.onchange = () => { if (ui.run) { G.setGrowth(ui.run, sel.dataset.f!.slice(7), sel.value as any); save(); render(); } };
  });
  root.querySelectorAll<HTMLSelectElement>("[data-f^='endeavour-']").forEach(sel => {
    sel.onchange = () => { if (ui.run) { G.setEndeavour(ui.run, sel.dataset.f!.slice(10), sel.value); save(); } };
  });
  animateDice(root);
}

// dev server only: play the boss scenes without a fight (window.__boss.victory({enemies:["skarsnik"]}))
if (import.meta.env.DEV) (window as any).__boss = { victory: bossVictory, entrance: bossCutin };
