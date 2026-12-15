// Campaign screens (DOM): title, company creation, the event loop, party, shop,
// battle hand-off and endings. All rules live in engine.ts; this file only shows them.
import Phaser from "phaser";
import { E, I18N, D, P } from "../rules/engine.js";
import { rules as R, ownedItems } from "../rules/builder.js";
import { BattleScene, runExternalBattle, currentExternal, forgetScene } from "../battle/BattleScene";
import * as G from "./engine";
import { autoBattle, battleResult, createBattle } from "./battle";
import DOOM_OMENS from "./data/doom-omens.json";
import { applyTextEdits } from "./textEdits";
import { ICON } from "./icons";
import { allyArt } from "../battle/sprites";

import * as FX from "./bossfx";
import WinRateWorker from "./winrate.worker?worker&inline";
import { newForge, forgeView, forgeAct, forgeInput, loadPhoto, paintPhoto, photoView, type Forge } from "./forge";

const SAVE_KEY = "owc-run";
const $ = (sel: string) => document.querySelector(sel) as HTMLElement;
const esc = (s: unknown) => String(I18N.koAbbr(s)).replace(/[&<>"']/g, (c: string) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ------------------------------------------------------------------ art

const ART = import.meta.glob("../../../docs/art/*.{webp,png,jpg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const art = (file: string) => ART[`../../../docs/art/${file}`];
// the workshop's enemy illustrations (docs/art/combatants), shown on the fight card (2026-12-10)
const COMBATANTS = import.meta.glob("../../../docs/art/combatants/*-thumb.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const enemyThumb = (id: string) => { const p = D.ENEMY_PROFILES.find((x: any) => x.id === id), c = p && P.combatPortrait(p); return c?.thumb ? COMBATANTS[`../../../docs/art/combatants/${String(c.thumb).split("/").pop()}`] || "" : ""; };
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
const PORTRAITS = import.meta.glob("../assets/portraits/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;   // companions' own portraits (2026-12-13)
/** Portrait: the player's picture, else the career illustration, else the delivered battle picture of that type, else the species art. */
function portraitOf(m: { state: any; portrait?: string }) {
  const s = m.state, cls = R.careers.find((c: any) => c.id === s.career)?.class;
  const code = allyArt({ art: s.profile?.art, species: s.species, careerClass: cls, careerId: s.career, gender: G.genderOf(s), mountProfile: s.mount?.mounted ? s.mount : null });
  // a woman is shown by her own stand before the career picture (the career pictures are drawn as men) — 2026-12-10
  const own = SPRITES[`../assets/sprites/${code}/idle.webp`];
  const mine = s.profile?.art?.startsWith("c-") ? PORTRAITS[`../assets/portraits/portrait-${s.profile.art.slice(2)}.webp`] : "";
  return m.portrait || s.portrait || mine || (code.endsWith("-f") && own) || art(`career-${s.career}.webp`) || own || art(SPECIES_ART[s.species]) || "";
}
/** Item grades in Total War colours (user 2026-12-10): white for plain gear, then green 수작 · blue 명작 · purple 걸작. */
const GRADE_CLS: Record<string, string> = { "수작": "g1", "명작": "g2", "걸작": "g3" };
const gradeOf = (name: string) => GRADE_CLS[String(name ?? "").split(" ")[0]] ?? "g0";
const iname = (name: string) => `<span class="${gradeOf(name)}">${esc(name)}</span>`;
/** A reward line takes the colour of the best grade it names. */
const chipGrade = (text: string) => /걸작/.test(text) ? "g3" : /명작/.test(text) ? "g2" : /수작/.test(text) ? "g1" : "";
const REGION_BG: Record<string, string> = { empire: "event-empire-town", ulthuan: "event-ulthuan-court", karaz: "event-karaz-gate" };

// ------------------------------------------------------------------ state

type View = "title" | "create" | "forge" | "play" | "shop" | "gear" | "hospital" | "base";
const ui = {
  view: "title" as View,
  run: null as G.Run | null,
  step: null as G.Step | null,
  outcome: null as G.Outcome | null,   // shown after a choice or a battle
  before: null as ReturnType<typeof G.snapshot> | null,  // resources before that choice/battle
  fightAuto: false,
  tab: "journal" as "party" | "journal" | "log",
  shopMember: "",
  gearMember: "",
  hospGrew: false,
  forgeSmith: "",
  baseTab: "" as string,                // the base building open on the base screen ("" = the grounds)
  shopTab: "buy" as "buy" | "sell",
  draft: [] as (any | null)[],         // company being created: [hero, companions...]
  error: "",
  confirmDismiss: "",
  guideClosed: false,
  forge: null as Forge | null,         // a character being made step by step (workshop rules)
  photoEdit: null as (Forge & { memberId: string }) | null,   // a member's portrait being reframed during play
  cutin: null as G.FightRequest | null,  // the boss fight whose entrance was already shown
  preFight: null as { save: string; fight: G.FightRequest } | null,  // the run just before a fight (one retry per fight)
  retryOK: false,                      // the last fight was lost and may be fought once more
  startRegion: "",                     // chosen starting region ("" = random)
  careerPick: "",                      // the member whose career-change list is open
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
    else if (/^[1-5]$/.test(e.key)) act("speed-" + SPEEDS[Number(e.key) - 1], document.body);
  });
}

function go(view: View) { ui.view = view; ui.error = ""; render(); window.scrollTo(0, 0); }

function render() {
  try { draw(); } catch (e: any) {
    // never leave a black page: say what failed and offer a way out (a save from an older version, a broken state)
    console.error(e);
    $("#camp").innerHTML = `<div class="title"><div class="card"><h2>화면을 그리다 문제가 생겼습니다</h2>
      <p class="muted">${esc(String(e?.message || e))}</p>
      <div class="row" style="justify-content:center"><button class="primary" data-act="title">타이틀로</button><button data-act="wipe-save">브라우저에 남은 저장 지우기</button></div></div></div>`;
    $("#camp").querySelectorAll<HTMLElement>("[data-act]").forEach(el => el.onclick = () => {
      if (el.dataset.act === "wipe-save") { if (!confirm("브라우저에 저장된 모험을 지웁니다. 계속할까요?")) return; try { localStorage.removeItem(SAVE_KEY); } catch { /* fine */ } }
      ui.run = null; ui.step = null; ui.outcome = null; ui.view = "title"; render();
    });
  }
}

function draw() {
  const root = $("#camp");
  if (ui.view === "title") root.innerHTML = titleView();
  else if (ui.view === "create") root.innerHTML = createView();
  else if (ui.view === "forge" && ui.forge) root.innerHTML = forgeView(ui.forge, ui.forge.slot === 0 ? "주인공" : `동료 ${ui.forge.slot}`, sp => art(SPECIES_ART[sp]) || "");
  else if (ui.view === "shop") root.innerHTML = bar() + shopView();
  else if (ui.view === "hospital" || ui.view === "base") root.innerHTML = bar() + baseView();
  else if (ui.view === "gear") root.innerHTML = bar() + gearView();
  else root.innerHTML = bar() + playView();
  paintPhoto(ui.view === "forge" ? ui.forge : ui.photoEdit);   // the portrait preview is drawn on its canvas after the page
  bind(root);
  // the whole screen darkens with the world: 0 고요 · 1 불안 · 2 암흑 · 3 종말 직전 (title and creation stay clean)
  document.body.dataset.doom = ui.run && !ui.run.ended && ["play", "shop", "gear", "hospital", "base"].includes(ui.view) ? String(G.doomTier(ui.run.doom)) : "0";
  doomWatch();
  if (ui.view === "play" && ui.step?.kind === "fight" && ui.cutin !== ui.step.fight) { ui.cutin = ui.step.fight; bossCutin(ui.step.fight); }
}

// ------------------------------------------------------------------ doom omen (user 2026-12-12)

/** When the world falls to a darker Doom tier, the screen dims like a guttering torch and the omen line shows
 *  (data/doom-omens.json, written by the user in the dialogue editor). A loaded or restarted run never plays it. */
const OMENS = (DOOM_OMENS as any).omens as Record<string, { title: string; text: string }>;
applyTextEdits("omens", OMENS);
const omenSeen = { run: null as G.Run | null, tier: 0 };
function doomWatch() {
  const run = ui.run;
  if (!run || run.ended || ui.view !== "play") return;
  const t = G.doomTier(run.doom);
  if (omenSeen.run !== run) { omenSeen.run = run; omenSeen.tier = t; return; }
  if (t > omenSeen.tier && OMENS[t]) doomOmen(OMENS[t]);
  omenSeen.tier = t;
}
function doomOmen(o: { title: string; text: string }) {
  document.getElementById("doom-omen")?.remove();
  const el = document.createElement("div");
  el.id = "doom-omen";
  el.innerHTML = `<div class="torch"></div><div class="omen"><h2>${esc(o.title)}</h2><p>${esc(o.text)}</p></div>`;
  const done = () => { el.classList.add("out"); setTimeout(() => el.remove(), 900); };
  el.addEventListener("click", done);
  document.body.appendChild(el);
  setTimeout(done, 5200);
}

// ------------------------------------------------------------------ boss scenes (src/campaign/bossfx.ts)

const bossTitle = (id: string) => G.enemyName(id).replace(/\s*·\s*\d+판 환산$/, "");
const bossOf = (f: G.FightRequest) => { const B = G.config.bosses ?? {}; const id = f.enemies.find(e => B[e]); return id ? { id, b: B[id] } : null; };

/** A named boss's entrance before the fight: its symbol fills the screen, then its name, its line and who stands against it. */
function bossCutin(f: G.FightRequest) {
  const x = bossOf(f), scene = x && FX.ENTRANCES[x.b.scene];
  if (!x || !scene || !ui.run) return;
  FX.play(scene, { name: bossTitle(x.id), epithet: x.b.epithet, shout: x.b.shout, power: x.b.power, label: f.label, party: ui.run.members.map(m => G.nameOf(m)) });
}

/** A named boss fell: its symbol breaks, then the world's answer and the outcome as a news line. */
function bossVictory(f: G.FightRequest, chips: string[] = []) {
  const x = bossOf(f), scene = x && FX.DEFEATS[x.b.victory];
  if (!x || !scene) return;
  FX.play(scene, { headline: x.b.headline ?? `${bossTitle(x.id)} 쓰러지다`, caption: x.b.caption ?? "", power: x.b.power, where: x.b.where ?? "",
    chips: chips.filter(c => !/자동 전투/.test(c)).slice(0, 5) });
}

// ------------------------------------------------------------------ title

/** The title's "continue" label; a save whose hero has died (the story ended) has no hero to name. */
function savedLabel(saved: G.Run): string {
  try {
    const hero = G.hero(saved);
    return hero && !saved.ended ? `이어하기 · ${esc(G.dateLabel(saved))} · ${esc(G.nameOf(hero))}`
      : hero && saved.ended?.retired ? `은퇴한 모험 열기 · ${esc(G.dateLabel(saved))} · ${esc(G.nameOf(hero))}` : `지난 모험의 결말 보기 · ${esc(G.dateLabel(saved))}`;
  } catch { return "지난 저장 열기"; }
}

function titleView() {
  const saved = loadSaved();
  return `<div class="title-bg" style="background-image:url('${uiArt("title")}')"></div><div class="title">
    <h1>Old World Company</h1>
    <p class="muted">워해머 판타지 세계에서 모험단을 이끌고 스무 해를 살아남는 이야기</p>
    <div class="card">
      <button class="primary" data-act="new">새 모험단</button>
      ${saved ? `<button data-act="continue">${savedLabel(saved)}</button>` : ""}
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
    <p class="muted" style="font-size:13px;margin:6px 0">운드 ${d.wounds} · 운명점 ${d.fate} · 행운점 ${d.fortune} · 경험치 ${s.xp}<br>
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
    ${s ? `<h3 style="margin-top:10px">${esc(s.profile.name)} <small class="muted">${SPECIES_KO[s.species]} ${G.genderOf(s) === "female" ? "여성" : "남성"} · ${esc(careerName(s))}</small></h3>${sheet(s)}` : `<p class="muted">아직 만들지 않았습니다.</p>`}
  </div>`;
}

function createView() {
  if (!ui.draft.length) ui.draft = [null];
  return `<div class="sheet">
    <h2>모험단 만들기</h2>
    <p class="muted"><b>직접 만들기</b>를 누르면 워해머 공방과 같은 순서(종족 → 커리어 → 능력치 → 기술 → 재능 → 장비 → 이름)로 한 단계씩 만듭니다.
      종족·커리어만 정하고 <b>무작위로 굴리기</b>를 해도 되고, 공방에서 만든 캐릭터를 저장 파일(.json)로 불러와도 됩니다. 직접 만든 동료는 지금만 넣을 수 있습니다. 이후 동료는 이야기 속에서 만나는 인물들입니다.</p>
    <div class="grid2">${ui.draft.map((_, i) => slotView(i)).join("")}</div>
    <div class="row" style="margin-top:10px"><span>시작 지역</span><select data-f="start-region"><option value="">무작위</option>${G.startRegions().map(r => `<option value="${r}" ${ui.startRegion === r ? "selected" : ""}>${esc(G.regionName(r))}</option>`).join("")}</select></div>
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
    `<optgroup label="${CLASS_KO[k] || k}">${cs.map(c => `<option value="${c.id}">${esc(G.careerTitle(c.id))}</option>`).join("")}</optgroup>`).join("");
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
    <span class="res doom" title="파멸 · ${esc(G.doomName(run.doom))}">${ICON.doom}<b>${run.doom}</b> <span class="muted">${esc(G.doomName(run.doom))}</span></span>
    <span class="res" title="명성">${ICON.fame}<b>${esc(G.fameName(run.fame))}</b></span>
    <span class="res muted">성향 ${esc(G.alignLabel(run.align))}</span>
    <span class="spacer"></span>
    <button class="quiet" data-act="map">지도</button>
    <button class="quiet" data-act="play">모험</button>
    <button class="quiet" data-act="shop">상점</button>
    <button class="quiet" data-act="base">본거지</button>
    <button class="quiet" data-act="gear" title="능력치 · 기술 · 재능 · 장비">캐릭터 시트</button>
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
  resolveMinor();
}

/** Small events need no decision and get no card (GPT follow-up 2026-12-10: the card's countdown and "흘려보낸다"
 *  vanished before they could be used): the choice that fits the hero's leaning is taken at once and logged as one
 *  line. Main story, major quests and fights still stop and wait for the player. */
function resolveMinor(): boolean {
  const run = ui.run!, step = ui.step;
  if (step?.kind !== "event" || G.weightOf(step) === "major") return false;
  if (G.weightOf(step) === "quiet") {
    const o = G.choose(run, step.view.choices[0].i);
    feed(`${step.view.title}${o.text ? " — " + o.text : ""}`, "quiet");
    settle(); return true;
  }
  const i = G.autoPick(run, step.view);
  if (i >= 0) { minorChoice(i, true, false); return true; }
  G.pass(run); feed(`${step.view.title} — 흘려보냈다`, "quiet");
  settle(); return true;
}

function feed(text: string, tone?: string) {
  ui.feed.push({ date: G.dateLabel(ui.run!), text, tone });
  if (ui.feed.length > 60) ui.feed.splice(0, ui.feed.length - 60);
}

/** After a step is resolved: a fight or a chained event follows at once, otherwise the season runs on. */
function settle() {
  const run = ui.run!;
  ui.step = null; ui.clock.acc = 0;
  if (run.ended) ui.step = G.advance(run);   // the end shows at once, not after another season
  else if (run.pending || run.queue.length) advanceOne();
  save();
}

/** The clock: called ~10 times a second. Big choices, fights, results and other screens stop it. */
function tick(dt: number) {
  const run = ui.run, c = ui.clock;
  if (ui.view !== "play" || !run || c.paused || document.hidden || ui.photoEdit || document.getElementById("cutin")) return;
  if (!$("#battle-layer")?.hidden) return;
  if (ui.outcome) {
    if (ui.retryOK) return;
    c.read -= dt;
    if (c.read <= 0 && !run.ended) { ui.outcome = null; settle(); render(); } else bars();
    return;
  }
  const step = ui.step;
  // a fight that came out of a minor event is fought automatically and logged
  if (step?.kind === "fight" && step.fight.eventKind === "common") { startFight(false, true); return; }
  if (!step) {
    c.acc += dt * c.speed;
    if (c.acc >= TURN_MS) { advanceOne(); render(); } else bars();
    return;
  }
  if (resolveMinor()) render();   // a small event left over (an old save): resolved at once
}

/** A minor choice resolves into the feed (no result card); its dice and changes become one line. */
function minorChoice(i: number, auto = false, draw = true) {
  const run = ui.run!, step = ui.step;
  if (step?.kind !== "event") return;
  const label = step.view.choices.find(c => c.i === i)?.label ?? "";
  const o = G.choose(run, i);
  feed(`${step.view.title} — ${auto ? "(자동) " : ""}${label}${o.text ? ": " + o.text : ""}${o.chips.length ? " [" + o.chips.join(", ") + "]" : ""}`);
  settle(); if (draw) render();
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
  return `${photoLayer()}<div class="main three"><aside class="partycol">${ui.run!.members.map(memberSlot).join("")}</aside><div class="stage">${ui.error ? `<div class="card err">${esc(ui.error)}</div>` : ""}${guideView()}${clockBar()}${feedView()}${stageView()}</div><div>${sideView()}</div></div>`;
}

function clockBar() {
  const c = ui.clock, run = ui.run!;
  const stopped = !!ui.outcome || (ui.step && G.weightOf(ui.step) === "major" && !run.ended);
  return `<div class="clock">
    <button class="quiet ${c.paused ? "on" : ""}" data-act="pause" title="스페이스">${c.paused ? "▶ 계속" : "❚❚ 일시정지"}</button>
    ${SPEEDS.map((x, k) => `<button class="quiet spd ${c.speed === x ? "on" : ""}" data-act="speed-${x}" title="${k + 1}">x${x}</button>`).join("")}
    <button class="quiet ${FX.soundOn() ? "on" : ""}" data-act="fxsound" title="보스 연출의 소리">연출 소리 ${FX.soundOn() ? "켜짐" : "꺼짐"}</button>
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
    <li><b>시간은 저절로 흐릅니다</b> (x1이면 1년에 1분). 메인 이야기·대형 퀘스트·전투 같은 <b>큰 선택</b>에서는 멈추고, <b>작은 일</b>은 당신의 성향대로 저절로 처리되어 기록에 남습니다. 스페이스로 일시정지, 1~5로 배속.</li>
    <li><b>이야기</b>: 지역마다 큰 줄기의 메인 이야기가 있고, 그 사이에 작은 사건이 끼어듭니다. 진행 상황은 오른쪽 <b>일지</b>와 위쪽 <b>지도</b>에서 볼 수 있습니다.</li>
    <li><b>선택지</b> 옆 꼬리표는 성향(질서·혼돈·선·악)과, 판정이 있으면 성공 확률을 보여 줍니다. 무엇이 달라질지는 고른 뒤에 알게 됩니다.</li>
    <li><b>모험단</b>은 왼쪽에 늘 보입니다. 모은 경험치는 매 턴 직업의 주력 능력치에 저절로 쓰이고, 승급 칸이 차면 저절로 승급합니다.</li>
    <li><b>엔데버</b>: 2개월마다 단원이 능력치 하나를 1씩 단련합니다. 초상화 아래 능력치 단추를 누르면 그 능력치를 단련합니다. <b>직업 변경</b>은 그 턴의 단련 대신 경험치를 내고 다른 일반 직업으로 바꿉니다. 아이언 브레이커·소드마스터 같은 <b>상위 직업</b>은 이야기 속 전직 사건으로만 됩니다.</li>
    <li><b>전투</b>에서 지면 한 번은 그 전투를 다시 치를 수 있습니다.</li>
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
      <div class="text"><div class="kind">${e.retired ? "은퇴" : "결말"}</div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>
      ${(() => { const b = G.baseEpilogue(run); return b.length ? `<p class="epilogue">${b.map(esc).join(" ")}</p>` : ""; })()}
      ${lifeView()}
      <div class="row">${e.retired ? `<button class="primary" data-act="keep-going" title="연한 없이 이어서 플레이합니다. 원할 때 일지에서 다시 은퇴할 수 있습니다.">은퇴를 미루고 계속 모험하기</button>` : ""}<button class="${e.retired ? "" : "primary"}" data-act="new">새 모험단</button></div></div></div>`;
  }
  if (step.kind === "fight") return fightView(step.fight);
  const v = step.view;
  const bg = bgUrl(v.bg) || bgUrl(REGION_BG[run.region]);
  const notes = "";   // turn notes (endeavour, growth) go to the feed
  const moveTo = v.id === "@move" ? (step as any).view.choices[0]?.label && Object.keys(MAP_POS).find(r => v.choices[0].label.startsWith(G.regionName(r))) : "";
  if (moveTo) return `<div class="card">${notes}<h2>${esc(v.title)}</h2><p>${esc(v.text)}</p>${mapBoard(moveTo)}
    <div class="choices" style="margin-top:10px">${v.choices.map(c => `<button class="choice" data-act="choose-${c.i}"><span>${esc(c.label)}</span></button>`).join("")}</div></div>`;
  const minor = G.weightOf(step) === "minor";
  return `<div class="card event ${minor ? "minor" : "major"}${v.figure && art(v.figure) ? " has-figure" : ""}"><div class="bg ${bg ? "" : "none"}" style="background-image:url('${bg}')"></div>${v.figure && art(v.figure) ? `<img class="ev-figure" src="${art(v.figure)}" alt="">` : ""}
    <div class="text"><div class="kind">${minor ? "작은 일" : KIND_KO[v.kind] || "큰 선택"}</div><h2>${esc(v.title)}</h2><p>${esc(v.text)}</p>
    ${minor ? `<div class="meter countdown" id="minor-bar" title="시간이 지나면 흘려보낸다"><i style="width:${Math.max(0, ui.clock.wait / MINOR_MS * 100)}%"></i></div>` : ""}
    ${v.id === "black-market" ? marketPanel() : ""}
    ${v.detail?.length ? `<div class="ev-detail">${v.detail.map(d => `<div class="spec"><b>${esc(d.title)}</b><ul>${d.lines.map(l => `<li class="${/^저주/.test(l) ? "curse" : /^·/.test(l) ? "sub" : ""}">${esc(l)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
    <div class="choices">${v.choices.map(c => `<button class="choice" data-act="choose-${c.i}" ${c.locked ? "disabled" : ""}>
      <span>${esc(c.label)}${c.locked ? ` <small class="muted">(${esc(c.locked)})</small>` : ""}</span>
      <span class="tags">${alignTags(c.align)}${c.chance != null ? `<span class="tag" title="${esc(c.check || "")}">성공 확률 ${c.chance}%</span>` : ""}</span></button>`).join("")}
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
  row(ICON.doom, "파멸", b.doom, run.doom);
  row(ICON.fame, "명성", b.fame, run.fame);
  const xpGain = run.members.map(m => m.state.xp - (b.xp[m.id] ?? m.state.xp)).filter(n => n > 0);
  if (xpGain.length) rows.push(`<div class="delta up"><span class="ico">✦</span><span>경험</span><b>전원 경험치 +${Math.max(...xpGain)}</b></div>`);
  return rows.length ? `<div class="deltas">${rows.join("")}</div>` : "";
}
/** Chips that the before/after table already shows are left out. */
const SHOWN = /^(골드|인간 평판|드워프 평판|엘프 평판|파멸|명성|경험치) /;

function outcomeView(o: G.Outcome) {
  const rest = o.chips.filter(c => !SHOWN.test(c));
  return `<div class="card">
    ${o.roll ? diceView(o.roll) : ""}
    ${o.text ? `<p style="white-space:pre-wrap">${esc(o.text)}</p>` : ""}
    ${deltaView()}
    ${rest.length ? `<div class="chips">${rest.map(c => `<span class="chip ${chipGrade(c)}">${esc(c)}</span>`).join("")}</div>` : ""}
    ${ui.retryOK ? `<p class="muted">이 전투는 한 번 다시 치를 수 있다. 다시 싸우면 전투 직전으로 돌아간다.</p>` : ""}
    <div class="row">${ui.retryOK ? `<button class="primary" data-act="retry">다시 싸운다 (한 번)</button>` : ""}<button class="${ui.retryOK ? "" : "primary"}" data-act="next">${o.fight ? "전투 준비" : ui.retryOK ? "결과를 받아들인다" : "계속"}</button>
      <div class="meter" id="read-bar" style="flex:1" title="잠시 뒤 저절로 넘어간다"><i style="width:${Math.max(0, ui.clock.read / readMs() * 100)}%"></i></div></div></div>`;
}

/** d100 shown as two d10 faces (tens, units), rolling before they settle (city-year style: owner and verdict on the die). */
function diceView(r: G.Roll) {
  const tens = Math.floor((r.roll % 100) / 10), units = r.roll % 10;
  return `<div class="dice rolling" data-roll="${r.roll}" data-ok="${r.ok ? 1 : 0}">
    <div><div class="who">${esc(r.who)} · ${esc(r.label)}</div><div class="who">목표 ${r.target} 이하</div></div>
    <div class="faces"><div class="face" data-final="${tens}">?</div><div class="face" data-final="${units}">?</div></div>
    <div class="verdict ${r.ok ? "ok" : "no"}" style="visibility:hidden">${r.roll} · ${r.ok ? "성공" : "실패"} (성공 등급 ${r.sl >= 0 ? "+" : ""}${r.sl})</div></div>`;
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

/** The end of a life, told plainly: the age it began and ended, how, and what the company left behind. */
function lifeView() {
  const run = ui.run!, L = G.lifeSummary(run);
  const span = `${L.years}년${L.months ? ` ${L.months}개월` : ""}`;
  const head = L.damned ? `${esc(L.name)}, ${L.startAge}세에 길을 떠나 ${L.endAge}세에 혼돈에 넘어갔다.`
    : L.died
    ? `${esc(L.name)}, ${L.startAge}세에 길을 떠나 ${L.endAge}세에 ${L.cause ? `「${esc(L.cause)}」에서 ` : ""}쓰러졌다.`
    : run.ended?.retired ? `${esc(L.name)}, ${L.startAge}세에 길을 떠나 ${L.endAge}세에 무기를 내려놓고 은퇴했다.`
    : `${esc(L.name)}, ${L.startAge}세에 길을 떠나 ${L.endAge}세까지 살아남았다.`;
  const comp = (st: string) => L.companions.filter(c => c.stage === st).map(c => esc(c.name)).join(", ");
  const rows = [
    ["모험", `${span} · ${esc(L.species ? SPECIES_KO[L.species] : "")} · ${esc(L.career)}${L.title ? ` · ${esc(L.title)}` : ""}`],
    ["다녀간 곳", L.main.map(m => `${esc(m.region)} ${m.done}/${m.total}`).join(" · ") || "-"],
    ["대형 퀘스트", L.majors.map(esc).join(", ") || "없음"],
    ["함께한 동료", comp("joined") || "없음"],
    ...(comp("dead") ? [["먼저 간 동료", comp("dead")]] : []),
    ...(L.lost.length ? [["잃은 단원", L.lost.map(esc).join(", ")]] : []),
    ["명성 · 평판", `${esc(L.fame)} · 인간 ${L.rep.human} · 드워프 ${L.rep.dwarf} · 엘프 ${L.rep.elf}`],
    ["세상의 파멸", `${L.doom} (${esc(G.doomName(L.doom))})`],
  ];
  return `<div class="life"><p class="life-head">${head}</p><table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</table></div>`;
}

function fightView(f: G.FightRequest) {
  const names = f.enemies.map(id => G.enemyName(id)).join(", ");
  return `<div class="card">
    <div class="kind muted">전투</div><h2>${esc(f.label)}</h2>
    <p>적: ${esc(names)}${f.doomTier ? ` <span class="muted">(파멸 ${f.doomTier}단계 · 적 강화)</span>` : ""}</p>
    ${(() => { const seen = [...new Set(f.enemies)].map(id => ({ id, src: enemyThumb(id) })).filter(x => x.src); return seen.length ? `<div class="foe-row">${seen.map(x => `<figure><img src="${x.src}" alt=""><figcaption>${esc(G.enemyName(x.id))}</figcaption></figure>`).join("")}</div>` : ""; })()}
    ${f.note ? `<p><b>${esc(f.note)}</b></p>` : ""}
    ${f.hold ? `<p>목표: <b>${f.hold}라운드 버티기</b> (적을 다 쓰러뜨려도 이긴다)</p>` : ""}
    ${f.solo ? `<p class="muted">${esc(f.solo)}</p>` : ""}
    ${f.support ? `<p class="muted">${esc(f.support)}</p>` : ""}
    <p class="winrate" id="winrate">${esc(winRateText())}</p>
    <div class="row"><button class="primary" data-act="fight-manual">직접 지휘</button><button data-act="fight-auto">자동 전투</button></div></div>${(setTimeout(() => winRateKick(f), 0), "")}`;
}

/** Auto-battle win rate before a fight (user 2026-12-12): WR_N simulated auto battles on a copy of the run. They run in a
 *  worker (2026-12-13: on the page's thread a boss battle took up to 0.8 s each and a boss's entrance stuttered); where a
 *  worker cannot start, one battle per tick on the page, waiting while a boss scene plays. The real battle's seed and
 *  the run's dice are untouched. */
const WR_N = 20;   // user 2026-12-14: 20 mock battles (was 40)
const WR = { key: "", wins: 0, n: 0, timer: 0 as any, worker: null as Worker | null, noWorker: false };
function winRateText() {
  return WR.n < WR_N ? `자동 전투 승률 계산 중… (${WR.n}/${WR_N})` : `자동 전투 승률 약 ${Math.round(WR.wins / WR.n * 100)}% (모의 전투 ${WR.n}번)`;
}
/** The battle begins: the mock battles stop at once (2026-12-14: they went on during the fight, a daemon's taking up to
 *  0.8 s each on the page where a worker cannot start). */
function winRateStop() { clearTimeout(WR.timer); WR.worker?.terminate(); WR.worker = null; WR.key = ""; }
function winRateKick(f: G.FightRequest) {
  const run = ui.run; if (!run) return;
  const key = `${run.turn}|${run.log.length}|${f.label}|${f.enemies.join(",")}|${run.members.map(m => m.id).join(",")}`;
  const paint = () => { const el = document.getElementById("winrate"); if (el) el.textContent = winRateText(); };
  if (WR.key === key) return paint();
  clearTimeout(WR.timer); WR.worker?.terminate(); WR.worker = null;
  Object.assign(WR, { key, wins: 0, n: 0 });
  const json = G.save(run), anvil = run.anvilSupport;
  const onPage = () => {
    const tick = () => {
      if (WR.key !== key || ui.step?.kind !== "fight") return;
      if (document.getElementById("cutin")) { WR.timer = setTimeout(tick, 250); return; }   // a boss scene is playing: wait
      const sim = G.load(json); sim.anvilSupport = anvil;
      try { if (autoBattle(sim, f, (WR.n + 1) * 2654435761 >>> 0).winner === "allies") WR.wins++; } catch { /* a failed sim counts as a loss */ }
      WR.n++; paint();
      if (WR.n < WR_N) WR.timer = setTimeout(tick, 16);
    };
    WR.timer = setTimeout(tick, 0);
  };
  if (WR.noWorker || typeof Worker === "undefined") return onPage();
  try {
    const w = new WinRateWorker(); WR.worker = w;
    w.onmessage = (e: MessageEvent) => {
      if (WR.key !== e.data.key || WR.worker !== w) return;
      if (ui.step?.kind !== "fight") { w.terminate(); WR.worker = null; WR.key = ""; return; }   // the battle began: stop
      WR.wins = e.data.wins; WR.n = e.data.n; paint();
      if (WR.n >= WR_N) { w.terminate(); if (WR.worker === w) WR.worker = null; }
    };
    w.onerror = () => { w.terminate(); if (WR.worker !== w) return; WR.worker = null; WR.noWorker = true; if (WR.key === key) { WR.wins = 0; WR.n = 0; onPage(); } };
    w.postMessage({ key, json, anvil, fight: JSON.parse(JSON.stringify(f)), n: WR_N });
  } catch { WR.noWorker = true; onPage(); }
}

// ------------------------------------------------------------------ side panel

function sideView() {
  const run = ui.run!;
  const tabs = `<div class="tabs"><button class="${ui.tab !== "log" ? "on" : ""}" data-act="tab-journal">일지</button><button class="${ui.tab === "log" ? "on" : ""}" data-act="tab-log">기록</button></div>`;
  if (ui.tab === "log") return `<div class="card">${tabs}<div class="log">${[...run.log].reverse().map(l => `<div>${l.turn}턴 · ${esc(l.text)}</div>`).join("")}</div></div>`;
  const retire = run.endless && !run.ended ? `<div class="row" style="margin-top:10px"><button class="quiet" data-act="retire" ${G.retireBlock(run) ? `disabled title="${esc(G.retireBlock(run))}"` : `title="모험단이 길을 접습니다. 은퇴한 뒤에도 다시 이어 갈 수 있습니다."`}>은퇴하기</button><small class="muted">스무 해를 넘겨 모험 중</small></div>` : "";
  const ci = G.crisisInfo(run);
  const crisis = ci.started ? `<div class="crisis on" title="대형 퀘스트(지역마다 하나)를 마치면 파멸을 되돌릴 수 있다">후반 위기 · 파멸 자동 상승 <b>+${ci.added}</b> / ${ci.total}${ci.ward ? ` · 대형 퀘스트로 막아 둔 몫 ${ci.ward}` : ""}</div>`
    : ci.inYears <= 3 ? `<div class="crisis" title="이때부터 파멸이 저절로 오른다. 대형 퀘스트를 미리 끝내 두면 그만큼 막는다">후반 위기까지 ${ci.inYears}년${ci.ward ? ` · 막아 둔 몫 ${ci.ward}` : ""}</div>` : "";
  return `<div class="card">${tabs}${crisis}${journalView()}${retire}</div>`;
}

const STAT_SHORT: Record<string, string> = { WS: "무기", BS: "사격", S: "근력", T: "강인", I: "주도", Ag: "민첩", Dex: "손재", Int: "지능", WP: "의지", Fel: "친화" };
/** What a member is doing this season, in a few words. */
function endeavourLabel(m: G.Member) {
  const job = ui.run!.runeJobs?.find(j => j.smith === m.id);
  if (job) return `룬 작업 · ${G.runeName(job.rune)} (성공 등급 ${job.sl}/${job.need})`;
  if (m.endeavour.startsWith("career:")) { const c = G.careerOptions(m).find(x => x.id === m.endeavour.slice(7)); return `직업 변경 → ${c?.name ?? "?"} (경험치 ${G.careerChangeCost(m.state, m.endeavour.slice(7))})`; }
  if (m.endeavour === "auto") return "알아서 단련 (주력 능력치 중 낮은 것부터)";
  return `${G.statName(m.endeavour)} 단련`;
}
/** One member in the party column: portrait, career and stats, the endeavour now, and the buttons to pick it. */
function memberSlot(m: G.Member) {
  const s = m.state, run = ui.run!, job = run.runeJobs?.find(j => j.smith === m.id);
  const sub = m.companion ? (m.support ? "임시 동행 · 뒤에서 지원" : m.temp ? "임시 동행" : `정식 동료 · ${G.bondWord(run.companions?.[m.companion]?.bond ?? 0)}${({ spouse: " · 배우자", lover: " · 연인" } as any)[G.romanceOf(run, m.companion) ?? ""] ?? ""}`) : m.hero ? "주인공" : "단원";
  const stats = E.STATS.map((k: string) => `<span class="st"><i>${STAT_SHORT[k] ?? k}</i><b>${G.totalStat(s, k)}</b></span>`).join("");
  const btns = E.STATS.map((k: string) => `<button class="eb ${m.endeavour === k ? "on" : ""}" data-act="endv-${m.id}-${k}" title="${G.statName(k)} 단련 (지금 ${G.baseStat(s, k)})">${STAT_SHORT[k] ?? k}</button>`).join("");
  const careers = G.careerOptions(m);
  return `<div class="slot ${m.hero ? "hero" : ""}">
    <div class="slot-top">
      ${m.temp ? `<div class="portrait" style="background-image:url('${portraitOf(m)}')"></div>` : `<div class="portrait edit" style="background-image:url('${portraitOf(m)}')" data-act="portrait-${m.id}" title="초상화 바꾸기"><span>바꾸기</span></div>`}
      <div class="slot-id"><div class="name">${esc(G.nameOf(m))}</div><small>${esc(sub)}</small>
        <div class="career">${SPECIES_KO[s.species]} ${G.genderOf(s) === "female" ? "여성" : "남성"} · ${esc(careerName(s))}</div>
        <div class="vit">운명 ${G.fateOf(s)} · 운드 ${E.derived(s).wounds} · 경험치 ${s.xp}${s.corruption || s.mutations?.length ? ` · <span style="color:#c58bd8">오염 ${s.corruption || 0}/${G.corruptionCap(s)}${s.mutations?.length ? ` · 변이 ${s.mutations.length}` : ""}</span>` : ""}</div>
        ${affinityLine(m)}
        ${(() => { const j = G.wornJewellery(m), bn = G.companyBanner(run); const bits = [j ? `${j.name}${j.runes.length ? ` (${j.runes.join(", ")})` : ""}` : "", bn?.member === m ? `깃발 ${bn.name}${bn.runes.length ? ` (${bn.runes.map(n => G.runeName(n)).join(", ")})` : ""}` : ""].filter(Boolean); return bits.length ? `<div class="vit muted" style="font-size:11px">${esc(bits.join(" · "))}</div>` : ""; })()}</div>
    </div>
    <div class="stgrid">${stats}</div>
    <div class="endv-now">엔데버 · <b>${esc(endeavourLabel(m))}</b></div>
    ${job ? `<div class="row"><button class="quiet eb" data-act="rune-cancel-${m.id}">룬 작업 중단</button></div>` : `
    <div class="ebtns">${btns}<button class="eb ${m.endeavour === "auto" ? "on" : ""}" data-act="endv-${m.id}-auto" title="주력 능력치(직업이 반값으로 사는 능력치) 중 낮은 것부터 알아서 단련">알아서</button>
      ${careers.length ? `<button class="eb ${m.endeavour.startsWith("career:") ? "on" : ""}" data-act="careerpick-${m.id}">직업 변경</button>` : ""}</div>
    ${ui.careerPick === m.id ? `<div class="cpick">${careers.map(c => `<button class="eb ${m.endeavour === "career:" + c.id ? "on" : ""}" data-act="endv-${m.id}-career:${c.id}">${esc(c.name)} · 경험치 ${G.careerChangeCost(s, c.id)}</button>`).join("")}</div>` : ""}
    ${G.isRunesmith(m) ? runePanel(m, job) : ""}`}
    ${m.hero || m.temp ? "" : `<button class="quiet dismiss" data-act="dismiss-${m.id}">${ui.confirmDismiss === m.id ? "정말 내보내기 (한 번 더)" : "내보내기"}</button>`}
  </div>`;
}

/** Affinity toward the hero on the party card (user 2026-12-10): a bar with the number and its word; a quest
 *  companion travelling for one quest also shows what joining for good needs. */
function affinityLine(m: G.Member) {
  const run = ui.run!, a = G.affinityOf(run, m);
  if (!a) return "";
  const tip = a.kind === "bond" ? "퀘스트 동료의 관계도: 사건의 선택으로 오르내린다" : "신뢰: 주인공의 성향이 이 단원과 맞을수록 오르고, 0이 되면 떠난다";
  let join = "";
  if (m.companion && m.temp) {
    const r = G.recruitInfo(run, m.companion);
    join = `<div class="aff-join ${r.ok ? "ok" : ""}">${r.ok ? "정식 합류 가능" : "정식 합류 조건"} · 호감도 ${r.needBond} 이상 (지금 ${r.bond}) · 그 지역 종족 평판을 깎은 본편 선택 ${r.maxSlips}회 이하 (지금 ${r.slips}회)${r.eased ? ` <small>(${r.eased}로 완화)</small>` : ""}</div>`;
  }
  return `<div class="aff" title="${tip}"><span>호감도</span><div class="meter"><i style="width:${Math.max(0, Math.min(100, a.n))}%"></i></div><b>${a.n}</b><small>${esc(a.word)}</small></div>${join}`;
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
    return `<div class="stats">룬 작업: ${esc(G.runeName(job.rune))} → ${esc(t ? G.nameOf(t) : "?")} (성공 등급 ${job.sl}/${job.need}) <button class="quiet" style="font-size:12px;padding:1px 6px" data-act="rune-cancel-${m.id}">중단</button></div>`;
  }
  if (!run.anvilRunes) return `<div class="stats muted">룬 각인은 본거지의 대장간에서 한다${G.baseLevel(run, "forge") ? "" : " (아직 대장간이 없다)"}.</div>`;
  const runes = E.learnedRunes(m.state).filter((no: number) => Number(G.runeInfo(no)?.["필요 SL"]) > 0);
  // anything that takes runes (weapons, metal armour, jewellery, the battle standard), equipped or not
  const targets = run.members.flatMap(t => G.runeTargets(t).map(r => ({ v: `${t.id}|${r.key}`, l: `${G.nameOf(t)} · ${r.name} (${r.forms.join("·")})` })));
  return `<div class="row" style="margin-top:4px;font-size:12px"><span class="muted">룬 작업 (엔데버 대신)</span>
    <select data-f="rune-no-${m.id}">${runes.map((no: number) => `<option value="${no}">${esc(G.runeName(no))} (성공 등급 ${G.runeInfo(no)["필요 SL"]})</option>`).join("")}</select>
    <select data-f="rune-target-${m.id}">${targets.map(t => `<option value="${t.v}">${esc(t.l)}</option>`).join("")}</select>
    <button style="font-size:12px;padding:2px 8px" data-act="rune-start-${m.id}">시작</button>
    ${run.anvilRunes ? `<button style="font-size:12px;padding:2px 8px" data-act="rune-anvil-${m.id}" title="연장 판정 없이 바로 새긴다. 한 장비에 룬은 3개까지(셋의 법칙)">파멸의 모루로 바로 새기기 (남은 ${run.anvilRunes}회)</button>` : ""}</div>`;
}

/** Where each region sits on map.webp (percent of width/height). */
const MAP_POS: Record<string, [number, number]> = { ulthuan: [17, 38], empire: [60, 22], karaz: [78, 34] };

/** The journey board: regions on the map with their story progress, where the company is, and Doom darkening it. */
/** The map. With `travel`, every other region's mark is the way there (user 2026-12-14: click the region, not a button). */
function mapBoard(highlight?: string, travel?: Record<string, string>) {
  const run = ui.run!;
  const marks = Object.keys(MAP_POS).map(r => {
    const [x, y] = MAP_POS[r], done = G.mainDone(run, r), total = G.mainTotal(r);
    const majors = G.visibleMajors(run, r);
    const won = majors.filter(e => run.flags["done-" + e.id.replace(/^major-/, "")]).length;
    const here = run.region === r, known = run.visited.includes(r), why = travel?.[r];
    const go = travel && !here ? (why ? `<em class="map-go no">🔒 ${esc(why)}</em>` : `<em class="map-go">누르면 떠난다 · ${G.config.travel.turns * 2}개월</em>`) : "";
    return `<div class="map-mark ${here ? "here" : ""} ${highlight === r ? "target" : ""} ${travel && !here ? (why ? "locked" : "can-go") : ""}" style="left:${x}%;top:${y}%"${travel && !here && !why ? ` data-travel="${r}" role="button" tabindex="0"` : ""}>
      <b>${esc(G.regionName(r))}</b>${here ? " <span>· 모험단</span>" : ""}
      <small>${known ? `이야기 ${done}/${total}${majors.length ? ` · 대형 퀘스트 ${won}/${majors.length}` : ""}` : "아직 가 보지 않음"}</small>${go}</div>`;
  }).join("");
  const dark = Math.min(0.7, run.doom / 100 * 0.8);
  return `<div class="map-board"><img src="${uiArt("map")}" alt="구세계 지도"><div class="map-doom" style="opacity:${dark}"></div>${marks}</div>`;
}

function mapLayer() {
  const run = ui.run!;
  const why = ui.step?.kind === "fight" ? "전투를 마친 뒤 떠날 수 있습니다." : G.travelBlock(run);
  // each other region: "" when the road is open, else why not (a story to finish first, or the region still closed)
  const travel = Object.fromEntries(Object.keys(G.regions).filter(r => r !== run.region).map(r => [r, why ? "이어지는 일을 마친 뒤" : G.regionLock(run, r) ? "아직 길이 닫혀 있다" : ""]));
  const locks = Object.keys(G.regions).filter(r => r !== run.region).map(r => G.regionLock(run, r)).filter(Boolean);
  return `<div id="map-layer"><div class="card">${mapBoard(undefined, travel)}
    <p class="map-info">지금 있는 곳: <b>${esc(G.regionName(run.region))}</b> · 파멸 ${run.doom} (${esc(G.doomName(run.doom))}) <span class="muted">— 갈 지역을 지도에서 누르세요. 길 위의 ${G.config.travel.turns * 2}개월 동안 사건은 없고 단련·성장·주문 도착은 평소처럼 진행됩니다. 임시 동행은 자기 지역을 떠나면 돌아갑니다. 바깥을 누르면 닫힙니다.</span></p>
    ${why ? `<p class="map-info" style="color:var(--bad)">${esc(why)}</p>` : ""}${locks.length ? `<p class="map-info muted">${locks.map(esc).join(" · ")}</p>` : ""}</div></div>`;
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
      ${majors.map(e => { const won = run.flags["done-" + e.id.replace(/^major-/, "")], ready = !won && G.startableMajors(run).some(x => x.id === e.id);
        return `<div class="muted">${won ? "✔" : "·"} ${esc(e.title.replace(/^대형 퀘스트 · /, ""))} ${won ? "완료" : ready ? `<button class="primary" style="font-size:12px;padding:2px 10px" data-act="major-${e.id}">원정 시작</button>` : `(대형 퀘스트 · ${G.RACE_NAME[(G.regions[r].race) as G.Race]} 평판이 높아지면 열림)`}</div>`; }).join("")}</div>`;
  }).join("") || `<p class="muted">아직 기록된 이야기가 없습니다.</p>`;
}

// ------------------------------------------------------------------ equipment sheet

/** WFRP hit locations: roll ranges on the sheet's figure (4th edition core, hit location table). */
const LOCS: { k: string; slot: string; name: string; roll: string; area: string }[] = [
  { k: "head", slot: "head", name: "머리", roll: "01–09", area: "head" },
  { k: "rightArm", slot: "arms", name: "오른팔", roll: "25–44", area: "rarm" },
  { k: "body", slot: "body", name: "몸통", roll: "45–79", area: "body" },
  { k: "leftArm", slot: "arms", name: "왼팔", roll: "10–24", area: "larm" },
  { k: "rightLeg", slot: "legs", name: "오른다리", roll: "90–00", area: "rleg" },
  { k: "leftLeg", slot: "legs", name: "왼다리", roll: "80–89", area: "lleg" },
];
const SLOT_NAME: Record<string, string> = { head: "머리", body: "몸통", arms: "팔", legs: "다리", jewel: "장신구", main: "주 무기", off: "보조 손", ranged: "원거리" };

function gearView() {
  const run = ui.run!;
  const who = run.members.find(x => x.id === ui.gearMember) ?? run.members[0];
  ui.gearMember = who.id;
  const g = G.gearSheet(who, run);
  const nm = (r: G.GearRow | null) => r ? `${iname(r.name)}${r.runes.length ? ` <small class="rune">${esc(r.runes.join(" · "))}</small>` : ""}` : `<span class="muted">—</span>`;
  const pickFor = (slot: string) => {
    const cur = g.slot[slot], locked = slot in g.lock;
    // own items first, then what the other formal companions carry (choosing one hands it over)
    const opts = g.pool.filter(r => r.slots.includes(slot) && !(r.owner === who.id && r.inSlot === slot)).sort((a, b) => (a.owner === who.id ? 0 : 1) - (b.owner === who.id ? 0 : 1));
    const whose = (r: G.PoolRow) => r.owner === who.id ? (r.inSlot ? ` · ${SLOT_NAME[r.inSlot]} 칸` : "") : ` · ${r.ownerName}${r.inSlot ? ` 장착 중` : ` 소지`}`;
    return `<select data-f="gear-${slot}" class="${locked ? "locked" : ""} ${cur ? gradeOf(cur.name) : ""}" title="${locked ? "직접 고른 칸: 새 장비를 얻어도 그대로" : "자동: 가장 좋은 것을 저절로 고름"}">
      <option value="auto" class="${cur ? gradeOf(cur.name) : "g0"}" ${!locked ? "selected" : ""}>자동${!locked && cur ? ` · ${esc(cur.name)}` : ""}</option>
      <option value="none" class="g0" ${g.lock[slot] === "none" ? "selected" : ""}>비움</option>
      ${cur && locked && g.lock[slot] === cur.key ? `<option value="${esc(cur.key)}" class="${gradeOf(cur.name)}" selected>${esc(cur.name)}</option>` : ""}
      ${opts.map(r => `<option value="${esc(r.owner === who.id ? r.key : r.owner + "|" + r.key)}" class="${gradeOf(r.name)}">${esc(r.name)}${r.runes.length ? ` (룬 ${r.runes.length})` : ""}${r.ap ? ` · AP ${r.ap}` : r.damage !== "-" ? ` · ${esc(r.damage)}` : ""}${esc(whose(r))}${r.untrained ? " · 훈련 필요" : ""}${r.cursed ? ` · ${esc(r.cursed)}` : ""}</option>`).join("")}
    </select>${locked ? ` <span class="lock" title="직접 고른 칸">고정</span>` : ""}`;
  };
  const figure = LOCS.map(l => { const r = g.slot[l.slot]; return `<div class="gs-loc" style="grid-area:${l.area}"><div class="gs-loc-h"><b>${l.name}</b><span>${l.roll}</span></div><div class="gs-ap">${r?.ap ?? 0}</div><div class="gs-loc-i">${r ? iname(r.name) : "맨몸"}</div></div>`; }).join("");
  const armourRows = ["head", "body", "arms", "legs"].map(k => { const r = g.slot[k]; return `<tr><th>${SLOT_NAME[k]}</th><td>${pickFor(k)}</td><td class="num">${r?.ap ?? 0}</td><td class="muted">${esc(r?.locations || "-")}</td><td class="muted">${esc(r?.qualities || "-")}</td><td class="num">${esc(r?.enc || "-")}</td></tr>`; }).join("");
  const weaponRows = ["main", "off", "ranged"].map(k => { const r = g.slot[k]; return `<tr><th>${SLOT_NAME[k]}</th><td>${pickFor(k)}${r?.runes.length ? `<div class="rune">${esc(r.runes.join(" · "))}</div>` : ""}${r?.cursed ? `<div class="err" style="font-size:12px">${esc(r.cursed)} — 지니는 동안 오염 · 신전에서 정화</div>` : ""}${r?.untrained ? `<div class="err" style="font-size:12px" title="WFRP 4판: 원거리는 배워야 쓰는 기술이다. 석궁과 투척 무기만 누구나 쏜다.">${esc(r.untrained)} — 전투에서 쏠 수 없다</div>` : ""}</td><td>${esc(r?.group || "-")}</td><td>${esc(r?.reach || "-")}</td><td class="num">${esc(r?.damage || "-")}</td><td class="muted">${esc(r?.qualities || "-")}</td><td class="num">${esc(r?.enc || "-")}</td></tr>`; }).join("");
  const jewel = g.slot.jewel;
  // the character sheet over the gear (user 2026-12-10): characteristics, derived values, skills, talents
  const cs = G.characterSheet(who), st = who.state;
  const statBox = `<table class="cs-stats"><tr>${cs.stats.map(x => `<th title="${esc(x.name)}">${STAT_SHORT[x.key] ?? x.key}</th>`).join("")}</tr>
    <tr>${cs.stats.map(x => `<td><b>${x.total}</b>${x.total !== x.base ? `<small title="기본 ${x.base}">${x.base}</small>` : ""}</td>`).join("")}</tr></table>`;
  const derived = [["운드", cs.wounds], ["이동", cs.movement], ["운명", cs.fate], ["행운", cs.fortune], ["오염", `${cs.corruption} / 한계 ${cs.corruptionCap}`], ["경험치", `${cs.xp} / 누적 ${cs.xpEarned}`]]
    .map(([k, v]) => `<span><i>${k}</i><b>${esc(String(v))}</b></span>`).join("");
  const skills = cs.skills.length ? cs.skills.map(x => `<span class="cs-sk"><i>${esc(x.name)}</i><b>${x.value}</b></span>`).join("") : `<span class="muted">익힌 기술 없음</span>`;
  const talents = cs.talents.length ? cs.talents.map(x => `<tr><td class="cs-tn">${esc(x.name)}</td><td class="cs-rank">${x.rank}${x.max > 1 ? ` / ${x.max}` : ""}</td><td>${esc(x.summary || "-")}${x.battle ? `<div class="cs-battle">전투: ${esc(x.battle)}</div>` : ""}</td></tr>`).join("") : `<tr><td class="muted">익힌 재능 없음</td></tr>`;
  const charSheet = `<section class="gs-box cs-box">
      <h3>${esc(G.nameOf(who))} <small class="muted">${esc(SPECIES_KO[st.species] ?? st.species)} ${G.genderOf(st) === "female" ? "여성" : "남성"} · ${esc(careerName(st))}${cs.mount ? ` · 탈것 ${esc(cs.mount)}` : ""}</small></h3>
      <div class="cs-top">${statBox}<div class="cs-derived">${derived}</div></div>
      <h3>기술 <small class="muted">익힌 기술과 판정 목표치 (전투에서 쓰는 값)</small></h3><div class="cs-skills">${skills}</div>
      <h3>재능 <small class="muted">등급 / 최대 등급 · 전투 효과가 있는 재능이 먼저</small></h3><table class="gs-table cs-talents">${talents}</table>
      ${cs.mutations.length ? `<h3>돌연변이 <small class="muted">오염이 한계를 넘고 인내 판정에 실패해 얻었다 · 신체 변이가 강인함 보너스를, 정신 변이가 의지 보너스를 넘으면 혼돈에 넘어간다</small></h3><table class="gs-table cs-talents">${cs.mutations.map(x => `<tr><td class="cs-tn" style="color:#c58bd8">${esc(x.name)}</td><td class="cs-rank">${x.physical ? "신체" : "정신"}</td><td>${esc(x.text)}${x.visible ? `<div class="cs-battle" style="color:#d9a0a0">겉으로 드러난다</div>` : ""}</td></tr>`).join("")}</table>` : ""}
      ${cs.spells.length ? `<h3>주문</h3><div class="cs-skills">${cs.spells.map((n: string) => `<span class="cs-sk"><i>${esc(n)}</i></span>`).join("")}</div>` : ""}
    </section>`;
  return `<div class="sheet gearsheet">
    <div class="row">${run.members.map(x => `<button class="${x.id === who.id ? "primary" : ""}" data-act="gearfor-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>
    ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}
    ${charSheet}
    <div class="gs-grid">
      <section class="gs-box gs-armour">
        <h3>방어구 <small class="muted">강인함 보너스 ${g.tb} · 맞은 부위의 AP와 강인함 보너스만큼 피해가 줄어든다</small></h3>
        <div class="gs-figure">${figure}<div class="gs-silhouette" aria-hidden="true"></div></div>
        <table class="gs-table"><tr><th>칸</th><th>장비</th><th>AP</th><th>덮는 곳</th><th>품질</th><th>운반</th></tr>${armourRows}</table>
      </section>
      <section class="gs-box gs-weapons">
        <h3>무기 <small class="muted">전투에는 이 세 칸만 들고 간다 · 양손 무기를 주 무기로 들면 보조 손은 빈다 · 보조 손 무기로 함께 공격하려면 쌍수 전투 재능</small></h3>
        <table class="gs-table"><tr><th>칸</th><th>무기</th><th>그룹</th><th>거리</th><th>피해</th><th>품질</th><th>운반</th></tr>${weaponRows}</table>
        <h3>장신구 <small class="muted">룬이 새겨진 것 하나만 효과가 있다</small></h3>
        <table class="gs-table"><tr><th>${SLOT_NAME.jewel}</th><td>${pickFor("jewel")}</td><td class="muted">${jewel?.runes.length ? esc(jewel.runes.join(" · ")) : "-"}</td></tr></table>
        <h3>${g.shared ? "공용 짐" : "짐"} <small class="muted">${g.shared ? "정식 동료끼리 나눠 쓰는 물건 중 아무도 칸에 넣지 않은 것 · 위 칸에서 고르면 그 사람에게서 넘겨받는다" : "칸에 넣지 않은 물건 (전투에 쓰지 않는다)"}</small></h3>
        ${g.carried.length ? `<table class="gs-table"><tr><th>물건</th>${g.shared ? "<th>가진 사람</th>" : ""}<th>정보</th><th>들어갈 칸</th></tr>${g.carried.map(r => `<tr><td>${nm(r)}</td>${g.shared ? `<td class="muted">${esc(r.ownerName)}</td>` : ""}<td class="muted">${esc([r.ap ? `AP ${r.ap} · ${r.locations}` : "", r.damage !== "-" ? `피해 ${r.damage}` : "", r.qualities !== "-" ? r.qualities : ""].filter(Boolean).join(" · ") || "-")}${r.cursed ? ` <span class="err">${esc(r.cursed)}</span>` : ""}</td><td class="muted">${r.slots.map(k => SLOT_NAME[k]).join(", ") || "-"}</td></tr>`).join("")}</table>` : `<p class="muted">없음</p>`}
      </section>
    </div>
    <p class="muted" style="font-size:13px">칸을 「자동」으로 두면 더 좋은 장비를 얻을 때 저절로 바뀝니다. 직접 고른 칸은 「고정」이 붙고, 다시 「자동」을 고르기 전까지 그대로입니다.</p>
  </div>`;
}

// ------------------------------------------------------------------ shop

/** The black marketeer: this visit's cheap goods and a designated order (double price, next turn). */
function marketPanel() {
  const run = ui.run!;
  const who = run.members.find(x => x.id === ui.shopMember) ?? run.members[0];
  ui.shopMember = who.id;
  const offers = G.marketOffers(run), stock = G.marketCatalog();
  const groups = [...new Set(stock.map(x => x.category))];
  const pending = (run.orders || []).map(o => `${esc(G.marketCatalog().find(x => x.id === o.id)?.name ?? o.id)} → ${esc(G.nameOf(run.members.find(m => m.id === o.member) ?? G.hero(run)))}`);
  return `<div class="market">
    <div class="row">골드 ${run.gold} · 받을 사람 ${run.members.map(x => `<button class="${x.id === who.id ? "primary" : ""}" data-act="mktfor-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>
    ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}
    <h3>싸게 들어온 물건</h3>
    <div class="tbl"><table class="list"><tr><th>물건</th><th>수치</th><th>시세</th><th>값</th><th></th></tr>
    ${offers.map((o, i) => `<tr><td>${esc(o.name)}${o.stolen ? ` <span class="tag chaos" title="사면 이 지역 종족의 평판이 깎인다">장물</span>` : ""}</td><td class="muted">${esc(o.stats)}</td><td class="muted">${o.base}</td><td>${o.price}</td>
      <td>${o.bought ? `<span class="muted">샀음</span>` : `<button style="padding:2px 10px" data-act="mktbuy-${i}" ${o.price > run.gold ? "disabled" : ""}>사기</button>`}</td></tr>`).join("")}
    </table></div>
    <h3>지정 주문 <small class="muted">시세의 ${G.config.blackMarket.orderMul}배 · ${G.config.blackMarket.orderDelay * 2}개월 뒤 도착</small></h3>
    <div class="row"><select data-f="mkt-order" style="max-width:100%">${groups.map(g => `<optgroup label="${esc(g)}">${stock.filter(x => x.category === g).map(x => `<option value="${esc(x.id)}" ${x.price > run.gold ? "disabled" : ""}>${esc(x.name)} · ${x.price}골드${x.stats ? ` · ${esc(x.stats)}` : ""}</option>`).join("")}</optgroup>`).join("")}</select>
      <button data-act="mktorder">주문</button></div>
    ${pending.length ? `<p class="muted">오는 중: ${pending.join(", ")}</p>` : ""}
  </div>`;
}

function shopView() {
  const run = ui.run!;
  const items = G.shopItems(run);
  const who = run.members.find(x => x.id === ui.shopMember) ?? run.members[0];
  ui.shopMember = who.id;
  return `<div class="sheet"><h2>${esc(G.regionName(run.region))} 상점 <small class="muted">골드 ${run.gold} · 명성 할인 ${Math.round(G.config.fame.levels[G.fameLevel(run.fame)].discount * 100)}%</small></h2>
    <div class="row"><button class="${ui.shopTab !== "sell" ? "primary" : ""}" data-act="shoptab-buy">사기</button><button class="${ui.shopTab === "sell" ? "primary" : ""}" data-act="shoptab-sell">팔기</button></div>
    <div class="row">${ui.shopTab === "sell" ? "파는 사람" : "받을 사람"} ${run.members.map(x => `<button class="${x.id === who.id ? "primary" : ""}" data-act="shopfor-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>
    ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}
    ${ui.shopTab === "sell" ? sellList(run, who) : `
    <table class="list" style="margin-top:10px"><tr><th>물건</th><th>종류</th><th>수치</th><th>값</th><th></th></tr>
    ${items.map(it => `<tr><td>${esc(it.name)}</td><td class="muted">${esc(it.category)}</td><td class="muted">${esc(it.stats)}</td><td>${it.price}</td>
      <td><button style="padding:2px 10px" data-act="buyitem-${encodeURIComponent(it.id)}" ${it.price > run.gold ? "disabled" : ""}>사기</button></td></tr>`).join("")}
    </table>`}</div>`;
}

/** The base (user 2026-12-12): the grounds with five plots (bg base-ground, buildings base-<id>-<level> laid on their plots);
 *  a plot opens its building's screen, whose backdrop is that building's own picture (hospital-1…3, forge-1…3, …). */
const PLOT_POS: Record<string, [number, number, number]> = { A: [22, 38, 22], B: [78, 38, 22], C: [50, 56, 28], D: [22, 80, 22], E: [78, 80, 22] };
const BASE_BACK: Record<string, string> = { hospital: "hospital", forge: "event-karaz-hall", training: "battle-town", tavern: "event-empire-inn", workshop: "event-market" };
function baseView() {
  const run = ui.run!, info = G.baseInfo(run);
  if (!info.unlocked) return `<div class="sheet"><h2>본거지</h2><div class="hosp-pic" style="background-image:url('${bgUrl("hospital-0")}')"><span class="hosp-stage">아직 없음</span></div><p>남작 작위를 받으면 제국 도시 안에 본거지로 쓸 땅을 얻는다. 거기에 병원 · 대장간 · 훈련장 · 선술집 · 공방을 세울 수 있다.</p></div>`;
  if (ui.baseTab) return buildingView(ui.baseTab);
  const ground = bgUrl("base-ground") || bgUrl("hospital-0");
  const plots = info.buildings.map(b => {
    const [x, y, w] = PLOT_POS[b.plot], pic = b.level ? bgUrl(`base-${b.id}-${b.level}`) : "";
    return `<button class="plot ${b.level ? "built" : "empty"}" style="left:${x}%;top:${y}%;width:${b.level && pic ? (w / 0.7).toFixed(1) : w}%" data-act="base-open-${b.id}" title="${esc(b.name)}">
      ${pic ? `<img src="${pic}" alt="">` : ""}<span class="plot-tag">${b.level ? `${esc(b.levelName)} · ${b.level}단계` : `빈 터 · ${esc(b.name)}`}</span></button>`;
  }).join("");
  return `<div class="sheet"><h2>본거지 <small class="muted">제국 · ${esc(info.title)} · 증축 한도 ${info.cap}단계 · 골드 ${run.gold.toLocaleString()}</small></h2>
    <div class="base-ground" style="background-image:url('${ground}')">${plots}</div>
    <p class="muted">터를 누르면 그 건물로 들어간다. 빈 터는 들어가서 세운다. 남작은 1단계, 백작은 2단계, 공작부터는 3단계까지 올릴 수 있다.</p></div>`;
}
function buildingView(id: string) {
  const run = ui.run!, b = G.baseInfo(run).buildings.find(x => x.id === id)!;
  const back = bgUrl(id === "hospital" ? `hospital-${b.level}` : `${id}-${Math.max(1, b.level)}`) || bgUrl(BASE_BACK[id]) || "";
  const grew = ui.hospGrew; ui.hospGrew = false;
  const btn = b.cost == null ? `<span class="muted">더 넓힐 곳이 없다.</span>` : b.capped ? `<span class="muted">${esc(b.capTitle)} 작위가 있어야 ${b.level + 1}단계로 증축할 수 있다.</span>`
    : `<button class="primary" data-act="base-build-${id}" ${b.afford ? "" : "disabled"}>${b.level ? "증축" : "설립"} · ${b.cost.toLocaleString()} 골드</button>${b.afford ? "" : ` <span class="muted">골드가 모자라다</span>`}`;
  const body = !b.level ? `<p>${esc(BUILDING_INTRO[id])}</p>` : id === "hospital" ? hospitalBody() : id === "forge" ? forgeBody() : id === "training" ? trainingBody() : id === "tavern" ? tavernBody() : workshopBody();
  return `<div class="sheet hospital"><div class="row"><button class="quiet" data-act="base-home">← 본거지</button></div>
    <h2>${b.level ? esc(b.levelName) : `${esc(b.name)} 터`} <small class="muted">${b.level ? `${b.level}단계` : "빈 터"} · 골드 ${run.gold.toLocaleString()}</small></h2>
    <div class="hosp-pic${grew ? " grew" : ""}" style="background-image:url('${back}')"><span class="hosp-stage">${b.level ? `${b.level}단계` : "빈 터"}</span>${id === "forge" && b.level ? `<div class="furnace in-pic">${forgeSlots()}</div>` : ""}</div>
    ${ui.error ? `<p class="err">${esc(ui.error)}</p>` : ""}
    <div class="row">${btn}</div>${body}</div>`;
}
const BUILDING_INTRO: Record<string, string> = {
  hospital: "병원을 세우면 파멸이 조금씩 물러나고, 지친 단원을 요양 보내 오염을 덜 수 있다.",
  forge: "대장간이 있어야 룬스미스가 룬을 새긴다. 근접 무기도 여기서 만든다. 2단계부터 마스터 룬, 3단계에서는 걸작에 도전한다.",
  training: "훈련장이 있으면 엔데버로 능력치가 오를 확률이 높아진다.",
  tavern: "선술집에는 해마다 모험단에 들어오려는 사람들이 모인다. 단계가 오를수록 노련한 이들이 온다.",
  workshop: "총기는 공방에서만 만든다. 엔지니어가 있어야 하고, 1단계 권총류 · 2단계 장총류 · 3단계 공학 총기다.",
};
function hospitalBody() {
  const run = ui.run!, h = G.hospitalInfo(run);
  const pur = (p: any) => p === "all" ? "오염을 모두 씻어 낸다" : `오염이 ${p} 줄어든다`;
  const rows = run.members.map(m => `<tr><td>${esc(G.nameOf(m))}${m.hero ? ` <small class="muted">(주인공)</small>` : ""}</td><td>${m.state.corruption || 0} / ${G.corruptionCap(m.state)}</td>
      <td><button style="padding:2px 10px" data-act="hosp-send-${m.id}">요양 보내기</button></td></tr>`).join("");
  return `<p>매 턴 파멸이 ${h.doomPerTurn}씩 내려간다. 요양하면 ${pur(h.purify)}.</p>
    <h3 style="margin-top:16px">요양</h3><p class="muted">요양 간 단원은 ${h.stayTurns * 2}개월 동안 모험단에서 빠진다. 주인공이 요양하면 다음 턴은 사건 없이 쉬어 간다.</p>
    <table class="list"><tr><th>단원</th><th>오염</th><th></th></tr>${rows}</table>
    ${h.ward.length ? `<h3 style="margin-top:16px">요양 중</h3><ul>${h.ward.map(w => `<li>${esc(w.name)} · ${w.back}턴에 돌아온다 (오염 ${w.corruption})</li>`).join("")}</ul>` : ""}`;
}
function memberPick(run: G.Run) {
  const who = run.members.find(x => x.id === ui.shopMember) ?? run.members[0]; ui.shopMember = who.id;
  return `<div class="row">받을 사람 ${run.members.map(x => `<button class="${x.id === who.id ? "primary" : ""}" data-act="shopfor-${x.id}">${esc(G.nameOf(x))}</button>`).join("")}</div>`;
}
function craftTable(run: G.Run, where: "forge" | "workshop") {
  const rows = G.craftList(run, where);
  return `${memberPick(run)}<table class="list"><tr><th>물건</th><th>수치</th><th>값</th><th></th></tr>${rows.map(x => `<tr${x.locked ? ` class="muted"` : ""}><td>${esc(x.name)}${where === "workshop" ? ` <small class="muted">${x.tier}단계</small>` : ""}</td><td class="muted">${esc(x.stats)}</td><td>${x.price.toLocaleString()}</td>
    <td>${x.locked ? `<small class="muted">${esc(x.locked)}</small>` : `<button style="padding:2px 10px" data-act="craft-${where}:${encodeURIComponent(x.id)}" ${x.price > run.gold ? "disabled" : ""}>만들기</button>`}</td></tr>`).join("")}</table>`;
}
/** The furnace's slots, drawn inside the furnace mouth of the forge picture (user design 2026-12-12). */
function forgeSlots() {
  const run = ui.run!, lv = G.baseLevel(run, "forge"), jobs = run.runeJobs || [];
  return Array.from({ length: lv }, (_, i) => { const j = jobs[i]; if (!j) return `<div class="fslot empty">빈 칸</div>`;
    const sm = run.members.find(m => m.id === j.smith), t = run.members.find(m => m.id === j.target);
    return `<div class="fslot"><b>${esc(G.runeName(j.rune))}</b><small>${esc(t ? G.nameOf(t) : "?")}의 장비 · ${esc(sm ? G.nameOf(sm) : "?")}</small><div class="meter"><i style="width:${Math.round(100 * j.sl / j.need)}%"></i></div><small>성공 등급 ${j.sl}/${j.need}</small><button class="quiet" style="font-size:12px;padding:1px 6px" data-act="rj-cancel-${j.id ?? j.smith}">꺼내기</button></div>`; }).join("");
}
function forgeBody() {
  const run = ui.run!, lv = G.baseLevel(run, "forge"), jobs = run.runeJobs || [], smiths = run.members.filter(m => G.isRunesmith(m));
  const targets = run.members.flatMap(t => G.runeTargets(t).map(r => ({ v: `${t.id}|${r.key}`, l: `${G.nameOf(t)} · ${r.name} (${r.forms.join("·")})` })));
  const smith = smiths.find(m => m.id === ui.forgeSmith) ?? smiths[0]; if (smith) ui.forgeSmith = smith.id;
  const runes = smith ? E.learnedRunes(smith.state).filter((no: number) => Number(G.runeInfo(no)?.["필요 SL"]) > 0 && (lv >= 2 || G.runeInfo(no)?.["종류"] !== "마스터")) : [];
  const form = !smiths.length ? `<p class="muted">모험단에 룬스미스가 없다.</p>` : jobs.length >= lv ? `<p class="muted">화로 칸이 모두 찼다.</p>` : `<div class="row" style="font-size:13px">
    ${smiths.map(m => `<button class="${m === smith ? "primary" : ""}" data-act="rjsmith-${m.id}">${esc(G.nameOf(m))}</button>`).join("")}
    <select data-f="rj-target">${targets.map(t => `<option value="${t.v}">${esc(t.l)}</option>`).join("")}</select>
    <select data-f="rj-rune">${runes.map((no: number) => `<option value="${no}">${esc(G.runeName(no))}${G.runeInfo(no)?.["종류"] === "마스터" ? " (마스터)" : ""} · 성공 등급 ${G.runeInfo(no)["필요 SL"]}</option>`).join("")}</select>
    <button data-act="rj-start">화로에 넣기</button></div>`;
  const trial = lv >= 3 && smiths.length ? `<h3 style="margin-top:16px">걸작 도전</h3><p class="muted">룬스미스가 손재주 판정(${(G.config as any).base.forge.trialMod})에 성공하면 그 장비에 룬 네 개, 또는 마스터 룬 두 개를 새길 수 있다. 장비마다 단 한 번이고, 룬을 새기는 판정은 따로 한다.</p>
    <div class="row" style="font-size:13px"><select data-f="rjt-smith">${smiths.map(m => `<option value="${m.id}">${esc(G.nameOf(m))} (손재주 ${G.totalStat(m.state, "Dex")})</option>`).join("")}</select>
    <select data-f="rjt-target">${targets.map(t => `<option value="${t.v}">${esc(t.l)}${run.forgeTrials?.[t.v] ? ` — ${run.forgeTrials[t.v] === "failed" ? "실패함" : "걸작"}` : ""}</option>`).join("")}</select>
    <select data-f="rjt-mode"><option value="four">룬 네 개</option><option value="twomaster">마스터 룬 두 개</option></select><button data-act="rj-trial">도전</button></div>` : "";
  return `<p>화로 ${lv}칸 · ${lv >= 2 ? "마스터 룬까지" : "일반 룬만"} 새길 수 있다. 룬스미스 한 명이 여러 칸을 함께 맡을 수 있고, 그동안 엔데버는 쉰다.</p>
    ${form}${trial}
    <h3 style="margin-top:16px">제작</h3><p class="muted">값을 내면 바로 만든다. 대장간 제작 할인 ${Math.round(((G.config as any).base.forge.discount[lv] ?? 0) * 100)}%. 그롬릴 갑옷은 카라크 여덟 봉우리 이야기를 끝내면 원래 값의 절반으로 주조한다.</p>${craftTable(run, "forge")}`;
}
function trainingBody() {
  const run = ui.run!, mul = (G.config as any).base.training.chanceMul, lv = G.baseLevel(run, "training");
  return `<p>엔데버로 능력치가 오를 확률이 기본의 ${Math.round(mul[lv] * 100)}%다 (훈련장이 없으면 ${Math.round(mul[0] * 100)}%). 다음 단계는 ${lv < 3 ? Math.round(mul[lv + 1] * 100) + "%" : "없음"}.</p>`;
}
function tavernBody() {
  const run = ui.run!, list = G.tavernList(run), full = run.members.length >= G.config.partyMax;
  const card = (c: any, i: number) => { const s = c.state, mains = (E.availableStats(R, s) as string[]), avg = mains.length ? Math.round(mains.reduce((a, k) => a + G.totalStat(s, k), 0) / mains.length) : 0;
    const pic = portraitOf({ state: s });
    return `<div class="recruit">${pic ? `<img src="${pic}" alt="">` : ""}<div><b>${esc(G.nameOf({ state: s } as any))}</b><small>${SPECIES_KO[s.species]} ${G.genderOf(s) === "female" ? "여성" : "남성"} · ${esc(careerName(s))}</small>
      <small>주 능력치 평균 ${avg} · 성향 ${esc(G.alignLabel(c.align, false))}</small>
      <button data-act="tavern-hire-${i}" ${full || c.price > run.gold ? "disabled" : ""}>고용 · ${c.price.toLocaleString()} 골드</button></div></div>`; };
  return `<p class="muted">후보는 해마다 바뀐다. ${full ? `모험단이 가득 찼다 (${G.config.partyMax}명).` : ""}</p><div class="recruits">${list.map(card).join("") || `<p class="muted">올해는 더 찾아온 사람이 없다.</p>`}</div>`;
}
function workshopBody() {
  const run = ui.run!;
  return `<p>${run.members.some(m => G.isEngineer(m)) ? "엔지니어가 있어 총기를 만들 수 있다." : "엔지니어가 없어 총기를 만들 수 없다."} 값을 내면 바로 만든다.</p>${craftTable(run, "workshop")}`;
}

/** The selling side of the shop: the member's gear, valued with runes and magic, at the best haggler's rate. */
function sellList(run: G.Run, who: G.Member) {
  const rows = G.sellOffers(run, who.id), r = G.sellRate(run), S = G.config.sell;
  return `<p class="muted" style="margin:8px 0">흥정은 ${esc(G.nameOf(r.who))}이(가) 맡는다 (흥정 ${r.haggle}${r.dealmaker ? ", 거래의 달인" : ""}) · 가치의 ${Math.round(r.rate * 100)}%를 받는다.
    가치는 시세에 룬 1개 ${S.runeValue[1]}배 · 2개 ${S.runeValue[2]}배 · 3개 ${S.runeValue[3]}배(그롬릴·이실마르 장비는 ${S.materialRuneValue[1]}배 · ${S.materialRuneValue[2]}배 · ${S.materialRuneValue[3]}배), 마법 효과 하나마다 ${S.magicValue}배.</p>
    ${rows.length ? `<table class="list"><tr><th>물건</th><th>룬·마법</th><th>가치</th><th>받는 값</th><th></th></tr>
    ${rows.map(x => `<tr><td>${iname(x.name)}${x.equipped ? ` <small class="muted">(장착)</small>` : ""}</td><td class="muted">${esc(x.detail || "-")}</td><td class="muted">${x.value.toLocaleString()}</td><td>${x.price.toLocaleString()}</td>
      <td>${x.locked ? `<small class="muted" title="${esc(x.locked)}">팔 수 없음</small>` : `<button style="padding:2px 10px" data-act="sellitem-${encodeURIComponent(x.key)}">팔기</button>`}</td></tr>`).join("")}</table>
    ${rows.some(x => x.locked) ? `<p class="muted">룬 네 개가 새겨진 걸작은 팔 수 없다. 강력한 룬 무기는 정당한 주인이 아닌 자가 쥐면 죽는다(하이킹 스노리의 망치처럼).</p>` : ""}` : `<p class="muted">팔 만한 물건이 없다.</p>`}`;
}

// ------------------------------------------------------------------ battle

let game: Phaser.Game | null = null;
const PLACEHOLDER: Record<string, string> = { Human: "human-swordsman", Dwarf: "dwarf-warrior", "High Elf": "elf-mage", "Wood Elf": "elf-mage", Halfling: "human-swordsman" };

function startFight(manual: boolean, quietly = false) {
  const run = ui.run!, step = ui.step;
  if (step?.kind !== "fight") return;
  const seed = (run.seed * 7919 + run.turn * 104729 + run.log.length + (step.fight.retried ? 7 : 0)) >>> 0;
  ui.before = G.snapshot(run);
  ui.preFight = { save: G.save(run), fight: step.fight }; ui.retryOK = false;
  if (!manual) {
    const r = autoBattle(run, step.fight, seed);
    const o = G.finishFight(run, r);
    if (quietly && r.winner === "allies" && !run.ended) {   // a won minor fight is one log line
      feed(`${step.fight.label} — (자동) 승리${o.text ? ": " + o.text : ""}${o.chips.length ? " [" + o.chips.join(", ") + "]" : ""}`);
      settle(); render(); return;
    }
    ui.outcome = o; ui.clock.read = readMs(); ui.retryOK = r.winner !== "allies" && !step.fight.retried;
    ui.outcome.chips.unshift(r.winner === "allies" ? "자동 전투 · 승리" : "자동 전투 · 전멸");
    feed(`${step.fight.label} — ${r.winner === "allies" ? "승리" : "전멸"}`, "major");
    ui.step = null; save(); render();
    if (r.winner === "allies") bossVictory(step.fight, ui.outcome?.chips);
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
      ui.outcome = G.finishFight(run, res); ui.clock.read = readMs(); ui.retryOK = res.winner !== "allies" && !step.fight.retried;
      ui.step = null; save(); render();
      if (res.winner === "allies") bossVictory(step.fight, ui.outcome?.chips);
    },
  });
  if (!game) makeGame();
}

/** The battle board. If the browser takes the WebGL context away (graphics memory, a driver reset), the board
 *  went white or showed a broken picture; the game is rebuilt on the 2D canvas renderer and the fight in progress
 *  is drawn again from where it stands (2026-12-10). */
let canvasOnly = false;
function makeGame() {
  game = new Phaser.Game({
    type: canvasOnly ? Phaser.CANVAS : Phaser.AUTO, parent: "board", width: 1280, height: 848, pixelArt: true, backgroundColor: "#0b0a0e",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    scene: [BattleScene],
  });
  game.events.once("ready", () => game?.canvas?.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    console.warn("WebGL context lost: rebuilding the battle board on the canvas renderer");
    setTimeout(() => {
      canvasOnly = true;
      try { game?.destroy(true); } catch { /* already gone */ }
      game = null; forgetScene();
      const ext = currentExternal();
      if (!$("#battle-layer")?.hidden && ext) { makeGame(); runExternalBattle(ext); }   // the fight goes on, redrawn
    }, 0);
  }));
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
    if (name === "map") { const m = $("#map-layer"); if (m) { m.remove(); return; } document.body.insertAdjacentHTML("beforeend", mapLayer());
      (document.querySelector("#map-layer") as HTMLElement).onclick = (e: MouseEvent) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>("[data-travel]");
        if (b) {   // travel from the map (user 2026-12-10): six months on the road
          const to = b.dataset.travel!;
          if (!confirm(`${G.regionName(to)}(으)로 떠날까요? 길 위에서 ${G.config.travel.turns * 2}개월이 지납니다.`)) return;
          try { for (const n of G.travel(ui.run!, to)) feed(n, "move"); ui.step = null; ui.outcome = null; ui.clock.acc = 0; save(); }
          catch (err: any) { alert(err.message); return; }
          document.querySelector("#map-layer")?.remove(); render(); return;
        }
        if ((e.target as HTMLElement).closest(".card")) return;   // clicks inside the map card keep it open
        document.querySelector("#map-layer")?.remove();
      };
      return; }
    if (name === "shop") return go("shop");
    if (name === "hospital" || name === "base") { ui.baseTab = name === "hospital" ? "hospital" : ""; return go("base"); }
    if (name === "base-home") { ui.baseTab = ""; ui.error = ""; return render(); }
    if (name.startsWith("base-open-")) { ui.baseTab = name.slice(10); ui.error = ""; return render(); }
    if (name.startsWith("base-build-") && run) {
      const id = name.slice(11), b = G.baseInfo(run).buildings.find(x => x.id === id)!;
      if (!confirm(`${b.name}을(를) ${b.level ? "증축" : "설립"}합니까? 골드 ${(b.cost ?? 0).toLocaleString()}`)) return;
      feed(G.buildBase(run, id), "note"); ui.baseTab = id; ui.hospGrew = true; save(); return render();
    }
    if (name.startsWith("rj-cancel-") && run) { G.cancelRuneJob(run, name.slice(10)); save(); return render(); }
    if (name === "rj-start" && run) { const [target, key] = val("rj-target").split("|"); G.startRuneJob(run, ui.forgeSmith, target, key, Number(val("rj-rune"))); save(); return render(); }
    if (name === "rj-trial" && run) { const [target, key] = val("rjt-target").split("|"); if (!confirm("걸작 도전은 장비마다 단 한 번입니다. 실패하면 다시는 도전할 수 없습니다. 굴릴까요?")) return; feed(G.forgeTrial(run, val("rjt-smith"), target, key, val("rjt-mode") as any), "note"); save(); return render(); }
    if (name.startsWith("craft-") && run) { const [where, id] = name.slice(6).split(":"); feed(G.craft(run, where as any, ui.shopMember, decodeURIComponent(id)), "note"); save(); return render(); }
    if (name.startsWith("tavern-hire-") && run) { feed(G.tavernHire(run, Number(name.slice(12))), "note"); save(); return render(); }
    if (name.startsWith("rjsmith-")) { ui.forgeSmith = name.slice(8); return render(); }
    if (name.startsWith("hosp-send-") && run) { feed(G.sendToHospital(run, name.slice(10)), "note"); save(); return render(); }
    if (name === "gear") return go("gear");
    if (name.startsWith("gearfor-")) { ui.gearMember = name.slice(8); return render(); }
    if (name === "export" && run) return download(`old-world-company-${run.turn}.json`, G.save(run));
    if (name === "add-slot") { ui.draft.push(null); return render(); }
    if (name.startsWith("forge-")) { ui.forge = newForge(Number(name.slice(6))); return go("forge"); }
    if (name === "fg-close") { ui.forge = null; return go("create"); }
    if (name.startsWith("portrait-") && run) {
      const m = run.members.find(x => x.id === name.slice(9));
      if (m && !m.temp) { const f = newForge(0); f.S = m.state; f.photoOpen = true; ui.photoEdit = { ...f, memberId: m.id }; }   // the hero and full members only; a temporary companion keeps the face it came with
      return render();
    }
    if (name === "keep-going" && run) { G.keepGoing(run); ui.step = null; ui.outcome = null; save(); ui.clock.acc = 0; return render(); }
    if (name === "retire" && run) { if (!confirm("모험단이 은퇴합니다. 은퇴한 뒤에도 '계속 모험하기'로 이어 갈 수 있습니다.")) return; ui.step = G.retire(run); ui.outcome = null; save(); return render(); }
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
      ui.run = G.createRun({ hero, companions: companions.filter(Boolean), region: ui.startRegion || undefined });
      ui.step = null; ui.outcome = null; ui.feed = []; ui.clock.acc = TURN_MS; save();
      return go("play");
    }
    if (!run) return;
    if (name === "retry" && ui.preFight && ui.retryOK) {
      const f = { ...ui.preFight.fight, retried: true };
      ui.run = G.load(ui.preFight.save); ui.run.pending = { kind: "fight", fight: f };
      ui.step = { kind: "fight", fight: f }; ui.outcome = null; ui.retryOK = false; ui.preFight = null; ui.cutin = f;
      feed(`${f.label} — 다시 싸운다`, "major"); save(); return render();
    }
    if (name.startsWith("endv-")) {
      const rest = name.slice(5), id = rest.slice(0, rest.indexOf("-")), key = rest.slice(rest.indexOf("-") + 1);
      G.setEndeavour(run, id, key); if (key.startsWith("career:")) ui.careerPick = ""; save(); return render();
    }
    if (name.startsWith("careerpick-")) { const id = name.slice(11); ui.careerPick = ui.careerPick === id ? "" : id; return render(); }
    if (name.startsWith("major-")) {
      G.startMajor(run, name.slice(6)); feed("대형 퀘스트를 시작한다", "major");
      if (!ui.step && !ui.outcome) advanceOne(); save(); return render();
    }
    if (name.startsWith("choose-")) {
      const i = Number(name.slice(7));
      if (ui.step && G.weightOf(ui.step) !== "major") return minorChoice(i);
      const v = ui.step?.kind === "event" ? ui.step.view : null;
      ui.before = G.snapshot(run); ui.outcome = G.choose(run, i); ui.step = null; ui.clock.read = readMs(); save();
      if (v) feed(`${v.title} — ${v.choices.find(c => c.i === i)?.label ?? ""}`, "major");
      return render();
    }
    if (name === "next") {
      ui.retryOK = false; ui.outcome = null; settle(); return render(); }
    if (name === "pass" && ui.step?.kind === "event") { const t = ui.step.view.title; G.pass(run); feed(`${t} — 흘려보냈다`, "quiet"); settle(); return render(); }
    if (name === "skip") { if (!ui.step && !ui.outcome) advanceOne(); return render(); }
    if (name === "pause") { ui.clock.paused = !ui.clock.paused; return render(); }
    if (name === "auto") { ui.clock.auto = !ui.clock.auto; saveClock(); return render(); }
    if (name === "fxsound") { FX.setSound(!FX.soundOn()); return render(); }
    if (name.startsWith("speed-")) { ui.clock.speed = Number(name.slice(6)); saveClock(); return render(); }
    if (name === "guide-close") { ui.guideClosed = true; try { localStorage.setItem("owc-guide", "1"); } catch { /* fine */ } return render(); }
    if (name === "fight-manual") { winRateStop(); return startFight(true); }
    if (name === "fight-auto") { winRateStop(); return startFight(false); }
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
    if (name.startsWith("rune-anvil-")) {
      const id = name.slice(11), [target, key] = val(`rune-target-${id}`).split("|");
      try { feed(G.anvilEngrave(run, id, target, key, Number(val(`rune-no-${id}`))), "note"); } catch (e) { feed((e as Error).message, "quiet"); }
      save(); return render();
    }
    if (name.startsWith("rune-cancel-")) { G.cancelRuneJob(run, name.slice(12)); save(); return render(); }
    if (name.startsWith("shopfor-")) { ui.shopMember = name.slice(8); return render(); }
    if (name.startsWith("shoptab-")) { ui.shopTab = name.slice(8) as "buy" | "sell"; return render(); }
    if (name.startsWith("sellitem-")) {
      const key = decodeURIComponent(name.slice(9)), row = G.sellOffers(run, ui.shopMember).find(x => x.key === key);
      if (row && !confirm(`${row.name}${row.detail ? ` (${row.detail})` : ""}을(를) 골드 ${row.price.toLocaleString()}에 팝니까?`)) return;
      G.sellItem(run, ui.shopMember, key); save(); return render();
    }
    if (name.startsWith("mktfor-")) { ui.shopMember = name.slice(7); return render(); }
    if (name.startsWith("mktbuy-")) { G.marketBuy(run, ui.shopMember, Number(name.slice(7))); save(); return render(); }
    if (name === "mktorder") { const id = val("mkt-order"); if (!id) throw Error("주문할 물건을 고르세요."); G.marketOrder(run, ui.shopMember, id); save(); return render(); }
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
  root.querySelectorAll<HTMLSelectElement>("[data-f='start-region']").forEach(sel => { sel.onchange = () => { ui.startRegion = sel.value; }; });
  root.querySelectorAll<HTMLSelectElement>("[data-f^='gear-']").forEach(sel => {
    sel.onchange = () => { if (!ui.run) return; try { G.setEquip(ui.run, ui.gearMember, sel.dataset.f!.slice(5), sel.value); ui.error = ""; save(); } catch (e: any) { ui.error = e.message; } render(); };
  });
  root.querySelectorAll<HTMLSelectElement>("[data-f^='endeavour-']").forEach(sel => {
    sel.onchange = () => { if (ui.run) { G.setEndeavour(ui.run, sel.dataset.f!.slice(10), sel.value); save(); } };
  });
  animateDice(root);
}

// dev server only: play the boss scenes without a fight, optionally frozen at a time for screenshots
if (import.meta.env.DEV) (window as any).__boss = {
  victory: bossVictory, entrance: bossCutin,
  scene: (kind: "in" | "out", key: string, d: any, seek?: number) => FX.play((kind === "in" ? FX.ENTRANCES : FX.DEFEATS)[key], d, { seek, freeze: seek != null }),
};
