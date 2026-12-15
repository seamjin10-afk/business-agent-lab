import { sceneAside, partyExchange, canTalkAfter } from "./partyDialogue";
import { storyReply } from "./storyReplies";
// Warhammer company campaign: the turn loop, events, the four resources, the company and
// its members. No DOM: the browser UI and the headless checker (scripts/campaign-check.ts)
// both drive it through advance() → choose() → finishFight().
//
// One turn = config.calendar.monthsPerTurn months. Each turn: endeavours (+1 to a chosen
// characteristic), then one event. Chained events (fx.next) and recruit offers are "free":
// they are shown in the same turn.
import { A, C, D, E, X, CATALOG, MOUNTS, I18N } from "../rules/engine.js";
import { rules as R, ownedItems, autoEquip, runeForms, isBanner, setEquipSlot, slotsFor, EQUIP_SLOTS, transferItem, itemGrade, rangedGroup, setRangedCheck, canShootRow } from "../rules/builder.js";
import CFG from "./data/config.json";
import REG from "./data/regions.json";
import EVD from "./data/events.json";
import END from "./data/endings.json";
import NAMES from "./data/names.json";
import COMP from "./data/companions.json";
import EPI from "./data/base-epilogue.json";
import MUT from "./data/mutations.json";
import { applyTextEdits, applyTextEditsById } from "./textEdits";
import { GREATER_DAEMONS } from "./enemies";
import { BANNER_ID } from "./items";
import { retool, regionSet, tieredItems } from "./tiered";

// ---------------------------------------------------------------- types

export type Race = "human" | "dwarf" | "elf";
export const RACES: Race[] = ["human", "dwarf", "elf"];
export const RACE_NAME: Record<Race, string> = { human: "인간", dwarf: "드워프", elf: "엘프" };
export const RACE_SPECIES: Record<Race, string> = { human: "Human", dwarf: "Dwarf", elf: "High Elf" };
export const STATS: string[] = E.STATS;

export interface Align { law: number; good: number }

export interface Member {
  id: string;
  state: any;              // v54 character state (builder/engine)
  hero: boolean;
  align: Align;            // members: each axis -1, 0 or 1. The hero's comes from run.align.
  trust: number;           // members only
  endeavour: string;       // "auto" or a characteristic key (WS, BS, ...)
  joinedTurn: number;
  race?: Race;
  portrait?: string;       // player's picture (data URL, 300x400); default art otherwise
  companion?: string;      // a quest companion's id (data/companions.json)
  temp?: boolean;          // with the company for the current quest only
  support?: boolean;       // a temporary companion beyond the 4 fighters: backs the others up instead
  title?: string;          // a noble title before the name (the hero: 남작 → 백작 → 공작 → 선제후)
}

export interface Fx {
  publicDeed?: boolean;
  xp?: number; gold?: number; doom?: number; fame?: number;
  rep?: Partial<Record<Race, number>>;
  flag?: string | string[] | Record<string, number>;
  unflag?: string | string[];
  next?: string;
  nextBy?: { req: Req; id: string }[];   // the first chain event whose condition holds (e.g. by Doom)
  nextAll?: { req: Req; id: string }[];  // every chain event whose condition holds (two companions' offers at once)
  flagIf?: { req: Req; flag: string }[]; // flags set only when their condition holds
  corruption?: Check;      // every member tests; each failure gains 1 Corruption point
  exposure?: { level: string; test: Check; power?: string };
  purify?: { n: number; who: "mutant" | "all" };
  doomOverride?: boolean;  // the user set this event's Doom change by hand (2026-12-11): past the kind rule above
  bondAlign?: { key: string; A?: number; G?: number; E?: number; L?: number; C?: number };   // A: every companion in the company   // companions in the company react by their own alignment (G good · E evil · L law · C chaos)
  taint?: { n: number; power?: string };   // Corruption points for every member outright (they gave in to it), then the limit test
  takeGear?: string;       // the catalogue item handed back (whoever carries it)
  cursedRelic?: boolean;   // take the cursed relic this event showed (view detail): it keeps corrupting its bearer
  cleanse?: boolean | string;   // true: a temple lifts every curse; "memberId|key": that one thing only (user 2026-12-14). Before: in the company for gold (cost shown on the card)   // atonement: Corruption down by n (never below 0); mutations stay (GPT proposals 2026-12-11)   // WFRP 4e corruption exposure (minor/moderate/major), power = the god behind it
  careerChange?: string;   // a member of the right species takes up this career (hero first; see canBecome)
  dragonTame?: boolean | "elite";   // the Drakemaster tamed a dragon (mount; Dragon Rider promotion opens); "elite": the Elite one
  move?: string;           // region id or "random"
  end?: string;            // ending id
  fight?: FightDef;
  gear?: string | string[]; // catalogue id(s) given to the hero (a set of armour is a list)
  rune?: { no: number; on?: "weapon" | "armour" };  // a runesmith engraves a v54 rune on the hero's gear
  fate?: number;           // Fate points for every member
  title?: number;          // the hero's noble rank (config.titles): 1 남작 · 2 백작 · 3 공작 · 4 선제후
  learnRune?: boolean | "engineering";   // a runesmith in the party learns one rune they do not know yet: forgotten lore (config.rune.lore) or the Engineers' Guild's new engineering runes (config.rune.engineering)
  bless?: { key: string; name: string };   // Sigmar's temple blesses this weapon of the hero: it counts as magical
  magicItem?: { type?: string; name?: string };   // a magic item rolled on the v54 Archives tables (type: weapon, armour, shield, wand, ring, talisman, oddity, arrow, staff, scroll, random)
  titleUp?: boolean;       // one noble rank up (tournament win, human reputation milestones), up to 공작
  relic?: string;          // an ancient relic (giveRelic): dwarf-runic-weapon:axe|hammer, dwarf-runic-armour, asur-magic-hoeth, asur-magic-weapon:spear|sword, asur-magic-armour, anvil-of-doom
  anvilRunes?: number;     // the Anvil of Doom grants this many instant engravings (three runes per item as ever)
  anvilSupport?: number;   // a clan runesmith brings the Anvil of Doom to the next main/major battle this many times
  barding?: "mail" | "plate" | "ithilmar";        // barding for the hero's mount
  companion?: CompanionFx | CompanionFx[];  // quest companion story (several at once: a list)
  bond?: { id: string; n: number; key: string; why?: string; raw?: boolean } | { id: string; n: number; key: string; why?: string; raw?: boolean }[];   // raw: exactly n, not scaled (user 2026-12-13, Nio's act 3 +20)
}

export interface CompanionFx { id: string; do: "meet" | "join" | "leave" | "accept" | "part" | "die" | "realign"; align?: Align; force?: boolean }   // force: a story join that a low bond does not refuse (Garm and Dorin at Eight Peaks, user 2026-12-13)   // realign: the companion's alignment changes for good (Nio's turn, 2026-12-13)

export interface FightDef {
  enemies?: string[];      // D.ENEMY_PROFILES ids
  table?: boolean;         // roll the region's encounter table for the current Doom tier
  pursuers?: Race;         // the grudge-holding race's pursuers
  ally?: Race;             // fighting for this race: a win may bring a recruit offer
  vary?: { req: Req; add?: string[]; drop?: string[] }[];   // enemies added or removed by what happened before (4 at most)
  label?: string;
  background?: string;
  fullFormation?: boolean; // the whole enemy line comes: no halving for a lone fighter, no regional support taking any away
  duel?: boolean;          // the hero alone against one opponent, to yield, not to the death (tournament)
  hold?: number;           // won by holding out this many rounds (or by beating them all)
  rare?: { chance: number; enemies: string[]; label?: string; note?: string; win?: Result };   // sometimes a stronger foe instead
  win?: Result;
  lose?: Result;
}

export interface Result { text?: string; fx?: Fx }

export interface Check { stat?: string; skill?: string; diff?: string; who?: "best" | "hero" | "mutant"; alt?: { req: Req; diff: string } }

export interface ChoiceDef {
  stance?: "elf" | "dwarf" | "patron";
  label: string;
  req?: Req;
  align?: string | Partial<Align>;
  check?: Check;
  ok?: Result;
  okIf?: (Result & { req: Req })[];   // the first whose req holds replaces ok (user 2026-12-13: Nio's 「살아가는 방식」 reads her whole line)
  fail?: Result;
  act?: { kind: "move"; region: string } | { kind: "stay" } | { kind: "hire"; replace?: string } | { kind: "decline" } | { kind: "swap"; companion: string; replace?: string };
}

export interface EventDef {
  variants?: { req: Req; text: string }[];
  noAfterLines?: boolean;  // rewritten scenes (Eight Peaks): the old after-event lines and party asides stay silent
  figure?: string;         // a figure standing in the card (docs/art file), e.g. the runelord at the forge (2026-12-10)
  offer?: "cursed" | "cleanse";   // the card lists a cursed relic's exact specs, or the company's cursed items and the temple's price
  addenda?: { req: Req; text: string }[];   // every matching line is added after the (variant) text: earlier choices remembered in one sentence each
  id: string;
  kind: "main" | "scenario" | "common" | "payoff" | "grudge" | "doom" | "major" | "system";
  order?: number;          // main story: position in its region's line (1, 2, ...)
  region?: string;         // region id or "any"
  scenario?: string;
  title: string;
  text: string;
  bg?: string;
  req?: Req;
  first?: boolean;
  weight?: number;
  tier?: "low" | "mid" | "high";   // how often it comes up: low everyday, high rare and big (config.events.tierWeight); story events have none
  repeat?: number;         // 0/undefined = once; n = may come back n turns after it was seen
  chain?: boolean;         // only reached through another event's fx.next
  urgent?: boolean;        // shown as soon as its conditions hold, before the story (a companion leaving, ...)
  bundle?: boolean;        // main story: the next step follows at once, no time passes (one night, one siege)
  advanceOnLoss?: boolean; // main story: a lost fight still moves the story on (with its setback record)
  hidden?: boolean;        // major quest kept off the journal and map until its conditions are met
  choices: ChoiceDef[];
}

export type Req = string | Req[] | { any: Req[] };

export interface ChoiceView { i: number; label: string; locked?: string; align?: Align; check?: string; chance?: number; hints: string[] }
export interface EventView { id: string; kind: string; title: string; text: string; bg?: string; figure?: string; detail?: { title: string; lines: string[] }[]; choices: ChoiceView[] }

export interface Roll { who: string; label: string; target: number; roll: number; ok: boolean; sl: number }

export interface FightRequest {
  dialogueSource?: { id: string; index: number; stance?: string };
  enemies: string[];
  label: string;
  background: string;
  ally?: Race;
  win?: Result;
  lose?: Result;
  eventKind: string;
  doomTier: number;        // enemies get config.doom.enemyBonus[doomTier]
  mainEvent?: string;      // a main story event that is completed by winning this fight
  support?: string;        // why an enemy was taken off (regional support)
  retried?: boolean;       // already fought again once after a defeat (one retry per fight)
  duel?: boolean;          // hero alone, nobody dies and no Fate is lost (FightDef.duel)
  hold?: number;           // hold out this many rounds to win (FightDef.hold)
  note?: string;           // shown before the fight (a rare stronger foe, ...)
  solo?: string;           // alone: only half the enemies came (config.solo.enemyShare)
  eventXp?: number;        // the event's own resolution reward, paid on a win (config.rewards.event)
}

export interface Outcome { text: string; chips: string[]; roll?: Roll; fight?: FightRequest }

export interface FightResult {
  winner: "allies" | "enemies";
  /** per member: died in the battle (the engine's dead flag), and Fate left after the battle */
  allies: { memberId: string; dead: boolean; fate?: number }[];
}

/** A quest companion's story with the company (never a resource to spend). */
export interface CompanionState {
  stage: "met" | "temp" | "away" | "joined" | "benched" | "parted" | "dead";
  bond: number;
  state?: any;             // their character, kept while they are away
  keys: string[];          // bond changes already applied (each happens once)
}

/** A company runesmith's engraving work (v54 extended Runesmithing test, SL piles up each turn). */
export interface MarketOffer { id: string; base: number; price: number; stolen: boolean; bought?: boolean }
export interface MarketOrder { id: string; member: string; due: number; price: number }
export interface RuneJob { id?: string; smith: string; target: string; itemKey: string; rune: number; sl: number; need: number }

export interface LogEntry { turn: number; text: string; kind: string }

export interface Ending { id: string; title: string; text: string; bg?: string; retired?: boolean }   // retired: the hero laid down the sword alive and may take it up again

export interface Run {
  title?: number;                  // the hero's noble rank (0 none)
  anvilRunes?: number;             // engravings the company's Anvil of Doom still grants: done at once, three runes per item as ever (user 2026-12-12)
  anvilSupport?: number;           // uses left of the clan's Anvil of Doom support (relic event A3)
  market?: { turn: number; offers: MarketOffer[] };   // the black marketeer's cheap goods this visit
  orders?: MarketOrder[];          // designated black-market orders on their way
  v: 1;
  seed: number;
  rng: number;
  turn: number;
  region: string;
  visited: string[];
  gold: number;
  rep: Record<Race, number>;
  curseOffer?: CurseOffer;   // the cursed relic the current event shows, rolled once so the card shows exactly what is taken
  doom: number;
  fame: number;
  align: Align;
  flags: Record<string, number>;
  seen: Record<string, number>;         // event id → turn last seen
  queue: string[];
  members: Member[];
  fallen: { name: string; turn: number; cause: string; hero?: boolean }[];
  heroState?: any;                 // the hero's sheet kept when they fall (for the end-of-life summary)
  log: LogEntry[];
  pending: { kind: "event"; ev: EventDef; free: boolean } | { kind: "fight"; fight: FightRequest } | null;
  offer: { state: any; race: Race; price: number; align: Align } | null;
  lastMove: number;
  ended: Ending | null;
  crisis?: number;         // doom the late crisis has added so far (config.crisis)
  crisisAcc?: number;      // its fraction not yet a whole point
  doomWard?: number;       // doom a major quest took off below 0: it holds back the late crisis later
  endless?: boolean;       // the player chose to keep going past the 20 years; the company then retires only when asked
  warnings: string[];
  nextId: number;
  runeJobs?: RuneJob[];
  main?: Record<string, number>;   // region -> main story events completed
  companions?: Record<string, CompanionState>;
  nextMain?: number;               // turn from which the next main story event may come
  tiered?: boolean;                // a game begun with the three-tier weapons and armour (user 2026-12-14): gear turns into the sets
  hospital?: number;               // the company's hospital in the Empire, 0 (none) to 3 (config.hospital) — a base building
  base?: Record<string, number>;   // the other base buildings' levels: forge, training, tavern, workshop (config.base)
  tavern?: { turn: number; list: { state: any; race: Race; price: number; align: Align; tier: number }[] };   // this year's recruits
  forgeTrials?: Record<string, string>;   // item (member|key) → "four" / "twomaster" won, or "failed" (one try per item)
  hospitalAcc?: number;            // the hospital's doom relief not yet whole
  ward?: { member: Member; back: number }[];   // members away at the hospital until turn `back`
  restTurn?: number;               // a turn kept free for rest and repair (after a scenario ends or a main fight is lost)
}

const EVENTS: EventDef[] = (EVD as any).events;
applyTextEditsById("events", EVENTS);   // the user's own edits from the dialogue editor, over everything generated
const EV_BY = new Map(EVENTS.map(e => [e.id, e]));
const REGIONS: Record<string, any> = (REG as any).regions;
const ENDINGS: any[] = (END as any).endings;
applyTextEditsById("endings", ENDINGS);
applyTextEdits("epilogue", EPI);   // the base's lines at the end (2026-12-12)

export const config = CFG as any;
export const regions = REGIONS;
export const events = EVENTS;

// ---------------------------------------------------------------- rng

function next(run: Run): number {
  // mulberry32 kept in the run so a save resumes the same sequence
  let t = (run.rng = (run.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const d100 = (run: Run) => 1 + Math.floor(next(run) * 100);
const pick = <T>(run: Run, xs: T[]): T => xs[Math.floor(next(run) * xs.length)];
function weighted<T>(run: Run, xs: T[], w: (x: T) => number): T | undefined {
  const total = xs.reduce((s, x) => s + w(x), 0);
  let r = next(run) * total;
  for (const x of xs) { r -= w(x); if (r < 0) return x; }
  return xs[xs.length - 1];
}

// ---------------------------------------------------------------- characters

export const nameOf = (m: Member) => `${m.title ? m.title + " " : ""}${m.state.profile?.name || "이름 없음"}`;
export const living = (run: Run) => run.members;
export const hero = (run: Run) => run.members.find(m => m.hero)!;

export function fateOf(s: any): number { return E.derived(s).fate; }
export function setFate(s: any, n: number) { s.pointOverrides = { ...(s.pointOverrides || {}), fate: Math.max(0, n) }; }

/** Characteristic without talent bonuses (the 100 cap and the endeavour odds use this). */
export const baseStat = (s: any, key: string) => E.statBreakdown(s, key).ordinary;
export const totalStat = (s: any, key: string) => E.statBreakdown(s, key).total;

/** A finished v54 character, rolled at random (species/career optional). */
/** A character's gender (user 2026-12-10: the player chooses; NPCs have their own) — kept in the profile; older saves: male. */
export type Gender = "male" | "female";
export const genderOf = (s: any): Gender => s?.profile?.gender === "female" ? "female" : "male";
/** A partner's death frees the heart for someone new; the stage they reached stays in the record (flags). */
function widow(run: Run, id: string) { if (romanceOf(run, id)) { delete run.flags["has-partner"]; run.flags[`widowed-${id}`] = 1; } }
/** Where the hero stands with a companion (user 2026-12-12: two stages — lover at bond 70, spouse at 90, each by choice). */
export const romanceOf = (run: Run, id: string): "spouse" | "lover" | null => run.flags[`spouse-${id}`] ? "spouse" : run.flags[`lover-${id}`] ? "lover" : null;
export function randomCharacter(opts: { species?: string; careerId?: string; name?: string; gender?: Gender } = {}, taken: string[] = []) {
  const s = E.randomCharacter(R, opts);
  const gender: Gender = opts.gender ?? (Math.random() < 0.5 ? "female" : "male");
  s.profile = { ...(s.profile || {}), gender };
  if (!opts.name) {
    const byGender = (NAMES as any)[s.species] || (NAMES as any).Human;
    const all: string[] = byGender[gender] ?? byGender.male ?? [];
    // quest companions keep their names to themselves (도린, 가름, 레온, …)
    const reserved = Object.values((COMP as any).companions).map((d: any) => String(d.name).split(" ")[0]);
    const free = all.filter(n => !taken.includes(n) && !reserved.includes(n));
    const list = free.length ? free : all;
    E.renameCharacter(s, list[Math.floor(Math.random() * list.length)]);
  }
  E.finalize(R, s);
  autoEquip(s);
  return s;
}

/** The career's main characteristic a member would raise next: the cheapest of those the career buys at half price. */
function nextMainStat(s: any): { key: string; cost: number } | null {
  const opts = (E.availableStats(R, s) as string[]).map(k => ({ key: k, cost: E.advancementCost(R, s, "stat", k) as number | null })).filter(o => o.cost != null) as { key: string; cost: number }[];
  if (!opts.length) return null;
  const min = Math.min(...opts.map(o => o.cost));
  return opts.filter(o => o.cost === min).sort((a, b) => baseStat(s, a.key) - baseStat(s, b.key))[0];
}

/** The talent a career entry stands for on this member: the entry itself, the choice made for it before (state.specials),
 *  or, for an open entry ("(Any One)", "(Nobles, or Soldiers)"), one choice drawn from config.growth.any. Null: no choice fits. */
function careerTalentKey(s: any, entry: string, rnd: () => number): string | null {
  const done = s.specials?.[entry]; if (done) return done;
  const m = entry.match(/^(.*?) \((.*)\)$/); if (!m) return entry;
  const [, b, inner] = m, ranks = E.skillRanks(s) as Record<string, number>;
  let opts: string[];
  if (/^(Any|Any One|Any Colour Lore|Any Arcane Lore|as Trade)$/.test(inner)) {
    const held = (E.selectedTalents(s) as string[]).filter(t => t.startsWith(b + " (")).map(t => t.slice(b.length + 2, -1)).filter(x => !/^Any|as Trade/.test(x));
    if (b === "Savant") opts = Object.keys(ranks).filter(k => /^Lore \(/.test(k) && ranks[k] > 0).map(k => k.slice(6, -1));
    else if (b === "Arcane Magic" && held.length) opts = held.slice(0, 1);                       // one lore of magic only
    else if ((b === "Bless" || b === "Invoke") && (E.selectedTalents(s) as string[]).some(t => /^(Bless|Invoke) \(/.test(t)))   // one god
      opts = (E.selectedTalents(s) as string[]).filter(t => /^(Bless|Invoke) \(/.test(t)).map(t => t.replace(/^\w+ \((.*)\)$/, "$1")).filter(x => !/^Any/.test(x)).slice(0, 1);
    else if ((b === "Craftsman" || b === "Master Tradesman") && Object.keys(ranks).some(k => /^Trade \(/.test(k) && ranks[k] > 0))
      opts = Object.keys(ranks).filter(k => /^Trade \(/.test(k) && ranks[k] > 0).map(k => k.slice(7, -1));
    else opts = config.growth.any[b] ?? [];
  } else if (/ or |, /.test(inner)) opts = inner.split(/,? or |, /).map(x => x.trim()).filter(Boolean);
  else return entry;
  return opts.length ? `${b} (${opts[Math.floor(rnd() * opts.length)]})` : null;
}

/** One career talent, free, for a main characteristic just bought (user 2026-12-10). A talent not held yet comes first:
 *  from the levels reached (config.growth.order "newest": the current level before the lower ones; "random": all alike),
 *  then from up to `ahead` levels above; only when none is left does a held talent take its next rank, while the rules
 *  allow one (config.growth.talentRanks). */
function careerTalentOnce(s: any, rnd: () => number): string | null {
  const Gr = config.growth, c = E.career(R, s); if (!c) return null;
  const tiers: string[][] = [];
  if (Gr.order === "newest") for (let l = s.level; l >= 1; l--) tiers.push(c.levels[l - 1]?.talents ?? []);
  else tiers.push(c.levels.slice(0, s.level).flatMap((l: any) => l.talents));
  for (let k = 1; k <= (Gr.ahead ?? 0); k++) if (c.levels[s.level - 1 + k]) tiers.push(c.levels[s.level - 1 + k].talents);
  const reached = new Set<string>(c.levels.slice(0, s.level).flatMap((l: any) => l.talents));
  const pick = (entries: string[], fresh: boolean) => {
    const pool: { entry: string; key: string }[] = [];
    for (const entry of [...new Set(entries)]) {
      const key = careerTalentKey(s, entry, rnd);
      if (!key || !E.canTalent(R, s, key) || (E.rank(s, key) > 0) === fresh) continue;
      pool.push({ entry, key });
    }
    return pool.length ? pool[Math.floor(rnd() * pool.length)] : null;
  };
  let got: { entry: string; key: string } | null = null;
  for (const t of tiers) if ((got = pick(t, true))) break;
  if (!got && Gr.talentRanks) got = pick([...reached], false);
  if (!got) return null;
  const { entry, key } = got;
  if (key !== entry) { s.specials = s.specials || {}; s.specials[entry] = key; }
  s.boughtTalents[key] = (s.boughtTalents[key] || 0) + 1;
  E.initializeMagicGrants(s);
  // like a talent bought inside the career, a gift from the levels reached fills the promotion tracker (config.growth.giftTracker)
  const fill = Gr.giftTracker && reached.has(entry) ? 1 : 0; s.tracker += fill;
  s.history.push({ kind: "talent", key, cost: 0, amount: 0, trackerDelta: fill, gift: true, career: s.career, level: s.level, at: new Date().toISOString() });
  return key;
}
/** The talents a main characteristic step brings: config.growth.perBuy[level - 1] of them (the last entry for higher levels). */
function careerTalentGift(s: any, rnd: () => number): string[] {
  const Gr = config.growth; if (!Gr?.talentPerStat) return [];
  const per = Gr.perBuy ?? [1], n = per[Math.min(s.level, per.length) - 1] ?? 1, out: string[] = [];
  for (let i = 0; i < n; i++) { const t = careerTalentOnce(s, rnd); if (!t) break; out.push(t); }
  return out;
}

/** Buys the member's next main characteristic step if `budget` XP covers it; returns what was gained (labels), or null. */
function buyMainStat(s: any, budget: number, rnd: () => number): string[] | null {
  const o = nextMainStat(s); if (!o || o.cost > budget) return null;
  try { E.buy(R, s, "stat", o.key); } catch { return null; }
  return [statName(o.key), ...careerTalentGift(s, rnd).map(t => `재능 ${talentName(t)}`)];
}

/** Spends a member's XP on the career's main characteristics only (user 2026-12-10): the cheapest step first, the lower
 *  characteristic on a tie; what does not reach the next step is saved. Each step also brings one career talent. */
export function autoSpend(run: Run | null, s: any, keep = 0) {
  const rnd = run ? () => next(run) : Math.random;
  for (let guard = 0; guard < 200; guard++) if (!buyMainStat(s, s.xp - keep, rnd)) return;
}

function randomAlign(run: Run): Align {
  return { law: Math.floor(next(run) * 3) - 1, good: Math.floor(next(run) * 3) - 1 };
}

function addMember(run: Run, state: any, hero: boolean, align: Align, race?: Race): Member {
  const m: Member = {
    id: "m" + run.nextId++, state, hero, align, race,
    trust: config.alignment.trustStart, endeavour: "auto", joinedTurn: run.turn,
  };
  state.trained = state.trained || {};
  if (run.tiered) retool(state);   // their gear becomes their people's set (user 2026-12-14)
  run.members.push(m);
  return m;
}

// ---------------------------------------------------------------- run setup

export interface NewRunOptions {
  seed?: number;
  hero: any;               // v54 state
  companions?: any[];      // characters made at the start (optional)
  region?: string;         // starting region; random when absent
}

/** Where a new company may begin: every region whose road is open from the start (user 2026-12-10: not Karaz Ankor). */
export const startRegions = () => Object.keys(REGIONS).filter(r => !(config as any).travel.locks?.[r]);
export function createRun(o: NewRunOptions): Run {
  const seed = o.seed ?? Math.floor(Math.random() * 2 ** 31);
  const run: Run = {
    v: 1, seed, rng: seed >>> 0, turn: 0, region: "", visited: [],
    gold: config.start.gold, rep: { ...config.start.rep }, doom: config.start.doom, fame: 0,
    align: { law: 0, good: 0 }, flags: {}, seen: {}, queue: [], members: [], fallen: [], log: [],
    pending: null, offer: null, lastMove: 0, ended: null, warnings: [], nextId: 1, tiered: true,
  };
  const starts = startRegions();
  run.region = o.region && starts.includes(o.region) ? o.region : pick(run, starts);
  run.visited.push(run.region);
  addMember(run, o.hero, true, { law: 0, good: 0 });
  for (const c of (o.companions || []).slice(0, config.partyMax - 1)) addMember(run, c, false, randomAlign(run));
  log(run, `${regionName(run.region)}에서 모험을 시작했다.`, "move");
  return run;
}

export const regionName = (id: string) => REGIONS[id]?.name ?? id;

// ---------------------------------------------------------------- calendar and labels

export function dateOf(run: Run, turn = run.turn) {
  const m0 = (config.calendar.startMonth - 1) + Math.max(0, turn - 1) * config.calendar.monthsPerTurn;
  return { year: config.calendar.startYear + Math.floor(m0 / 12), month: (m0 % 12) + 1 };
}
export const maxTurns = () => Math.round(config.calendar.maxYears * 12 / config.calendar.monthsPerTurn);
export function dateLabel(run: Run) { const d = dateOf(run); return `제국력 ${d.year}년 ${d.month}월`; }

export function doomTier(doom: number): number {
  let t = 0;
  config.doom.tiers.forEach((x: any, i: number) => { if (doom >= x.at) t = i; });
  return t;
}
export function fameLevel(fame: number): number {
  let t = 0;
  config.fame.levels.forEach((x: any, i: number) => { if (fame >= x.at) t = i; });
  return t;
}
export const fameName = (fame: number) => config.fame.levels[fameLevel(fame)].name;
export const doomName = (doom: number) => config.doom.tiers[doomTier(doom)].name;

/** "질서 선", "진정한 중립" … from the hero's accumulated alignment. */
export function alignLabel(a: Align, scaled = true): string {
  const band = scaled ? config.alignment.neutralBand : 0.5;
  const law = a.law >= band ? "질서" : a.law <= -band ? "혼돈" : "중립";
  const good = a.good >= band ? "선" : a.good <= -band ? "악" : "중립";
  return law === "중립" && good === "중립" ? "진정한 중립" : `${law} ${good}`;
}
export const heroAxis = (run: Run): Align => ({
  law: Math.sign(Math.trunc(run.align.law / config.alignment.neutralBand)),
  good: Math.sign(Math.trunc(run.align.good / config.alignment.neutralBand)),
});

// ---------------------------------------------------------------- conditions

const CMP: Record<string, (a: number, b: number) => boolean> = {
  ">=": (a, b) => a >= b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, "<": (a, b) => a < b, "=": (a, b) => a === b, "==": (a, b) => a === b, "!=": (a, b) => a !== b,
};

function value(run: Run, key: string): number | null {
  const [k, sub] = key.split(":");
  switch (k) {
    case "flag": return run.flags[sub] || 0;
    case "rep": return run.rep[sub as Race] ?? null;
    case "doom": return run.doom;
    case "doomTier": return doomTier(run.doom);
    case "fame": return fameLevel(run.fame);
    case "gold": return run.gold;
    case "title": return run.title ?? 0;   // noble rank: 1 남작 2 백작 3 공작 4 선제후
    case "turn": return run.turn;
    case "since": return sub in run.seen ? run.turn - run.seen[sub] : -999;   // turns since that event was seen (Eight Peaks, 2026-12-13)
    case "year": return Math.floor((run.turn - 1) * config.calendar.monthsPerTurn / 12) + 1;
    case "party": return run.members.length;
    case "align": return run.align[sub as keyof Align] ?? null;
    case "main": return run.main?.[sub] ?? 0;
    case "bond": return run.companions?.[sub]?.bond ?? 0;
    case "corruption": return Math.max(0, ...run.members.filter(m => !m.support).map(m => m.state.corruption || 0));   // the most corrupted member
    case "mutants": return run.members.filter(m => !m.support && visibleMutations(m.state).length).length;   // members with a visible mutation
    default: return null;
  }
}

/** One condition string. See docs/CAMPAIGN_DATA.md for the list. */
export function test(run: Run, req: Req | undefined): boolean {
  if (req == null) return true;
  if (Array.isArray(req)) return req.every(r => test(run, r));
  if (typeof req === "object") return req.any.some(r => test(run, r));
  let s = req.trim(), neg = false;
  if (s.startsWith("!")) { neg = true; s = s.slice(1); }
  let ok: boolean;
  const m = s.match(/^([a-zA-Z]+(?::[\w-]+)?)\s*(>=|<=|==|!=|=|>|<)\s*(-?\d+)$/);
  if (m) {
    const v = value(run, m[1]);
    if (v == null) throw Error(`알 수 없는 조건: ${req}`);
    ok = CMP[m[2]](v, Number(m[3]));
  } else {
    const [k, sub] = s.split(":");
    switch (k) {
      case "flag": ok = (run.flags[sub] || 0) > 0; break;
      case "region": ok = run.region === sub; break;
      case "visited": ok = run.visited.includes(sub); break;
      case "seen": ok = sub in run.seen; break;
      case "grudge": ok = sub ? run.rep[sub as Race] < config.rep.grudgeBelow : RACES.some(r => run.rep[r] < config.rep.grudgeBelow); break;
      case "species": ok = run.members.some(x => x.state.species === sub); break;
      case "hero": ok = hero(run)?.state.species === sub; break;   // events only for a hero of this people
      case "runesmith": ok = run.members.some(m => isRunesmith(m)); break;   // a runesmith travels with the company
      case "alignment": ok = alignLabel(run.align) === sub.replace(/_/g, " "); break;
      case "with": ok = run.members.some(m => m.companion === sub); break;               // travelling with us now
      case "joined": ok = run.members.some(m => m.companion === sub && !m.temp); break;    // formal companion, in the company now
      case "met": ok = !!run.companions?.[sub]; break;
      case "romance": ok = !!CDEF[sub]?.gender && !!hero(run) && genderOf(hero(run)!.state) !== CDEF[sub].gender; break;   // user 2026-12-12: romance only between a man and a woman
      case "recruit": ok = canRecruit(run, sub); break;
      case "canbecome": ok = !!careerCandidate(run, sub); break;                           // someone can take up this career
      case "dragontamer": ok = !!dragonTamer(run); break;
      case "cursed": ok = cursedItems(run).length > 0; break;   // someone carries a cursed relic
      case "mutant": ok = sub === "hero" ? visibleMutations(hero(run)?.state ?? {}).length > 0 : sub ? concealOf(mutant(run)) === sub : !!mutant(run); break;   // mutant · mutant:hero · mutant:hard|none (how well it hides)                                   // a Drakemaster without a dragon                                    // formal join offer (bond + no elf slips)
      default: throw Error(`알 수 없는 조건: ${req}`);
    }
  }
  return neg ? !ok : ok;
}

// ---------------------------------------------------------------- the turn

export type Step = { kind: "event"; view: EventView; turnNotes: string[] } | { kind: "fight"; fight: FightRequest } | { kind: "ended"; ending: Ending };

/** Moves the run to its next decision: the pending event/fight, or a new turn's event. */
/** A new game's gear stays in the sets: whatever came in (a relic, a reward, a hire) is turned at once. */
function retoolRun(run: Run) { if (run.tiered) for (const m of run.members) retool(m.state); }
export function advance(run: Run): Step {
  retoolRun(run);
  if (run.ended) return { kind: "ended", ending: run.ended };
  if (run.doom >= config.doom.max && !run.pending) return finish(run, endingById("doom"));   // the crisis can also fill it on the road
  if (run.pending?.kind === "event") return { kind: "event", view: view(run, run.pending.ev), turnNotes: [] };
  if (run.pending?.kind === "fight") return { kind: "fight", fight: run.pending.fight };

  const notes: string[] = [];
  let ev = freeEvent(run);
  let free = !!ev;
  if (!ev) {
    if (!run.endless && run.turn >= maxTurns()) return finish(run, retirement(run));
    run.turn++;
    notes.push(...crisisTick(run), ...hospitalTick(run));
    if (run.doom >= config.doom.max) return finish(run, endingById("doom"));
    joinOffers(run);   // a bond that already meets the bar (old saves, eased bars) asks at once
    notes.push(...deliverOrders(run));
    notes.push(...endeavours(run));
    notes.push(...curseTick(run));
    if (run.ended) return { kind: "ended", ending: run.ended };
    notes.push(...autoGrowth(run));
    ev = run.restTurn === run.turn && !EVENTS.some(e => e.urgent && eligible(run, e)) ? restEvent(run) : pickEvent(run);
    free = false;
  }
  run.pending = { kind: "event", ev, free };
  run.seen[ev.id] = run.turn;
  return { kind: "event", view: view(run, ev), turnNotes: notes };
}

function freeEvent(run: Run): EventDef | null {
  while (run.queue.length) {
    const id = run.queue.shift()!;
    if (id === "@recruit" && run.offer) return recruitEvent(run);
    if (id.startsWith("@swap:") && CDEF[id.slice(6)]) return swapEvent(run, id.slice(6));
    if (id === "@bless") return blessEvent(run);
    const ev = EV_BY.get(id);
    if (ev) return ev;
    run.warnings.push(`없는 사건 id: ${id}`);
  }
  return null;
}

const fresh = (run: Run, e: EventDef) =>
  e.repeat ? !(e.id in run.seen) || run.turn - run.seen[e.id] >= e.repeat : !(e.id in run.seen);
const eligible = (run: Run, e: EventDef) =>
  (e.kind === "main" || fresh(run, e)) &&
  (!e.region || e.region === "any" || e.region === run.region) &&
  test(run, e.req);

/** The region's next main story event if its turn has come (the line goes in `order`). */
function nextMain(run: Run): EventDef | null {
  if (run.turn < (run.nextMain ?? 0)) return null;
  if ((value(run, "year") ?? 1) < ((config.main as any).fromYear ?? 1)) return null;   // the story begins in its year (user 2026-12-13: year 2)
  const done = run.main?.[run.region] ?? 0;
  return EVENTS.find(e => e.kind === "main" && e.region === run.region && e.order === done + 1 && test(run, e.req)) ?? null;
}

/** Main story progress: the step is done once the event resolves (or its fight is won). */
function completeMain(run: Run, ev: EventDef) {
  (run.main ||= {})[ev.region!] = Math.max(run.main[ev.region!] ?? 0, ev.order ?? 0);
  const M = config.main;
  // steps of the same scenario follow on the next turn; a new scenario waits a gap of common events
  const after = EVENTS.find(e => e.kind === "main" && e.region === ev.region && e.order === (ev.order ?? 0) + 1);
  if (ev.bundle && after) { run.queue.push(after.id); log(run, `이야기 진행 · ${ev.title}`, "main"); return; }   // same night: no turn, no common events
  // each step is a small event of its own: the next one comes after some flowing time (turns of minor events);
  // a new scenario starts after a rest turn and a longer gap
  const same = ev.scenario && after?.scenario === ev.scenario;
  run.nextMain = same ? run.turn + 1 + (M.stepGap ?? 1)
    : run.turn + 1 + M.gapMin + Math.floor(next(run) * (M.gapMax - M.gapMin + 1));
  if (!same) run.restTurn = run.turn + 1;
  log(run, `이야기 진행 · ${ev.title}`, "main");
}

/** The life told in a few lines at the end: age at the start and the end, how it ended, what the company did. */
export function lifeSummary(run: Run) {
  const h = run.members.find(m => m.hero), fallen = run.fallen.find(f => (f as any).hero) ?? (h ? null : run.fallen[run.fallen.length - 1]);
  const st = h?.state ?? run.heroState;
  const months = run.turn * config.calendar.monthsPerTurn, startAge = Number(st?.profile?.age) || 0;
  const majors = EVENTS.filter(e => e.kind === "major" && !e.chain && run.flags["done-" + e.id.replace(/^major-/, "")]).map(e => e.title.replace(/^대형 퀘스트 · /, ""));
  const comps = Object.entries(run.companions || {}).map(([id, c]: any) => ({ name: CDEF[id]?.name ?? id, stage: c.stage })).filter(c => ["joined", "dead", "parted", "benched"].includes(c.stage));
  return {
    name: h ? nameOf(h) : fallen?.name ?? "주인공", species: st?.species, career: st ? careerLevelName(st) : "",
    startAge, endAge: startAge + Math.floor(months / 12), years: Math.floor(months / 12), months: months % 12,
    died: run.ended?.id === "death", damned: run.ended?.id === "damned", cause: fallen?.cause, regions: run.visited.map(regionName),
    main: run.visited.map(r => ({ region: regionName(r), done: mainDone(run, r), total: mainTotal(r) })),
    majors, companions: comps, lost: run.fallen.filter(f => f.name !== fallen?.name).map(f => f.name),
    fame: fameName(run.fame), rep: { ...run.rep }, doom: run.doom, title: config.titles.names[run.title ?? 0] || "",
  };
}

export const mainTotal = (region: string) => EVENTS.filter(e => e.kind === "main" && e.region === region).length;
export const mainDone = (run: Run, region: string) => run.main?.[region] ?? 0;
export const mainEvents = (region: string) => EVENTS.filter(e => e.kind === "main" && e.region === region).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
/** Major quests already announced and open again now: the journal offers to start them (they no longer pop up by themselves). */
export const startableMajors = (run: Run) => EVENTS.filter(e => e.kind === "major" && !e.chain && e.id in run.seen && (!e.region || e.region === "any" || e.region === run.region) && test(run, e.req));
export function startMajor(run: Run, id: string) {
  const e = startableMajors(run).find(x => x.id === id);
  if (!e) throw Error("지금은 시작할 수 없는 대형 퀘스트입니다.");
  if (!run.queue.includes(id)) run.queue.push(id);
}
export const majorsOf = (region: string) => EVENTS.filter(e => e.kind === "major" && e.region === region && !e.chain);
/** Majors the player may know about: hidden ones stay unnamed until they open up or are done. */
export const visibleMajors = (run: Run, region: string) =>
  majorsOf(region).filter(e => !e.hidden || run.flags["done-" + e.id.replace(/^major-/, "")] || test(run, e.req));

function pickEvent(run: Run): EventDef {
  const pool = EVENTS.filter(e => e.kind !== "system" && e.kind !== "main" && !e.chain && eligible(run, e));
  const by = (k: string) => pool.filter(e => e.kind === k);
  const TW = (config.events as any).tierWeight || {};
  const w = (e: EventDef) => (e.weight ?? 1) * (e.tier ? TW[e.tier] ?? 1 : 1);

  const first = pool.filter(e => e.first || (e.kind === "major" && !(e.id in run.seen)));
  if (first.length) return first[0];
  const urgent = pool.filter(e => e.urgent);
  if (urgent.length) return urgent[0];

  const main = nextMain(run);   // the story line comes first when its turn is due
  if (main) return main;

  if (run.turn - run.lastMove >= config.events.moveOffer.every && next(run) < config.events.moveOffer.chance) {
    run.lastMove = run.turn;
    return moveEvent(run);
  }

  const grudges = RACES.filter(r => run.rep[r] < config.rep.grudgeBelow);
  if (grudges.length && next(run) < config.events.grudgeChance) {
    const g = by("grudge");
    return g.length ? weighted(run, g, w)! : pursuitEvent(run, pick(run, grudges));
  }

  const doomP = config.events.doomChance[doomTier(run.doom)] ?? 0;
  if (next(run) < doomP && by("doom").length) return weighted(run, by("doom"), w)!;

  // rare, big events (tier "high", e.g. relics in ruins) get their own small chance per free turn, so they stay
  // rare however few other events are open; everything else is chosen as before
  const sc = [...by("scenario"), ...by("payoff")], co = by("common");
  const rare = [...sc, ...co].filter(e => e.tier === "high");
  if (rare.length && next(run) < ((config.events as any).rareChance ?? 0.06)) return weighted(run, rare, w)!;
  const scN = sc.filter(e => e.tier !== "high"), coN = co.filter(e => e.tier !== "high");
  if (scN.length && (!coN.length || next(run) < config.events.scenarioShare)) return weighted(run, scN, w)!;
  if (coN.length) return weighted(run, coN, w)!;
  return quietEvent(run);
}

// ---------------------------------------------------------------- generated events

function moveEvent(run: Run): EventDef {
  const ways = Object.keys(REGIONS).filter(r => r !== run.region && !regionLock(run, r));
  if (!ways.length) return quietEvent(run);
  const to = pick(run, ways);
  return {
    id: "@move", kind: "system", title: "갈림길",
    text: `${regionName(to)}(으)로 향하는 상단이 길동무를 찾는다. 몇 달 길이지만 호위가 있으면 든든하다고 한다. 함께 떠날 수도, 이곳에 남을 수도 있다.`,
    choices: [
      { label: `${regionName(to)}(으)로 떠난다`, act: { kind: "move", region: to } },
      { label: `${regionName(run.region)}에 남는다`, act: { kind: "stay" } },
    ],
  };
}

/** Why the road to a region is closed ("" when open): config.travel.locks (user 2026-12-10: Karaz Ankor opens only after
 *  the Angrund envoy's call is accepted). Story moves (fx.move) are not held back. */
export function regionLock(run: Run, to: string): string {
  const l = (config as any).travel.locks?.[to];
  if (!l || run.flags[l.flag]) return "";
  for (const [race, n] of Object.entries<number>(l.orRep || {})) if ((run.rep[race as Race] ?? 0) >= n) return "";   // or enough standing with that people (user 2026-12-12: Karaz at dwarf 10)
  return l.why;
}
/** Why the company cannot set off now ("" when it can): a fight, or a story step that follows straight on from the last
 *  one (a same-night chain, the next step of a quest). An event card that merely came up this season does not hold the
 *  company (user 2026-12-14: with a story card nearly always showing, the map's road was never open); leaving lets it go,
 *  and it can come up again (travel). */
export function travelBlock(run: Run): string {
  if (run.ended) return "모험이 끝났습니다.";
  if (run.pending?.kind === "fight") return "전투를 마친 뒤 떠날 수 있습니다.";
  if (run.pending?.kind === "event" && run.pending.free && !run.pending.ev.id.startsWith("@")) return `「${run.pending.ev.title}」을(를) 마친 뒤 떠날 수 있습니다.`;
  if (run.queue.length) return "이어지는 이야기를 마친 뒤 떠날 수 있습니다.";
  return "";
}
/** The late crisis (user 2026-12-10): from config.crisis.startYear the world darkens by itself, whatever the company does —
 *  a little at first, more each season, config.crisis.total doom in all by the twentieth year (turn k of N adds
 *  total·2k/(N(N+1))). Each region's major quest (−15 to −20) wins it back, so a company that finishes the three ends near
 *  the doom it began with. Doom a major quest took off below 0 is kept (run.doomWard) and holds the crisis back first. */
function crisisTick(run: Run): string[] {
  const K = (config as any).crisis, monthsPerTurn = config.calendar.monthsPerTurn;
  const start = Math.round(K.startYear * 12 / monthsPerTurn), N = maxTurns() - start, k = run.turn - start;
  if (k <= 0 || k > N || (run.crisis ?? 0) >= K.total) return [];
  const notes: string[] = [];
  if (k === 1 || run.crisis === undefined) { notes.push(K.startNote); log(run, K.startNote, "doom"); run.crisis = run.crisis ?? 0; }
  run.crisisAcc = (run.crisisAcc || 0) + K.total * 2 * k / (N * (N + 1));
  let add = Math.floor(run.crisisAcc); run.crisisAcc -= add;
  add = Math.min(add, K.total - (run.crisis ?? 0)); if (add <= 0) return notes;
  const before = run.crisis ?? 0; run.crisis = before + add;
  const held = Math.min(run.doomWard || 0, add); if (held) run.doomWard = (run.doomWard || 0) - held;
  const t0 = doomTier(run.doom); run.doom = clamp(run.doom + add - held, 0, config.doom.max);
  if (Math.floor(run.crisis / 10) > Math.floor(before / 10)) notes.push(`후반 위기 · 파멸이 저절로 차오른다 (누적 +${run.crisis} / ${K.total})`);
  if (doomTier(run.doom) !== t0) { const m = `세상이 ${doomName(run.doom)}에 접어들었다`; notes.push(m); log(run, m, "doom"); }
  return notes;
}
// ---------------------------------------------------------------- the base (user 2026-12-12)

const BASE = () => (config as any).base;
export const BASE_IDS = ["hospital", "forge", "training", "tavern", "workshop"] as const;
export type BaseId = typeof BASE_IDS[number];
/** A base building's level, 0 (not built) to 3. The hospital keeps its own field (it came first). */
export const baseLevel = (run: Run, id: string): number => id === "hospital" ? run.hospital ?? 0 : run.base?.[id] ?? 0;
/** The base comes with the first noble title (남작); a hospital built before that keeps the base open. */
export const baseUnlocked = (run: Run) => (run.title ?? 0) >= 1 || BASE_IDS.some(id => baseLevel(run, id) > 0);
/** How far the title lets any building grow: 남작 1, 백작 2, 공작 and up 3. */
export const baseCap = (run: Run) => BASE().titleCap[run.title ?? 0] ?? 3;
export function baseInfo(run: Run) {
  const B = BASE(), cap = baseCap(run);
  return { unlocked: baseUnlocked(run), cap, title: config.titles.names[run.title ?? 0] || "",
    buildings: BASE_IDS.map(id => { const lv = baseLevel(run, id), cost = B.costs[lv];
      return { id, name: B.buildings[id].name, plot: B.buildings[id].plot, level: lv, levelName: lv ? B.buildings[id].levels[lv - 1] : "", cost: lv < 3 ? cost : null,
        capped: lv < 3 && lv >= cap, capTitle: lv < 3 ? config.titles.names[B.titleCap.findIndex((x: number) => x > lv)] ?? "" : "", afford: lv < 3 && run.gold >= cost }; }) };
}
/** Founds a base building, or builds it out one level (gold 100 → 1,000 → 5,000; the title caps the level). */
export function buildBase(run: Run, id: string): string {
  const B = BASE(), lv = baseLevel(run, id), b = B.buildings[id];
  if (!b) throw Error("없는 건물입니다.");
  if (!baseUnlocked(run)) throw Error("본거지는 남작 작위를 받으면 얻는다.");
  if (lv >= 3) throw Error(`${b.name}은(는) 이미 가장 높은 단계입니다.`);
  if (lv >= baseCap(run)) { const need = config.titles.names[B.titleCap.findIndex((x: number) => x > lv)]; throw Error(`${need} 작위가 있어야 ${lv + 1}단계로 증축할 수 있습니다.`); }
  const cost = B.costs[lv];
  if (run.gold < cost) throw Error(`골드가 모자랍니다 (${cost.toLocaleString()} 필요).`);
  run.gold -= cost;
  if (id === "hospital") run.hospital = lv + 1; else (run.base ??= {})[id] = lv + 1;
  const name = b.levels[lv], m = lv ? `본거지의 ${josa(b.name, "을", "를")} ${josa(name, "으로", "로")} 증축했다` : `본거지에 ${josa(name, "을", "를")} 세웠다`;
  log(run, `${m} (${cost.toLocaleString()} 골드).`, "event");
  return m;
}

// ---------------------------------------------------------------- the hospital (user 2026-12-12)

const HOSP = () => (config as any).hospital;
/** A Korean particle after a word: `a` after a final consonant, `b` otherwise (으로/로 also treats ㄹ as no consonant). */
export function josa(word: string, a: string, b: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00; if (c < 0 || c > 11171) return word + b;
  const fin = c % 28; return word + (fin && !(a === "으로" && fin === 8) ? a : b);
}
/** The hospital's state for the panel: level, what it does now, the next upgrade, who is away. */
export function hospitalInfo(run: Run) {
  const H = HOSP(), lv = run.hospital ?? 0, cur = lv ? H.levels[lv - 1] : null, nxt = H.levels[lv] ?? null;
  return { level: lv, name: cur?.name ?? "", place: H.place, doomPerTurn: cur?.doomPerTurn ?? 0, purify: cur?.purify ?? 0, stayTurns: H.stayTurns,
    next: nxt ? { name: nxt.name, cost: nxt.cost, doomPerTurn: nxt.doomPerTurn, purify: nxt.purify, afford: run.gold >= nxt.cost } : null,
    ward: (run.ward ?? []).map(w => ({ name: nameOf(w.member), back: w.back, corruption: w.member.state.corruption || 0 })) };
}
/** Founds the hospital, or raises it one level (100 → 1,000 → 5,000 gold). */
export function buildHospital(run: Run): string { return buildBase(run, "hospital"); }
/** Sends a member to recuperate: their Corruption falls by the hospital's level and they are away config.hospital.stayTurns
 *  turns. The hero may go too: the company then rests (the next turn has no event). */
export function sendToHospital(run: Run, memberId: string): string {
  const H = HOSP(), lv = run.hospital ?? 0;
  if (!lv) throw Error("병원을 먼저 세워야 합니다.");
  if (run.pending?.kind === "fight") throw Error("전투 중에는 보낼 수 없습니다.");
  const m = run.members.find(x => x.id === memberId); if (!m) throw Error("없는 단원입니다.");
  const p = H.levels[lv - 1].purify, before = m.state.corruption || 0, after = p === "all" ? 0 : Math.max(0, before - p);
  m.state.corruption = after;
  if (m.hero) {
    run.restTurn = run.turn + 1;
    log(run, `${josa(nameOf(m), "이", "가")} 병원에서 요양했다 · 오염 ${before} → ${after}. 모험단은 쉬어 간다.`, "event");
    return `${nameOf(m)} 요양 · 오염 ${before} → ${after} · 다음 턴은 쉬어 간다`;
  }
  run.members = run.members.filter(x => x !== m);
  (run.ward ??= []).push({ member: m, back: run.turn + H.stayTurns });
  arrangeParty(run);
  log(run, `${josa(nameOf(m), "이", "가")} ${H.place}의 병원으로 요양을 떠났다 · 오염 ${before} → ${after}.`, "event");
  return `${nameOf(m)} 요양 · 오염 ${before} → ${after} · ${H.stayTurns * config.calendar.monthsPerTurn}개월 뒤 돌아온다`;
}
/** Each turn: the hospital eases Doom, and members whose stay is over come back. */
function hospitalTick(run: Run): string[] {
  const notes: string[] = [], lv = run.hospital ?? 0;
  if (lv) {
    const acc = (run.hospitalAcc || 0) + HOSP().levels[lv - 1].doomPerTurn, whole = Math.floor(acc);
    run.hospitalAcc = acc - whole; const n = Math.min(whole, run.doom);
    if (n > 0) { const t0 = doomTier(run.doom); run.doom -= n; notes.push(`병원 · 파멸 -${n}`); if (doomTier(run.doom) !== t0) log(run, `세상이 ${doomName(run.doom)}(으)로 물러났다`, "doom"); }
  }
  const back = (run.ward ?? []).filter(w => run.turn >= w.back);
  if (back.length) {
    run.ward = (run.ward ?? []).filter(w => run.turn < w.back);
    for (const w of back) { run.members.push(w.member); notes.push(`${nameOf(w.member)} · 요양을 마치고 돌아왔다`); log(run, `${josa(nameOf(w.member), "이", "가")} 요양을 마치고 돌아왔다.`, "party"); }
    arrangeParty(run);
  }
  return notes;
}

/** The late crisis at a glance (journal): not yet / under way, how much it has added, and what holds it back. */
export function crisisInfo(run: Run): { started: boolean; inYears: number; added: number; total: number; ward: number } {
  const K = (config as any).crisis, start = Math.round(K.startYear * 12 / config.calendar.monthsPerTurn);
  return { started: run.turn > start, inYears: Math.max(0, Math.ceil((start - run.turn) * config.calendar.monthsPerTurn / 12)), added: run.crisis ?? 0, total: K.total, ward: run.doomWard ?? 0 };
}
/** Six months on the road (config.travel.turns turns): no events, while training, growth and orders go on. */
function roadTurns(run: Run): string[] {
  const notes: string[] = [];
  for (let i = 0; i < (config as any).travel.turns; i++) {
    if (!run.endless && run.turn >= maxTurns()) break;
    run.turn++;
    notes.push(...crisisTick(run), ...hospitalTick(run), ...deliverOrders(run), ...endeavours(run), ...autoGrowth(run));
  }
  return notes;
}
/** Travels to another region from the map (user 2026-12-10): six months on the road (config.travel.turns turns) with no
 *  events — training, growth and orders go on — then the company arrives. A small event left waiting is let go. */
export function travel(run: Run, to: string): string[] {
  if (!REGIONS[to] || to === run.region) throw Error("갈 수 없는 곳입니다.");
  const why = regionLock(run, to) || travelBlock(run); if (why) throw Error(why);
  const left = run.pending?.kind === "event" ? run.pending.ev : null;
  if (left && run.seen[left.id] === run.turn) delete run.seen[left.id];   // the card left unanswered can come up again
  run.pending = null;
  const notes: string[] = [`${regionName(run.region)}에서 ${regionName(to)}(으)로 떠난다 (길 위에서 ${(config as any).travel.turns * 2}개월)`, ...roadTurns(run)];
  run.region = to; run.lastMove = run.turn;
  if (!run.visited.includes(to)) run.visited.push(to);
  notes.push(`${regionName(to)}에 도착했다`, ...regionTemps(run));
  log(run, `${regionName(to)}(으)로 이동했다.`, "move");
  return notes;
}

function pursuitEvent(run: Run, race: Race): EventDef {
  return {
    id: "@pursuit-" + race, kind: "grudge", title: "추격대",
    text: `${RACE_NAME[race]}의 원한이 당신을 쫓아왔다. 무장한 자들이 길을 막는다.`,
    choices: [
      { label: "맞서 싸운다", ok: { fx: { fight: { pursuers: race, label: `${RACE_NAME[race]} 추격대` } } } },
      { label: "보상금을 치른다 (골드 20)", req: "gold>=20", ok: { text: "돈주머니를 받아 들고 그들은 물러갔다.", fx: { gold: -20 } } },
    ],
  };
}

const QUIET = [
  "별다른 일 없이 계절이 지나갔다. 길 위의 날들이 조용히 쌓였다.",
  "비가 그치지 않는 몇 주였다. 모험단은 주막에 머물며 소식을 기다렸다.",
  "장터를 몇 번 지났고, 몇 번 길을 잘못 들었다. 큰일은 없었다.",
  "밤마다 불가에서 같은 이야기가 오갔다. 그래도 아무도 지루해하지 않았다.",
  "작은 의뢰 몇 개로 끼니를 이었다. 이름을 남길 일은 아니었다.",
];
function quietEvent(run: Run): EventDef {
  return { id: "@quiet", kind: "system", title: "조용한 나날", text: QUIET[Math.floor(next(run) * QUIET.length)], choices: [{ label: "계속한다", ok: {} }] };
}
/** The rest turn after a scenario or a lost main fight: no event, the company mends and trains. */
function restEvent(_run: Run): EventDef {
  return { id: "@quiet", kind: "system", title: "정비", text: "한 고비를 넘긴 모험단은 숨을 고른다. 상처를 싸매고 장비를 손보고, 다음 일을 이야기한다.", choices: [{ label: "계속한다", ok: {} }] };
}

function recruitEvent(run: Run): EventDef {
  const o = run.offer!;
  const s = o.state, career = E.career(R, s);
  const who = `${RACE_NAME[o.race]} ${career ? careerLevelName(s) : ""} ${s.profile.name}`;
  const choices: ChoiceDef[] = [];
  if (run.members.length < config.partyMax) choices.push({ label: `고용한다 (골드 ${o.price})`, req: `gold>=${o.price}`, act: { kind: "hire" } });
  else for (const m of run.members.filter(x => !x.hero)) choices.push({ label: `${josa(nameOf(m), "을", "를")} 내보내고 고용한다 (골드 ${o.price})`, req: `gold>=${o.price}`, act: { kind: "hire", replace: m.id } });
  choices.push({ label: "거절한다", act: { kind: "decline" } });
  return {
    id: "@recruit", kind: "system", title: "합류 제안",
    text: `함께 싸운 ${who}이(가) 모험단에 들어오고 싶어 한다. 성향은 ${alignLabel(o.align, false)}.`,
    choices,
  };
}

/** Sigmar's priest blesses one weapon the hero carries: it then counts as a magical weapon (it can wound daemons). */
export const heroWeapons = (run: Run) => ownedItems(hero(run).state).filter((r: any) => r.item && String(r.item.category).startsWith("무기") && !/맨손/.test(r.name));
function blessEvent(run: Run): EventDef {
  const ws = heroWeapons(run);
  return {
    id: "@bless", kind: "scenario", title: "망치 앞의 서약", bg: "event-empire-town",
    text: "사제가 성수를 적신 손으로 무기 위에 망치의 표식을 긋는다. '지그마는 자기 백성을 지킨 손을 기억한다. 이 무기는 이제 어둠이 두려워하는 쇠다.' 어느 무기를 내밀지 고른다.",
    choices: [...ws.map((w: any) => { const nm = w.item?.name || w.name; return { label: `${nm}을(를) 내민다`, ok: { text: `${nm}에 망치의 표식이 새겨졌다. 날 끝에 희미한 빛이 머문다.`, fx: { bless: { key: w.key, name: nm }, flag: "sigmar-blessed" } } }; }),
      { label: "지금은 사양한다", ok: { text: "사제는 고개를 끄덕였다. '준비가 되면 다시 오라.'" } }],
  };
}

/** A companion asks to join for good while the company is full: pick who leaves, or let them go. */
function swapEvent(run: Run, id: string): EventDef {
  const d = CDEF[id];
  const out = run.members.filter(m => !m.hero && !m.temp && m.companion !== id);
  return {
    id: "@swap:" + id, kind: "system", title: `${d.name}의 합류`,
    text: `${josa(d.name, "이", "가")} 모험단에 정식으로 들어오고 싶어 한다. 하지만 모험단은 이미 ${config.partyMax}명이다. 누군가와 교체하거나, ${josa(d.name, "을", "를")} 떠나보내야 한다.`,
    choices: [
      ...out.map(m => ({ label: `${josa(nameOf(m), "을", "를")} 내보내고 ${josa(d.name, "을", "를")} 맞는다`, act: { kind: "swap" as const, companion: id, replace: m.id } })),
      { label: `${josa(d.name, "을", "를")} 떠나보낸다`, act: { kind: "swap" as const, companion: id } },
    ],
  };
}

function makeOffer(run: Run, race: Race) {
  const lv = config.fame.levels[fameLevel(run.fame)];
  const state = randomCharacter({ species: RACE_SPECIES[race] }, run.members.map(nameOf));
  const xp = lv.mercXp + Math.max(0, run.rep[race]) * config.fight.recruitXpPerRep;
  state.xp += xp; state.xpEarned += xp;
  autoSpend(run, state);
  autoEquip(state);
  run.offer = { state, race, price: lv.mercPrice, align: randomAlign(run) };
  run.queue.push("@recruit");
}

// ---------------------------------------------------------------- choices

/** "{who:careerId}" in an event's text names the member who would take up that career. */
const fill = (run: Run, t: string) => t.replace(/\{who:([\w-]+)\}/g, (_, id) => { const m = careerCandidate(run, id); return m ? nameOf(m) : "단원"; })
  .replace(/\{tamer\}/g, () => { const m = dragonTamer(run); return m ? nameOf(m) : "드레이크마스터"; })
  .replace(/\{mutant\}/g, () => { const m = mutant(run); return m ? nameOf(m) : "단원"; })
  .replace(/\{mutation\}/g, () => { const m = mutant(run); const v = m ? visibleMutations(m.state) : []; return v.length ? v[v.length - 1].name_ko : "변이"; })
  .replace(/\{hero\}/g, () => nameOf(hero(run)))
  .replace(/\{cleanseCost\}/g, () => cleanseCost(run).toLocaleString())
  .replace(/\{relicBearer\}/g, () => { const o = run.curseOffer; const m = o && run.members.find(x => x.id === o.bearer); return m ? nameOf(m) : "단원"; })
  .replace(/\{nextTitle\}/g, () => config.titles.names[Math.min(config.titles.maxStep, (run.title ?? 0) + 1)]);

export function view(run: Run, ev: EventDef): EventView {
  if (ev.id === "black-market" && run.market?.turn !== run.turn) stockMarket(run);
  return {
    id: ev.id, kind: ev.kind, title: ev.title, text: fill(run, ((base: string) => [base, ...(ev.addenda ?? []).filter(a => test(run, a.req)).map(a => a.text)].join(base.includes("\n") ? "\n\n" : " "))(ev.variants?.find(v => test(run, v.req))?.text ?? ev.text)), bg: ev.bg, figure: ev.figure,
    detail: ev.offer === "cursed" ? [cursedOffer(run).spec] : ev.offer === "cleanse" ? cursedItems(run).map(x => ({ title: `${x.item} — ${nameOf(x.member)}`, lines: [`${POWER_KO[x.power] ?? x.power}의 저주 · ${x.since}턴부터`, `정화 비용 ${x.cost.toLocaleString()} 골드`] })) : undefined,
    choices: eventChoices(run, ev).map((c, i) => {
      const v: ChoiceView = { i, label: fill(run, c.label), hints: [] };
      if (c.req && !test(run, c.req)) v.locked = lockReason(run, c.req);
      if (c.ok?.fx?.cleanse) { const need = cleansePrice(run, c.ok.fx.cleanse); if (run.gold < need) v.locked = `골드 ${need.toLocaleString()} 필요 · 보유 ${run.gold.toLocaleString()}`; }
      const a = alignVec(c.align);
      if (a) v.align = a;
      if (c.check) { v.check = checkLabel(c.check); v.chance = checkChance(run, c.check); }
      v.hints = hintsFor(c, ev.kind, run);
      return v;
    }),
  };
}

/**
 * Rough hints of what a choice may change, never the numbers (user rule): "엘프 평판 ▲",
 * "전투", "세상이 위태로워질 수 있다". Effects that only happen on a failed check or a lost
 * fight are marked "(실패 시)".
 */
function reputationApplies(fx: Fx, kind: string, value: number): boolean {
  const flags = Array.isArray(fx.flag) ? fx.flag : [fx.flag];
  return value < 0 || fx.publicDeed === true || (kind === "major" && flags.some(f => typeof f === "string" && f.startsWith("done-")));
}

/** Why a shown choice is locked, in words the player can act on (GPT follow-up 2026-12-10): "골드 10 필요 · 보유 7".
 *  Story conditions that would spoil what is to come stay "조건 부족". */
export function lockReason(run: Run, req: Req): string {
  const failing = (r: Req): string[] => {
    if (Array.isArray(r)) return r.flatMap(failing);
    if (typeof r === "object") return r.any.some(x => test(run, x)) ? [] : [lockReason(run, r.any[0])];
    if (test(run, r)) return [];
    const m = r.trim().match(/^([a-zA-Z]+)(?::([\w-]+))?\s*(>=|>)\s*(-?\d+)$/);
    const need = (n: string) => Number(n) + (m?.[3] === ">" ? 1 : 0);
    if (m && m[1] === "gold") return [`골드 ${need(m[4])} 필요 · 보유 ${run.gold}`];
    if (m && m[1] === "rep") return [`${RACE_NAME[m[2] as Race] ?? m[2]} 평판 ${need(m[4])} 필요 · 지금 ${run.rep[m[2] as Race] ?? 0}`];
    if (m && m[1] === "bond" && run.companions?.[m[2]]) return [`${(COMP as any).companions[m[2]]?.name ?? m[2]}의 호감도 ${need(m[4])} 필요 · 지금 ${Math.floor(run.companions[m[2]].bond)}`];
    if (m && m[1] === "fame") return [`명성 ${config.fame.levels[need(m[4])]?.name ?? need(m[4])} 필요`];
    if (r.trim() === "!mutant:none") return [`${mutant(run) ? nameOf(mutant(run)!) : "단원"}의 변이는 가릴 수 없다`];
    const w = r.trim().match(/^(with|joined):([\w-]+)$/);
    if (w && run.companions?.[w[2]]) return [`${(COMP as any).companions[w[2]]?.name ?? w[2]}이(가) ${w[1] === "joined" ? "정식 동료여야" : "함께 있어야"} 한다`];
    return ["조건 부족"];
  };
  const why = [...new Set(failing(req))];
  return why.filter(x => x !== "조건 부족").join(" · ") || "조건 부족";
}

/** Hints of what a choice may change, never the numbers (user rule). Effects only on a failed check are marked
 *  "(실패 시)", only on a won or lost fight "승리 시 …" / "패배 시 …" (GPT follow-up). A companion not met yet is not
 *  named, and "동료들이 반응한다" only shows when someone in the company would react. */
export function hintsFor(c: ChoiceDef, kind: string, run?: Run): string[] {
  if (c.act) return [];
  type Mode = "sure" | "win" | "lose" | "fail";
  const rank: Record<Mode, number> = { sure: 3, win: 2, lose: 1, fail: 0 };
  const seen = new Map<string, Mode>();
  const note = (h: string, mode: Mode) => { const was = seen.get(h); if (!was || rank[mode] > rank[was]) seen.set(h, mode); };
  const known = (id: string) => !run || !!run.companions?.[id];
  const cname = (id: string) => known(id) ? (COMP as any).companions[id]?.name ?? id : "";
  const followed = new Set<string>();       // chain events already looked into (no loops)
  const walk = (fx: Fx | undefined, mode: Mode) => {
    if (!fx) return;
    for (const [r, n] of Object.entries(fx.rep || {})) if (n && reputationApplies(fx, kind, n)) note(`${RACE_NAME[r as Race]} 평판 ${n > 0 ? "▲" : "▼"}`, mode);
    if (fx.gold) note(fx.gold > 0 ? "골드 획득" : "골드 지출", mode);
    if (fx.xp) note("경험", mode);
    if (fx.fame) note("명성", mode);
    if (fx.doom && fx.doom > 0 && DOOM_KINDS.includes(kind)) note("세상이 위태로워질 수 있다", mode);
    if (fx.gear || fx.magicItem || fx.rune) note("보상", mode);
    for (const b of fx.bond ? [fx.bond].flat() : []) if (b.n && cname(b.id)) note(`${cname(b.id)}의 마음 ${b.n > 0 ? "▲" : "▼"}`, mode);
    for (const x of [fx.companion ?? []].flat()) if (x.do === "join" || x.do === "accept") note(cname(x.id) ? `${cname(x.id)} 동행` : "새 동행", mode);
    if (fx.corruption || fx.exposure) note("오염될 수 있다", mode);
    if (fx.purify) note("오염이 줄어든다", mode);
    if (fx.taint) note("오염된다", mode);
    if (fx.anvilRunes) note(`파멸의 모루 룬 각인 ${fx.anvilRunes}회`, mode);
    if (fx.takeGear) note("장비 반환", mode);
    if (fx.bondAlign && run?.members.some(m => m.companion)) note("동료들이 성향에 따라 반응한다", mode);
    if (fx.cursedRelic) note("저주받은 유물 · 지니는 동안 오염", mode);
    if (fx.cleanse) note("저주 정화 · 골드 지출", mode);
    if (fx.careerChange) note("전직", mode);
    const fl = !fx.flag ? [] : typeof fx.flag === "string" ? [fx.flag] : Array.isArray(fx.flag) ? fx.flag : Object.keys(fx.flag);
    for (const [to, l] of Object.entries<any>((config as any).travel.locks ?? {})) if (l?.flag && fl.includes(l.flag) && !run?.flags[l.flag]) note(`${regionName(to)} 통행 열림`, mode);
    // a chain event with a single choice is where this choice really lands: hint its effects too
    const after = fx.next ? EV_BY.get(fx.next) : undefined;
    if (after && after.choices.length === 1 && !followed.has(after.id)) followed.add(after.id), walk(after.choices[0].ok?.fx, mode);
    if (fx.fight) { note("전투", mode); walk(fx.fight.win?.fx, mode === "sure" ? "win" : mode); walk(fx.fight.lose?.fx, mode === "sure" ? "lose" : mode); }
  };
  walk((run && c.okIf?.find(x => test(run, x.req)) || c.ok)?.fx, "sure");
  walk(c.fail?.fx, c.check ? "fail" : "sure");
  const a = alignVec(c.align);
  if (a && (!run || run.members.some(m => !m.hero && (a.law * m.align.law + a.good * m.align.good !== 0 || !!c.stance)))) note("동료들이 반응한다", "sure");
  return [...seen].map(([h, mode]) => mode === "sure" ? h : mode === "fail" ? `${h} (실패 시)` : mode === "win" ? `승리 시 ${h}` : `패배 시 ${h}`);
}

function alignVec(a: ChoiceDef["align"]): Align | null {
  if (!a) return null;
  if (typeof a === "object") return { law: a.law ?? 0, good: a.good ?? 0 };
  // "LG", "NE", "CN" … (L/N/C then G/N/E); also "L", "C", "G", "E" alone
  const s = a.toUpperCase();
  const law = s.includes("L") ? 1 : s.includes("C") ? -1 : 0;
  const good = s.includes("G") ? 1 : s.includes("E") ? -1 : 0;
  return { law, good };
}

// ---------------------------------------------------------------- the clock (flowing play)

/**
 * How the flowing clock treats a step (city-year / Cityborn style): "quiet" passes as one log line,
 * "minor" (common events) waits a few seconds and then lets it pass, "major" stops the clock.
 */
export function weightOf(step: Step): "quiet" | "minor" | "major" {
  if (step.kind !== "event") return "major";
  const v = step.view;
  if (v.id === "@quiet") return "quiet";
  if (v.kind !== "common") return "major";
  if (v.detail) return "major";   // a card with specs to read (cursed relic, temple price) waits for the player
  if (v.choices.length === 1 && !v.choices[0].hints.length && !v.choices[0].check) return "quiet";
  return "minor";
}

/** A minor event left alone: nothing happens, the season moves on. */
export function pass(run: Run): Outcome {
  if (run.pending?.kind !== "event") throw Error("흘려보낼 사건이 없습니다.");
  const ev = run.pending.ev;
  run.pending = null;
  log(run, `${ev.title} — 흘려보냈다`, ev.kind);
  return { text: "그냥 지나쳤다.", chips: [] };
}

/** Auto decision: the open choice closest to the hero's alignment (first one on a tie). */
/** The open choice nearest the hero's leaning (GPT follow-up 2026-12-10): the distance between the hero's law/good signs
 *  and the choice's tags. A choice tagged neutral counts as 0 on both axes; an untagged one (a plain practical act) sits
 *  half a step away from everyone, so a true-neutral hero takes the explicitly neutral act over it. Ties keep the order. */
export function autoPick(run: Run, v: EventView): number {
  const me = { law: Math.sign(run.align.law), good: Math.sign(run.align.good) };
  let best = -1, bestDist = Infinity;
  for (const c of v.choices) {
    if (c.locked) continue;
    const d = c.align ? Math.abs(Math.sign(c.align.law) - me.law) + Math.abs(Math.sign(c.align.good) - me.good) : 0.5 + (me.law || me.good ? 1 : 0);
    if (d < bestDist) { best = c.i; bestDist = d; }
  }
  return best;
}

export function choose(run: Run, i: number): Outcome {
  if (run.pending?.kind !== "event") throw Error("고를 사건이 없습니다.");
  const ev = run.pending.ev, c = eventChoices(run, ev)[i];
  if (!c) throw Error("없는 선택지입니다.");
  if (c.req && !test(run, c.req)) throw Error("조건이 맞지 않는 선택지입니다.");
  const said = `${fill(run, ev.title)} — ${fill(run, c.label)}`;   // names filled before the choice changes who fits
  run.pending = null;
  const chips: string[] = [];
  let text = "";

  if (c.act) return act(run, c, chips);

  const a = alignVec(c.align);
  if (a) chips.push(...shiftAlign(run, a, c.stance, ev.id));

  let res = c.ok, roll: Roll | undefined;
  if (c.check) {
    roll = rollCheck(run, c.check);
    res = roll.ok ? c.ok : c.fail;
    chips.push(`${roll.who} · ${roll.label} ${roll.roll}/${roll.target} ${roll.ok ? "성공" : "실패"} (성공 등급 ${roll.sl >= 0 ? "+" : ""}${roll.sl})`);
  }
  if (res === c.ok && c.okIf) res = c.okIf.find(x => test(run, x.req)) ?? res;
  text = res?.text ?? "";
  if (ev.kind === "main") countSlip(run, ev.region!, res?.fx);
  // resolving the event pays by what it was (config.rewards.event); an event that turns into a fight pays when it is won
  const reward = eventReward(ev, res, !roll || roll.ok), fxs = res?.fx;
  const fight = applyFx(run, reward && fxs && !fxs.fight ? { ...fxs, xp: (fxs.xp || 0) + reward } : fxs, ev.kind, chips);
  if (fight) fight.dialogueSource = { id: ev.id, index: i, stance: c.stance };
  else text = withReply(run, text, ev.id, i, !roll || roll.ok, c.stance);
  if (fight && reward) fight.eventXp = reward;
  log(run, `${said}${roll ? (roll.ok ? " (성공)" : " (실패)") : ""}`, ev.kind);
  if (fight) { if (ev.kind === "main") fight.mainEvent = ev.id; run.pending = { kind: "fight", fight }; }
  else if (ev.kind === "main" && !run.ended) completeMain(run, ev);
  return { text, chips, roll, fight: fight || undefined };
}

// Recurring witnesses remember decisions they personally observed.
function withReply(run: Run, text: string, id: string, index: number, success: boolean, stance?: string): string {
  const species = run.members.find(m => m.hero)?.state.species ?? "";
  let contact: string | undefined;
  if (["k01","k02","k03","k22","major-ep-3"].includes(id)) contact = "angrund-veteran";
  if (["u06","u09","u17","u23"].includes(id)) contact = "cothique-liaison";
  if (id === "u08" && stance) contact = species === "Human" ? "cothique-liaison" : "dwarf-merchant";
  if (id === "k23" && stance) contact = "hold-surveyor";
  const key = "witness-bond-" + contact;
  const bond = contact ? run.flags[key] ?? 30 : undefined;
  const quiet = !!EV_BY.get(id)?.noAfterLines;
  const speech = quiet ? "" : storyReply(id, index, species, bond, success, stance);
  if (contact && success && !run.flags["witness-deed-" + id]) {
    const backsContact = stance === "elf" || stance === "dwarf"
      ? stance === (contact === "cothique-liaison" ? "elf" : "dwarf") : index === 0;
    if (backsContact || index === 1 || stance) {
      run.flags[key] = clamp((bond ?? 30) + (backsContact ? 15 : -12), 0, 100);
      run.flags["witness-deed-" + id] = 1;
    }
  }
  const outcome = [text, speech];
  const asideKey = "camp-aside-" + id;
  const protagonist = run.members.find(m => m.hero);
  if (protagonist && success && index === 0 && !run.flags[asideKey] && !quiet) {
    for (const peer of run.members.filter(m => !m.hero)) {
      const trust = peer.companion ? run.companions?.[peer.companion]?.bond ?? peer.trust : peer.trust;
      const exchange = sceneAside(id, species, peer.state.species, trust);
      if (!exchange) continue;
      const [leadFirst, first, reply, last] = exchange;
      const [elder, target] = leadFirst ? [protagonist, peer] : [peer, protagonist];
      for (const [speaker, line] of [[elder, first], [target, reply], [elder, last]] as const)
        outcome.push(nameOf(speaker) + " — “" + line + "”");
      run.flags[asideKey] = 1;
      break;
    }
  }
  if (canTalkAfter(id, success) && !run.flags["party-talk-scene-" + id]) {
    const lead = run.members.find(m => m.hero);
    const peers = run.members.filter(m => !m.hero);
    // Prefer the least-heard party member who has a new exchange for this relationship.
    peers.sort((a, b) => (run.flags["party-talk-count-" + a.id] || 0) - (run.flags["party-talk-count-" + b.id] || 0));
    for (const peer of peers) {
      if (!lead) break;
      const trust = peer.companion ? run.companions?.[peer.companion]?.bond ?? peer.trust : peer.trust;
      const pair = partyExchange(species, peer.state.species, trust);
      const heard = "party-talk-heard-" + species + "-" + peer.state.species + "-" + (trust < 45 ? 0 : trust < 70 ? 1 : 2);
      if (!pair || run.flags[heard]) continue;
      outcome.push(nameOf(lead) + " — “" + pair[0] + "”", nameOf(peer) + " — “" + pair[1] + "”");
      run.flags[heard] = 1;
      run.flags["party-talk-scene-" + id] = 1;
      const count = "party-talk-count-" + peer.id;
      run.flags[count] = (run.flags[count] || 0) + 1;
      break;
    }
  }
  return outcome.filter(Boolean).join("\n\n");
}

function act(run: Run, c: ChoiceDef, chips: string[]): Outcome {
  const a = c.act!;
  if (a.kind === "move") {
    run.region = a.region;
    if (!run.visited.includes(a.region)) run.visited.push(a.region);
    chips.push(`이동 → ${regionName(a.region)}`, ...regionTemps(run));
    log(run, `${regionName(a.region)}(으)로 떠났다.`, "move");
    return { text: REGIONS[a.region].intro ?? "", chips };
  }
  if (a.kind === "hire" && run.offer) {
    const o = run.offer;
    if (a.replace) {
      const out = run.members.find(m => m.id === a.replace);
      if (out) { run.members = run.members.filter(m => m !== out); chips.push(`${nameOf(out)} 떠남`); log(run, `${josa(nameOf(out), "이", "가")} 모험단을 떠났다.`, "party"); }
    }
    run.gold -= o.price;
    const m = addMember(run, o.state, false, o.align, o.race);
    chips.push(`골드 -${o.price}`, `${nameOf(m)} 합류`);
    log(run, `${josa(nameOf(m), "이", "가")} 모험단에 합류했다.`, "party");
    run.offer = null;
    return { text: "", chips };
  }
  if (a.kind === "decline") { run.offer = null; return { text: "", chips }; }
  if (a.kind === "swap") {
    if (a.replace) {
      const out = run.members.find(m => m.id === a.replace);
      if (out) { dismiss(run, out.id); chips.push(`${nameOf(out)} 떠남`); }
      chips.push(...companionStep(run, a.companion, "accept"));
    } else chips.push(...companionStep(run, a.companion, "part"));
    return { text: "", chips };
  }
  return { text: "", chips };
}

/** The hero's alignment moves; members whose own alignment agrees trust more, others less. */
function shiftAlign(run: Run, a: Align, stance?: ChoiceDef["stance"], eventId = ""): string[] {
  const A = config.alignment, chips: string[] = [];
  const before = alignLabel(run.align);
  run.align.law = clamp(run.align.law + a.law, -A.axisMax, A.axisMax);
  run.align.good = clamp(run.align.good + a.good, -A.axisMax, A.axisMax);
  const after = alignLabel(run.align);
  if (after !== before) chips.push(`성향 ${before} → ${after}`);
  for (const m of [...run.members]) {
    if (m.hero) continue;
    const dot = a.law * m.align.law + a.good * m.align.good;
    const folk = m.state.species === "Dwarf" ? "dwarf" : ["High Elf", "Wood Elf"].includes(m.state.species) ? "elf" : undefined;
    const stake = folk && (stance === "elf" || stance === "dwarf") ? (folk === stance ? 6 : -6) : 0;   // GPT: siding with their folk in a dispute
    const delta = dot * (dot > 0 ? A.trustGain ?? A.trustStep : A.trustLoss ?? A.trustStep) + stake;   // conservative rise (2026-12-10)
    if (!delta) continue;
    if (stance && m.companion) chips.push(...bondChange(run, m.companion, delta, "public-choice-" + eventId, stance === "patron" ? "귀족의 전표를 봉함" : "엘프와 드워프의 권리 분쟁"));
    // a quest companion's bond follows the choice's alignment too (user 2026-12-12), once per event
    if (m.companion && dot) chips.push(...bondChange(run, m.companion, (dot > 0 ? dot * (A.bondGain ?? 1) : dot * (A.bondLoss ?? 1)) * (CDEF[m.companion]?.alignScale ?? 1) * (grudgePair(run, m.companion) ? (COMP as any).bond.grudgeAlignScale ?? 1 : 1), "align-" + eventId + "-" + run.turn, dot > 0 ? "성향이 맞는 선택" : "성향에 어긋난 선택", true));
    m.trust = clamp(m.trust + delta, 0, A.trustMax);
    if (!m.companion) chips.push(`${nameOf(m)} 신뢰 ${delta > 0 ? "▲" : "▼"}`);   // a quest companion shows their bond instead
    if (m.trust <= A.leaveAt && !m.companion) {   // a quest companion leaves only through their bond scenes (2026-12-13: Nio vanished, her stage still "joined")
      run.members = run.members.filter(x => x !== m);
      chips.push(`${josa(nameOf(m), "이", "가")} 실망해 떠났다`);
      log(run, `${josa(nameOf(m), "이", "가")} 당신의 선택에 실망해 모험단을 떠났다.`, "party");
    }
  }
  return chips;
}

// ---------------------------------------------------------------- tests (WFRP d100)

export function checkLabel(c: Check): string {
  const what = c.stat ? statName(c.stat) : skillName(c.skill!);
  return `${what} 판정 (${DIFF_NAME[c.diff || "average"] ?? c.diff})${c.alt ? " · 조건에 따라 달라짐" : ""}`;
}
const DIFF_NAME: Record<string, string> = {
  "very-easy": "매우 쉬움 +60", easy: "쉬움 +40", average: "보통 +20", challenging: "도전 +0",
  difficult: "어려움 -10", hard: "힘듦 -20", "very-hard": "매우 힘듦 -30",
};
const STAT_KO: Record<string, string> = { WS: "근접술", BS: "사격술", S: "근력", T: "강인함", I: "주도력", Ag: "민첩", Dex: "손재주", Int: "지능", WP: "의지력", Fel: "친화력" };
export const statName = (k: string) => STAT_KO[k] ?? k;
export const skillName = (k: string) => I18N.tr(k) || k;
export const talentName = (k: string) => I18N.tr(k) || k;
/** Korean career level name (v54 I18N), English when the workshop has no translation. */
/** Korean names for the supplement careers (the rules' translation table covers the core ones only). */
const SUPP_KO: Record<string, string> = {
  "dwarf-brewer": "양조장인", "dwarf-doom-priest": "둠 프리스트", "dwarf-forge-priest": "대장간 사제", "dwarf-hearth-priest": "화로 사제",
  "dwarf-hammerer": "해머러", "dwarf-ironbreaker": "아이언 브레이커", "dwarf-karak-ranger": "카라크 레인저", "dwarf-runescribe": "룬 필경사",
  "dwarf-runesmith": "룬스미스", "dwarf-thane": "테인", "elf-sea-guard": "시 가드", "elf-swordmaster": "소드마스터",
  "elf-shadow-warrior": "쉐도우 워리어", "elf-merchant-adventurer": "모험 상인", "elf-aestheticist": "탐미가", "elf-mage": "백색탑 마법사",
  "elf-smith-priest-of-vaul": "바울의 대장장이 사제", "elf-storm-weaver": "폭풍을 엮는 자", "elf-loremaster-of-hoeth": "호에스의 로어마스터",
  "dwarf-dwarf-engineer-sky-pilot": "드워프 기술자(비행사)", "dwarf-dwarf-engineer-outcast": "드워프 기술자(추방자)", "dwarf-dwarf-lawyer": "드워프 법률가",
  "dwarf-dwarf-artisan": "드워프 장인", "dwarf-dwarf-miner": "드워프 광부", "dwarf-dwarf-messenger": "드워프 전령", "dwarf-dwarf-slayer": "드워프 슬레이어",
  "dwarf-dwarf-soldier-axefighter": "드워프 병사(도끼병)", "dwarf-dwarf-soldier-quarreller": "드워프 병사(쿼렐러)", "dwarf-dwarf-soldier-thunderer": "드워프 병사(썬더러)",
  "wood-ghost-strider": "고스트 스트라이더", "halfling-fieldwarden": "들판 감시자", "halfling-badger-rider": "오소리 기수",
  "elf-silver-helm": "실버 헬름", "elf-dragon-prince": "드래곤 프린스",
};

/** Level names for supplement careers the user named (Dragon Prince, 2026-12-08). */
const SUPP_PATH: Record<string, string[]> = { "elf-dragon-prince": ["드래곤 프린스", "드레이크마스터", "용기수", "용의 주인"] };

/** Korean for the generic level names supplement careers share with core careers (rules.json leaves their "ko" empty). */
const LEVEL_KO: Record<string, string> = {
  "Student Engineer": "공학도", "Chartered Engineer": "공인 엔지니어", "Student Lawyer": "법학생", "Judge": "판사",
  "Apprentice Artisan": "견습 장인", "Master Artisan": "숙련 장인", "Guildmaster": "길드장", "Prospector": "탐광꾼",
  "Mine Foreman": "광산 감독관", "Runner": "달리기 전령", "Courier": "급사", "Courier-captain": "급사대장",
  "Troll Slayer": "트롤 슬레이어", "Recruit": "신병", "Sergeant": "하사관", "Officer": "장교",
  "Squire": "종자", "Knight": "기사", "First Knight": "선임 기사", "Knight of the Inner Circle": "이너 서클 기사",
  "Thane": "테인", "Shadow-walker": "쉐도우 워커",
};

export function careerLevelName(s: any): string {
  const ko = I18N.careerNames[s.career]?.path?.[s.level - 1];
  if (ko) return ko;
  if (SUPP_PATH[s.career]?.[s.level - 1]) return SUPP_PATH[s.career][s.level - 1];
  const c = R.careers.find((x: any) => x.id === s.career);
  const lv = c?.levels[s.level - 1];
  if (lv) return LEVEL_KO[lv.name] ?? lv.ko ?? (SUPP_KO[s.career] ? `${SUPP_KO[s.career]} ${s.level}단계` : lv.name);
  return SUPP_KO[s.career] ?? c?.name ?? s.career;
}

function skillValue(s: any, skill: string): number {
  const a = C.fromBuilder(R, s, ownedItems(s));
  if (a.skills?.[skill] != null) return a.skills[skill];
  const info = E.skillInfo(R, skill);
  if (!info) throw Error(`없는 기술: ${skill}`);
  // untrained advanced skills cannot be attempted in WFRP; use half the characteristic instead
  const base = a.stats[info.stat];
  return info.basic ? base : Math.floor(base / 2);
}

/** A companion's signature item (companions.json "signature", user 2026-12-13): given once; a rune may come on it. */
function giveSignature(s: any, d: any) {
  for (const id of d?.signature ?? []) {
    if ((s.extraGear || []).some((g: any) => g.specId === id)) continue;
    giveGear(s, id);
    { const row = (ownedItems(s) as any[]).filter((r: any) => r.item?.id === id).pop(), slot = row && slotsFor(row)[0];   // their own thing in hand (2026-12-14)
      if (row && slot) { s.equipLock = { ...(s.equipLock || {}), [slot]: row.key }; autoEquip(s); } }
    if (d.signatureRunes?.length) {
      const row = (ownedItems(s) as any[]).filter((r: any) => r.item?.id === id).pop();   // the one just given
      if (row) (s.runeItems ||= {})[row.key] = [...(s.runeItems[row.key] || []), ...d.signatureRunes];
      autoEquip(s);
    }
  }
}
/** Puts a catalogue item (by id) into a character's gear and lets them wear it. */
function giveGear(s: any, id: string): string {
  const it = [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS].find((x: any) => x.id === id);
  s.extraGear.push(it ? { item: it.english || it.name, specId: it.id, automatic: false } : { item: id, automatic: false });
  autoEquip(s);
  return `장비 획득 · ${it?.name ?? id}`;
}

// ---------------------------------------------------------------- Dragon Prince: taming a dragon

/** A Dragon Prince who may try to tame a dragon: a Drakemaster (level 2) without one yet. */
export function dragonTamer(run: Run): Member | null {
  return run.members.find(m => m.state.career === "elf-dragon-prince" && m.state.level === 2 && !m.state.dragonTamed) ?? null;
}

/** Won the taming fight: the dragon answers the Dragon Song and becomes the rider's mount. */
function tameDragon(run: Run, elite = false): string[] {
  const m = dragonTamer(run);
  if (!m) return [];
  const s = m.state, D_ = (config as any).careers.dragon;
  s.dragonTamed = true;
  // only a Dragon Prince with the Dragon Song may ride a dragon (engine rule): the dragon answered it
  const song = !E.has(s, "Dragon Song");
  if (song) s.boughtTalents = { ...(s.boughtTalents || {}), "Dragon Song": 1 };
  // an Elite dragon keeps its Elite profile (WS, BS, WP +20) as a mount (engine MOUNTS.profile reads mount.elite)
  s.mount = { id: "dragon", name: (elite ? D_?.eliteName : D_?.name) ?? "용", mounted: true, wounds: D_?.wounds ?? 104, breathType: D_?.breath ?? "Fire", ...(elite ? { elite: true } : {}) };
  log(run, `${josa(nameOf(m), "이", "가")} 용을 길들였다.`, "party");
  return [`${nameOf(m)} · 용을 길들였다 (탈것: ${s.mount.name}) — 이제 용기수로 승급할 수 있다`, ...(song ? [`${nameOf(m)} · 재능 「용의 노래」를 깨쳤다`] : [])];
}

/**
 * Cavalry careers ride the mount their career trappings give at this level (config careers.mounts):
 * a riding horse, then a destrier, barding from level 3. A mount set apart (a tamed dragon, a
 * companion's own horse) is kept; an existing mount keeps its wounds unless it is replaced.
 */
export function ensureMount(s: any) {
  const M = (config as any).careers.mounts;
  const rows = (M[s.career] ?? []).filter((x: any) => x.from <= s.level);
  if (!rows.length) return;
  if (s.mount && (s.mount.id === "dragon" || s.mount.custom)) return;
  const want = rows[rows.length - 1], p = MOUNTS.list.find((x: any) => x.id === want.id);
  if (!p) return;
  const rank = (id?: string) => ["moot-badger", "riding-horse", "warhorse"].indexOf(id ?? "");
  if (s.mount && rank(s.mount.id) > rank(want.id)) return;   // never a step down
  if (!s.mount || s.mount.id !== want.id) s.mount = { id: want.id, name: want.name, mounted: true, wounds: p.maxWounds };
  const b = M.barding[s.career];
  if (b && s.level >= b.from && b[s.species]) s.mount.barding = b[s.species];
}

/** Why a member may not step up a career level now ("" when nothing stands in the way). */
export function promoteBlock(s: any): string {
  if (s.career === "elf-dragon-prince" && s.level === 2 && !s.dragonTamed) return "용 길들이기 전투에서 이겨야 용기수가 될 수 있습니다.";
  return "";
}

// ---------------------------------------------------------------- career change (elite careers)

/** Slayers keep their oath; quest companions keep who they are. */
const FIXED_CAREERS = ["94", "dwarf-dwarf-slayer"];

/** Who could take up `careerId`: the hero first, then a made member of a species the career allows. */
export function careerCandidate(run: Run, careerId: string): Member | null {
  const c = R.careers.find((x: any) => x.id === careerId);
  if (!c) return null;
  const ok = (m: Member) => !m.companion && c.species.includes(m.state.species) && m.state.career !== careerId && !FIXED_CAREERS.includes(m.state.career);
  return run.members.filter(ok).sort((a, b) => Number(b.hero) - Number(a.hero))[0] ?? null;
}

/**
 * Career change by story (training, a recovered sword form): the member enters the new career at
 * its first level. Characteristic, skill and talent advances already bought stay; the career's
 * advance tracker starts again. No XP cost: the event is the training (user design 2026-12-08).
 */
function changeCareer(run: Run, careerId: string): string[] {
  const m = careerCandidate(run, careerId);
  return m ? applyCareer(run, m, careerId, 0) : [];
}

function applyCareer(run: Run, m: Member, careerId: string, cost: number): string[] {
  const s = m.state, from = careerLevelName(s);
  s.history = [...(s.history || []), { kind: "career", key: careerId, from: s.career, fromLevel: s.level, cost, at: new Date().toISOString() }];
  s.career = careerId; s.level = 1; s.tracker = 0;
  ensureMount(s);
  const gear: string[] = (config as any).careers.gear?.[careerId] ?? [];
  const got = gear.map(id => giveGear(s, id));
  // a craft taught with the career (the runesmith's master gives the apprentice the craft and a first rune or two)
  const craft = (config as any).careers.craft?.[careerId];
  if (craft) {
    s.skillAdv = s.skillAdv || {};
    for (const [k, n] of Object.entries(craft.skills || {})) if (!(E.skillRanks(s)[k] > 0)) s.skillAdv[k] = (s.skillAdv[k] || 0) + (n as number);
    s.runeRecipes = [...new Set([...(s.runeRecipes || []), ...(craft.runes || [])])];
    if (craft.runes?.length) got.push(`배운 룬 · ${craft.runes.map((no: number) => runeName(no)).join(", ")}`);
  }
  const to = careerLevelName(s);
  log(run, `${nameOf(m)}: ${from} → ${to} 전직`, "party");
  return [`${nameOf(m)} 전직: ${from} → ${to}`, ...got];
}

export const ELITE: string[] = (config as any).careers.elite;
export const careerTitle = (id: string) => I18N.careerNames[id]?.name ?? SUPP_KO[id] ?? R.careers.find((c: any) => c.id === id)?.name ?? id;

/** XP for a career change (the workshop's rule): same class 100, another class 200; Noble with Noble Blood 100. */
export function careerChangeCost(s: any, toId: string): number {
  const X = (config as any).careers.changeXp;
  const from = R.careers.find((c: any) => c.id === s.career), to = R.careers.find((c: any) => c.id === toId);
  return to && (to.class === from?.class || (to.name === "Noble" && E.has(s, "Noble Blood"))) ? X.sameClass : X.otherClass;
}

/** Ordinary careers a member may switch to by endeavour (elite ones come only through story events). */
export function careerOptions(m: Member): { id: string; name: string }[] {
  if (m.companion) return [];
  return R.careers.filter((c: any) => c.species.includes(m.state.species) && c.id !== m.state.career && !ELITE.includes(c.id))
    .map((c: any) => ({ id: c.id, name: careerTitle(c.id) })).sort((a: any, b: any) => a.name.localeCompare(b.name, "ko"));
}

/** Each member resists Chaos on their own; a failure is 1 Corruption point (kept on the character as state.corruption). */
function corruptionTest(run: Run, c: Check): string[] {
  const mod = config.checks[c.diff || "average"] ?? 0, chips: string[] = [];
  for (const m of run.members) {
    const target = (c.stat ? totalStat(m.state, c.stat) : skillValue(m.state, c.skill!)) + mod, roll = d100(run);
    const ok = roll <= 5 || (roll <= target && roll < 96);
    chips.push(`${nameOf(m)} ${roll}/${target} ${ok ? "버텼다" : "오염 +1"}`);
    if (!ok) { m.state.corruption = (m.state.corruption || 0) + 1; log(run, `${josa(nameOf(m), "이", "가")} 오염되었다 (오염 ${m.state.corruption}).`, "party"); chips.push(...corruptionLimit(run, m, "any")); }
  }
  return chips;
}

// ---------------------------------------------------------------- corruption and mutation
// GPT "OWC_Mutation_Rules" (2026-12-11), WFRP 4e: exposure → Corruption points → over the limit, an Endurance test →
// a mutation. docs/story/gpt_mutation/result/procedure.md, config.mutation, data/mutations.json.
export interface MutationDef { id: string; table: string; ranges: Record<string, number[]>; name_ko: string; name_en: string; text_ko: string; visible: boolean; effects: any[]; battle: string; conceal?: "clothes" | "hard" | "none" }
const MUTATIONS: MutationDef[] = MUT as any;
export const mutationDef = (id: string) => MUTATIONS.find(x => x.id === id);
/** Mutations others can see (a beast head counts as its parent row). */
export const visibleMutations = (s: any): MutationDef[] => (s.mutations || []).map((x: any) => mutationDef(x.id)).filter((d: MutationDef | undefined): d is MutationDef => !!d?.visible);
/**
 * The member a watcher would notice: the most visible mutations, the newest first on a tie.
 * Support members stay back with the baggage and are not looked at.
 */
export function mutant(run: Run): Member | null {
  let best: Member | null = null, bestN = 0, bestT = -1;
  for (const m of run.members.filter(x => !x.support)) {
    const n = visibleMutations(m.state).length; if (!n) continue;
    const t = Math.max(...(m.state.mutations || []).map((x: any) => x.turn ?? 0));
    if (n > bestN || (n === bestN && t > bestT)) { best = m; bestN = n; bestT = t; }
  }
  return best;
}
/** "clothes" (a cloak hides it, the default), "hard" (only with care) or "none" (cannot be hidden): the hardest of the member's. */
function concealOf(m: Member | null): "clothes" | "hard" | "none" {
  const all = m ? visibleMutations(m.state).map(d => d.conceal || "clothes") : [];
  return all.includes("none") ? "none" : all.includes("hard") ? "hard" : "clothes";
}
const pureSoul = (s: any) => (s.boughtTalents?.["Pure Soul"] || 0) + ((E.selectedTalents(s) as string[]).includes("Pure Soul") ? 1 : 0);
const bonusOf = (s: any, k: string) => Math.floor(totalStat(s, k) / 10);
/** The Corruption a character can carry before it may change them: Toughness Bonus + Willpower Bonus + Pure Soul. */
export const corruptionCap = (s: any) => bonusOf(s, "T") + bonusOf(s, "WP") + pureSoul(s);
const testTarget = (s: any, c: Check) => (c.stat ? totalStat(s, c.stat) : skillValue(s, c.skill!)) + (config.checks[c.diff || "average"] ?? 0);

/** One exposure: every member there resists on their own; the result band gives the points (config.mutation.points). */
function exposureTest(run: Run, ex: { level: string; test: Check; power?: string }, who?: Member[]): string[] {
  const K = (config as any).mutation, table: number[] = K.points[ex.level] ?? [1, 0, 0, 0], chips: string[] = [];
  for (const m of who ?? run.members.filter(x => !x.support)) {
    const target = testTarget(m.state, ex.test), roll = d100(run), ok = roll <= 5 || (roll <= target && roll < 96);
    const sl = Math.floor(target / 10) - Math.floor(roll / 10), band = !ok ? 0 : sl <= 1 ? 1 : sl <= 3 ? 2 : 3, pts = table[band] ?? 0;
    chips.push(`${nameOf(m)} 오염 저항 ${roll}/${target} ${ok ? `성공(${sl >= 0 ? "+" : ""}${sl})` : "실패"}${pts ? ` · 오염 +${pts}` : ""}`);
    if (pts > 0) {
      m.state.corruption = (m.state.corruption || 0) + pts;
      log(run, `${josa(nameOf(m), "이", "가")} 오염되었다 (+${pts}, 오염 ${m.state.corruption} / 한계 ${corruptionCap(m.state)}).`, "party");
      chips.push(...corruptionLimit(run, m, ex.power || K.unknownPower));
      if (run.ended) break;
    }
  }
  return chips;
}

/** After a positive gain: over the limit, an Endurance test; a failure takes off WPB points and brings one mutation. */
function corruptionLimit(run: Run, m: Member, power: string): string[] {
  const s = m.state, cap = corruptionCap(s);
  if ((s.corruption || 0) <= cap) return [];
  const R0 = (config as any).mutation.resist, target = testTarget(s, R0), roll = d100(run), ok = roll <= 5 || (roll <= target && roll < 96);
  if (ok) return [`${nameOf(m)} · 오염이 한계(${cap})를 넘었지만 버텼다 (인내 ${roll}/${target})`];
  s.corruption = Math.max(0, (s.corruption || 0) - bonusOf(s, "WP"));
  const got = gainMutation(run, m, power);
  log(run, `${nameOf(m)}에게 변이가 나타났다: ${got}.`, "party");
  const chips = [`${nameOf(m)} · 변이: ${got} (인내 ${roll}/${target} 실패, 오염 ${s.corruption})`];
  return [...chips, ...damnation(run, m)];
}

/** Rolls one mutation on the expanded tables (the power's column, else "any"): physical by species, then mental. */
export function gainMutation(run: Run, m: Member, power: string): string {
  const K = (config as any).mutation, s = m.state, col = ["khorne", "nurgle", "slaanesh", "tzeentch"].includes(power) ? power : "any";
  const physical = d100(run) <= (K.physicalPercent[s.species] ?? 50), table = physical ? "eis-physical" : "eis-mental";
  const pick = (t: string, column: string, roll: number) => MUTATIONS.find(x => x.table === t && (x.ranges[column] ?? x.ranges.any) && roll >= (x.ranges[column] ?? x.ranges.any)[0] && roll <= (x.ranges[column] ?? x.ranges.any)[1]);
  const have = new Set((s.mutations || []).map((x: any) => x.id));
  let def: MutationDef | undefined;
  for (let i = 0; i < 20 && (!def || have.has(def.id)); i++) def = pick(table, col, d100(run));   // a mutation already had: roll again
  if (!def) return "없음";
  const rec: any = { id: def.id, power: col, turn: run.turn };
  for (const e of def.effects) {
    if (e.roll === "beast-head") { const b = pick("beast-head", col, d100(run)); if (b) rec.extra = b.id; }
    if (e.roll === "fixations") { const f = pick("fixations", "2d10", 2 + Math.floor(next(run) * 10) + Math.floor(next(run) * 10)); if (f) rec.extra = f.id; }
    if (e.talent && !(s.boughtTalents?.[e.talent])) s.boughtTalents = { ...(s.boughtTalents || {}), [e.talent]: 1 };
  }
  for (const e of mutationDef(rec.extra || "")?.effects ?? []) if (e.talent && !(s.boughtTalents?.[e.talent])) s.boughtTalents = { ...(s.boughtTalents || {}), [e.talent]: 1 };
  s.mutations = [...(s.mutations || []), rec];
  recomputeMutations(s);
  if (def.visible) {   // the companions travelling with us see it: their reaction events (mr-<id>) wait on these flags
    run.flags["mutation-serial"] = (run.flags["mutation-serial"] || 0) + 1;
    for (const c of run.members) if (c.companion && c !== m) run.flags[`mutreact-${c.companion}`] = 1;
    if (m.companion) run.flags[`mutself-${m.companion}`] = 1;
  }
  return def.name_ko + (rec.extra ? ` (${mutationDef(rec.extra)?.name_ko})` : "");
}

/** The characteristic and movement changes of a character's mutations, kept on the state for the rules engine to add. */
export function recomputeMutations(s: any) {
  const mods: Record<string, number> = {}; let move = 0;
  for (const r of s.mutations || []) for (const id of [r.id, r.extra].filter(Boolean)) for (const e of mutationDef(id)?.effects ?? []) {
    if (e.stat && typeof e.delta === "number") mods[e.stat] = (mods[e.stat] || 0) + e.delta;
    if (typeof e.move === "number") move += e.move;
  }
  s.mutationMods = mods; s.mutationMove = move;
}
/** Creature traits a character's mutations give in battle (the engine ignores names it does not know). */
export function mutationTraits(s: any): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of s.mutations || []) for (const id of [r.id, r.extra].filter(Boolean)) for (const e of mutationDef(id)?.effects ?? []) if (e.trait) out[e.trait] = Math.max(out[e.trait] || 0, e.rating || 1);
  return out;
}
export const mutationCounts = (s: any) => { const list = (s.mutations || []).map((r: any) => mutationDef(r.id)?.table || ""); return { physical: list.filter((t: string) => t.endsWith("physical")).length, mental: list.filter((t: string) => t.endsWith("mental")).length }; };

/** More physical mutations than Toughness Bonus, or mental than Willpower Bonus: Chaos takes them. The hero's story ends;
 *  anyone else leaves the company (GPT: no automatic Chaos Spawn). */
function damnation(run: Run, m: Member): string[] {
  const c = mutationCounts(m.state);
  if (c.physical <= bonusOf(m.state, "T") && c.mental <= bonusOf(m.state, "WP")) return [];
  run.members = run.members.filter(x => x !== m);
  run.fallen.push({ name: nameOf(m), turn: run.turn, cause: "혼돈에 넘어감", ...(m.hero ? { hero: true } : {}) });
  if (m.companion) { companionState(run, m.companion).stage = "parted"; run.flags[`damned-${m.companion}`] = run.turn; }
  log(run, `${josa(nameOf(m), "은", "는")} 더는 자신이 아니었다. 혼돈이 그 사람을 데려갔다.`, "death");
  if (m.hero) { run.heroState = m.state; finish(run, endingById("damned")); }
  return [`${nameOf(m)} · 혼돈에 넘어갔다`];
}

/** The chance (%) the check succeeds, as rollCheck rolls it: the best member's target, 01–05 always and 96–00 never. */
export function checkChance(run: Run, c: Check): number {
  if (c.alt && test(run, c.alt.req)) c = { ...c, diff: c.alt.diff, alt: undefined };
  const mod = config.checks[c.diff || "average"] ?? 0;
  const cands = c.who === "hero" ? [hero(run)] : c.who === "mutant" ? [mutant(run) ?? hero(run)] : run.members;
  const best = Math.max(...cands.map(m => c.stat ? totalStat(m.state, c.stat) : skillValue(m.state, c.skill!)));
  return Math.max(5, Math.min(95, best + mod));
}

function rollCheck(run: Run, c: Check): Roll {
  if (c.alt && test(run, c.alt.req)) c = { ...c, diff: c.alt.diff, alt: undefined };   // eased (or hardened) by an earlier record
  const mod = config.checks[c.diff || "average"];
  if (mod == null) throw Error(`없는 난이도: ${c.diff}`);
  const cands = c.who === "hero" ? [hero(run)] : c.who === "mutant" ? [mutant(run) ?? hero(run)] : run.members;
  let best = cands[0], bestV = -1;
  for (const m of cands) {
    const v = c.stat ? totalStat(m.state, c.stat) : skillValue(m.state, c.skill!);
    if (v > bestV) { best = m; bestV = v; }
  }
  const target = bestV + mod, roll = d100(run);
  const ok = roll <= 5 || (roll <= target && roll < 96);
  return { who: nameOf(best), label: checkLabel(c), target, roll, ok, sl: Math.floor(target / 10) - Math.floor(roll / 10) };
}

// ---------------------------------------------------------------- effects

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const sign = (n: number) => (n > 0 ? "+" : "") + n;

/** Kinds of event allowed to raise Doom: the world-scale failures (user rule, 2026-12-08). */
const DOOM_KINDS = ["main", "major", "doom"];

/**
 * A main-story choice that cost the region's race reputation (Ulthuan elf, Empire human, Karaz dwarf):
 * formal companions only join a company that never slipped (user rule).
 */
function countSlip(run: Run, region: string, fx: Fx | undefined) {
  const race = (REGIONS[region]?.race ?? "elf") as Race;
  if ((fx?.rep?.[race] ?? 0) < 0) run.flags[`slip-${region}`] = (run.flags[`slip-${region}`] || 0) + 1;
}

/**
 * May this quest companion be asked to join for good? Bond and slips (elf-reputation-losing main
 * choices) against companions.json "recruit": strict by default, a little easier with an elf in the
 * company, much easier when the hero is a High Elf.
 */
const REGION_FOLK: Record<string, string> = { ulthuan: "High Elf", karaz: "Dwarf", empire: "Human" };
export function canRecruit(run: Run, id: string): boolean { return recruitInfo(run, id).ok; }
/** What a quest companion needs to join for good, and where the company stands (shown on the party card). */
export function recruitInfo(run: Run, id: string): { ok: boolean; bond: number; needBond: number; slips: number; maxSlips: number; eased: string } {
  const R = (COMP as any).recruit, d = (COMP as any).companions[id];
  const hero = run.members.find(m => m.hero);
  // the eased bars follow the companion's home people: High Elves in Ulthuan, Dwarfs in Karaz, Humans in the Empire
  const folk = REGION_FOLK[d?.region ?? "ulthuan"] ?? "High Elf";
  const key = hero?.state.species === folk ? "elfHero"
    : run.members.some(m => !m.hero && !m.temp && m.companion !== id && m.state.species === folk) ? "elfParty" : "normal";
  const tier = d?.recruit?.[key] ?? R[key];   // a companion may set its own bar (Kaela, a Dragon Prince)
  const slips = Number(run.flags[`slip-${d?.region ?? "ulthuan"}`] || 0), bond = run.companions?.[id]?.bond ?? 0;
  return { ok: bond >= tier.bond && slips <= tier.slips, bond: Math.floor(bond), needBond: tier.bond, slips, maxSlips: tier.slips, eased: key === "normal" ? "" : key === "elfHero" ? "같은 종족 주인공" : "같은 종족 단원" };
}
/** A member's affinity toward the hero, 0-100: a quest companion's bond, an ordinary member's trust (alignment). */
export function affinityOf(run: Run, m: Member): { n: number; word: string; kind: "bond" | "trust" } | null {
  if (m.hero) return null;
  if (m.companion) { const n = Math.floor(run.companions?.[m.companion]?.bond ?? 0); return { n, word: bondWord(n), kind: "bond" }; }
  const n = Math.floor(m.trust ?? 0); return { n, word: n < 10 ? "떠나기 직전" : bondWord(n), kind: "trust" };   // same words as a companion's bond (경계 · 협력 · 신뢰 · 깊은 신뢰)
}

function applyFx(run: Run, fx: Fx | undefined, kind: string, chips: string[]): FightRequest | null {
  if (!fx) return null;
  if (fx.xp) {   // a hero on their own grows faster (config.solo.xpMult, user 2026-12-09)
    const got = fx.xp > 0 ? Math.round(fx.xp * (config as any).xpGain.scale) : fx.xp;   // growth slowed to 2/3 (user 2026-12-10)
    const solo = got > 0 && formalCount(run) === 1, xp = solo ? got * config.solo.xpMult : got;
    for (const m of run.members) { m.state.xp += xp; m.state.xpEarned += xp; }
    chips.push(`경험치 ${sign(xp)} (${solo ? `혼자라 ${config.solo.xpMult}배` : "전원"})`);
  }
  if (fx.gold) { run.gold = Math.max(0, run.gold + fx.gold); chips.push(`골드 ${sign(fx.gold)}`); }
  if (fx.rep) for (const [r, n] of Object.entries(fx.rep)) {
    if (!n || !reputationApplies(fx, kind, n)) continue;
    const before = run.rep[r as Race];
    run.rep[r as Race] = clamp(before + n, config.rep.min, config.rep.max);
    chips.push(`${RACE_NAME[r as Race]} 평판 ${sign(n)}`);
    if (before >= config.rep.grudgeBelow && run.rep[r as Race] < config.rep.grudgeBelow) chips.push(`${RACE_NAME[r as Race]}의 원한을 샀다`);
  }
  if (fx.doom) {
    if (fx.doom < 0 && kind !== "major" && !fx.doomOverride) {
      run.warnings.push(`파멸 감소는 대형 퀘스트에서만 가능 (${kind} 사건에서 ${fx.doom} 무시)`);
    } else if (fx.doom > 0 && !DOOM_KINDS.includes(kind) && !fx.doomOverride) {
      run.warnings.push(`파멸 상승은 메인·대형 퀘스트·파멸 사건(카오스 저지 실패, 사회 붕괴)에서만 (${kind} 사건에서 +${fx.doom} 무시)`);
    } else {
      const t0 = doomTier(run.doom);
      if (fx.doom < 0 && run.doom + fx.doom < 0) run.doomWard = (run.doomWard || 0) - (run.doom + fx.doom);   // not lost: it holds back the late crisis
      run.doom = clamp(run.doom + fx.doom, 0, config.doom.max);
      chips.push(`파멸 ${sign(fx.doom)}`);
      if (doomTier(run.doom) !== t0) chips.push(`세상이 ${doomName(run.doom)}에 접어들었다`);
    }
  }
  if (fx.fame) {
    const l0 = fameLevel(run.fame);
    run.fame = Math.max(0, run.fame + fx.fame);
    chips.push(`명성 ${sign(fx.fame)}`);
    if (fameLevel(run.fame) > l0) {
      chips.push(`모험단이 '${fameName(run.fame)}' 단계가 되었다`);
      log(run, `모험단의 명성이 '${fameName(run.fame)}'에 올랐다.`, "fame");
      chips.push(...gainFate(run, config.fate.onFame, "명성"));
    }
  }
  if (fx.flag) {
    const f = typeof fx.flag === "string" ? { [fx.flag]: 1 } : Array.isArray(fx.flag) ? Object.fromEntries(fx.flag.map(k => [k, 1])) : fx.flag;
    for (const [k, n] of Object.entries(f)) {
      for (const [to, l] of Object.entries<any>((config as any).travel.locks ?? {})) if (l?.flag === k && !run.flags[k] && to !== run.region) { chips.push(l.opened); log(run, l.opened, "move"); }
      run.flags[k] = (run.flags[k] || 0) + n;
    }
  }
  if (fx.unflag) for (const k of [fx.unflag].flat()) delete run.flags[k];
  for (const x of fx.flagIf ?? []) if (test(run, x.req)) run.flags[x.flag] = (run.flags[x.flag] || 0) + 1;
  if (fx.gear) for (const g of [fx.gear].flat()) chips.push(giveGear(hero(run).state, g));
  if (fx.dragonTame) chips.push(...tameDragon(run, fx.dragonTame === "elite"));
  if (fx.rune) {
    const R_ = (CATALOG.RUNES as any[]).find(x => x.No === fx.rune!.no), master = R_?.["종류"] === "마스터";
    const need = config.rune.externalRep[master ? "master" : "normal"];
    chips.push(run.rep.dwarf >= need ? engraveRune(hero(run), fx.rune) : `드워프 평판 ${need} 이상이어야 룬을 새겨 준다 (지금 ${run.rep.dwarf})`);
  }
  if (fx.magicItem) chips.push(giveMagicItem(run, hero(run), fx.magicItem));
  if (fx.relic) chips.push(giveRelic(run, fx.relic));
  if (fx.anvilRunes) { run.anvilRunes = (run.anvilRunes || 0) + fx.anvilRunes; chips.push(`파멸의 모루 · 룬 각인 ${run.anvilRunes}회 (바로 완성, 한 장비 최대 3개)`); }
  if (fx.anvilSupport) { run.anvilSupport = (run.anvilSupport || 0) + fx.anvilSupport; chips.push(`파멸의 모루 지원 ${run.anvilSupport}회 (다음 본편·대형 전투)`); }
  if (fx.title || fx.titleUp) {
    const T = config.titles, h = hero(run);
    run.title = fx.title ? Math.max(run.title ?? 0, fx.title) : Math.min(T.maxStep, (run.title ?? 0) + 1); h.title = T.names[run.title];
    chips.push(`작위 · ${T.names[run.title]}${T.discount[run.title] ? ` (제국 상점 ${Math.round(T.discount[run.title] * 100)}% 할인)` : ""}`);
    log(run, `${nameOf(h)}: ${T.names[run.title]} 작위를 받았다.`, "fame");
    if (run.title === 1 && !run.flags["base-granted"]) { run.flags["base-granted"] = 1; chips.push("본거지를 얻었다 · 제국 도시 안의 빈 터"); log(run, "작위와 함께 제국 도시 안에 본거지로 쓸 땅을 받았다.", "fame"); }
  }
  if (fx.learnRune) chips.push(learnLostRune(run, fx.learnRune === "engineering" ? "engineering" : "lore"));
  if (fx.bless) { const s = hero(run).state; s.blessed = [...(s.blessed || []).filter((b: any) => b.key !== fx.bless!.key), fx.bless]; chips.push(`지그마의 축복 · ${fx.bless.name} (마법 무기)`); }
  // a story step's "leave" is ignored (user 2026-12-13): a temporary companion stays until the company changes region
  for (const x of [fx.companion ?? []].flat()) if (x.do !== "leave") chips.push(...(x.do === "realign" ? realign(run, x.id, x.align) : companionStep(run, x.id, x.do, !!x.force)));
  for (const b of [fx.bond ?? []].flat()) chips.push(...bondChange(run, b.id, b.n, b.key.replace("#mut", String(run.flags["mutation-serial"] || 0)), b.why, !!b.raw));   // "#mut": once per mutation seen
  if (fx.bond) joinOffers(run);
  if (fx.barding) {
    const s = hero(run).state;
    if (s.mount) { s.mount.barding = fx.barding; chips.push(`${nameOf(hero(run))}의 탈것에 ${MOUNTS.profile(s)?.barding ?? "마갑"}`); }
    else chips.push("탈것이 없어 마갑을 쓸 수 없다");
  }
  if (fx.fate) for (const m of run.members) { setFate(m.state, fateOf(m.state) + fx.fate); chips.push(`${nameOf(m)} 운명점 ${sign(fx.fate)}`); }
  if (fx.next) run.queue.push(fx.next);
  for (const n of fx.nextAll ?? []) if (test(run, n.req) && !offerSettled(run, n.id)) run.queue.push(n.id);
  if (fx.nextBy) { const n = fx.nextBy.find(x => test(run, x.req)); if (n) run.queue.push(n.id); /* no match: nothing follows */ }
  if (fx.corruption) chips.push(...corruptionTest(run, fx.corruption));
  if (fx.exposure) { chips.push(...exposureTest(run, fx.exposure)); if (run.ended) return null; }
  if (fx.bondAlign) {
    const B = fx.bondAlign;
    for (const m of run.members.filter(x => x.companion)) {
      const a = companionAlign(run, m.companion!);
      const n = (B.A ?? 0) + (a.good > 0 ? B.G ?? 0 : a.good < 0 ? B.E ?? 0 : 0) + (a.law > 0 ? B.L ?? 0 : a.law < 0 ? B.C ?? 0 : 0);
      if (n) chips.push(...bondChange(run, m.companion!, n, `${B.key}-${m.companion}`, B.A ? (n > 0 ? "함께 나눈 일" : "일행을 서운하게 함") : n > 0 ? "성향에 맞는 선택" : "성향에 어긋난 선택"));
    }
  }
  if (fx.taint) {
    for (const m of run.members.filter(x => !x.support)) {
      m.state.corruption = (m.state.corruption || 0) + fx.taint.n;
      chips.push(`${nameOf(m)} 오염 +${fx.taint.n}`);
      chips.push(...corruptionLimit(run, m, fx.taint.power || (config as any).mutation.unknownPower));
      if (run.ended) return null;
    }
  }
  if (fx.takeGear) {
    for (const m of run.members) {
      const row = (ownedItems(m.state) as any[]).find(r => r.item?.id === fx.takeGear);
      if (!row) continue;
      m.state.sold = [...(m.state.sold || []), row.key]; autoEquip(m.state);
      chips.push(`${nameOf(m)} · ${row.item?.name ?? "장비"} 반환`); break;
    }
  }
  if (fx.cursedRelic) { chips.push(...takeCursedRelic(run)); if (run.ended) return null; }
  if (fx.cleanse) chips.push(...cleanseCurses(run, fx.cleanse));
  if (fx.purify) {
    const who = fx.purify.who === "mutant" ? [mutant(run) ?? hero(run)] : run.members.filter(x => !x.support);
    for (const m of who) {
      const before = m.state.corruption || 0, after = Math.max(0, before - fx.purify.n);
      if (after < before) { m.state.corruption = after; chips.push(`${nameOf(m)} 오염 ${after - before} (${after})`); log(run, `${nameOf(m)}의 오염이 줄었다 (${before} → ${after}).`, "event"); }
    }
  }
  if (fx.careerChange) chips.push(...changeCareer(run, fx.careerChange));
  if (fx.move) {
    const to = fx.move === "random" ? pick(run, Object.keys(REGIONS).filter(r => r !== run.region)) : fx.move;
    if (to !== run.region) {   // a story journey takes the same six months as one from the map (2026-12-10)
      for (const n of roadTurns(run)) log(run, n, "party");
      chips.push(`길 위에서 ${(config as any).travel.turns * 2}개월`);
    }
    run.region = to; if (!run.visited.includes(to)) run.visited.push(to);
    chips.push(`이동 → ${regionName(to)}`, ...regionTemps(run));
  }
  if (fx.end) { finish(run, endingById(fx.end)); return null; }
  if (run.doom >= config.doom.max) { finish(run, endingById("doom")); return null; }
  retoolRun(run);
  return fx.fight ? fightRequest(run, fx.fight, kind) : null;
}

function fightRequest(run: Run, f: FightDef, kind: string): FightRequest {
  let enemies = f.enemies;
  if (!enemies && f.pursuers) enemies = (REG as any).pursuers[f.pursuers];
  if (!enemies) {
    const table = REGIONS[run.region].encounters[doomTier(run.doom)] as { max: number; enemies: string[] }[];
    const r = d100(run);
    enemies = (table.find(x => r <= x.max) ?? table[table.length - 1]).enemies;
  }
  let label = f.label, win = f.win, note: string | undefined;
  if (f.rare && next(run) < f.rare.chance) { enemies = f.rare.enemies; label = f.rare.label ?? label; win = f.rare.win ?? win; note = f.rare.note; }
  for (const v of f.vary ?? []) if (test(run, v.req)) {
    enemies = [...enemies!];
    for (const d of v.drop ?? []) { const i = enemies.indexOf(d); if (i >= 0) enemies.splice(i, 1); }
    enemies.push(...(v.add ?? []));
  }
  enemies = enemies!.slice(0, 4);
  // alone (one fighter, not a duel): only half the enemies come, rounded up, bosses kept first (user 2026-12-09)
  let solo: string | undefined;
  if (!f.duel && !f.fullFormation && fighters(run).length === 1 && enemies.length > 1) {
    const keep = Math.ceil(enemies.length * config.solo.enemyShare), before = enemies.length;
    const boss = (id: string) => !!(config.bosses?.[id] || (D.ENEMY_PROFILES.find((p: any) => p.id === id) as any)?.boss || GREATER_DAEMONS.includes(id));
    const kept = new Set(enemies.map((id, i) => ({ id, i })).sort((a, b) => Number(boss(b.id)) - Number(boss(a.id)) || a.i - b.i).slice(0, keep).map(x => x.i));
    enemies = enemies.filter((_, i) => kept.has(i));
    if (enemies.length < before) solo = `혼자라 적이 절반만 나왔다 (${before}명 → ${enemies.length}명)`;
  }
  // Regional support: a race that likes the company holds back part of the enemy.
  const race = REGIONS[run.region].race as Race, S = config.rep.support;
  let support: string | undefined;
  if (!f.pursuers && !f.duel && !f.fullFormation && kind !== "major" && run.rep[race] >= S.at && enemies.length > S.removeEnemies) {
    enemies = enemies.slice(0, enemies.length - S.removeEnemies);
    support = `${RACE_NAME[race]} 지원군이 적 ${S.removeEnemies}명을 맡았다`;
  }
  return {
    enemies, doomTier: doomTier(run.doom), support, ...(f.duel ? { duel: true } : {}), ...(f.hold ? { hold: f.hold } : {}), ...(note ? { note } : {}), ...(solo ? { solo } : {}),
    label: label ?? "전투",
    background: f.background ?? REGIONS[run.region].background,
    ally: f.ally, win, lose: f.lose, eventKind: kind,
  };
}

/** Winning a fight hardens those who fought it (user 2026-12-10): each member still standing gains +1 (boss or major fight:
 *  +2) in one of their career's main characteristics — the ones the career buys at half price — so a company that seeks out
 *  fights snowballs. Up to config.endeavour.cap, like training. */
function winGrowth(run: Run, f: FightRequest, r: FightResult): string[] {
  const W = config.fight.winStat, boss = f.eventKind === "major" || f.enemies.some(id => config.bosses?.[id] || GREATER_DAEMONS.includes(id)), gain = boss ? W.boss : W.normal, out: string[] = [];
  for (const a of r.allies) { if (a.dead) continue; const m = run.members.find(x => x.id === a.memberId); if (!m) continue; const s = m.state;
    const keys = (E.availableStats(R, s) as string[]).filter(k => baseStat(s, k) < config.endeavour.cap); if (!keys.length) continue;
    const key = keys[Math.floor(next(run) * keys.length)]; s.trained = s.trained || {}; s.trained[key] = (s.trained[key] || 0) + Math.min(gain, config.endeavour.cap - baseStat(s, key));
    out.push(`${nameOf(m)} · ${statName(key)} +${gain} (${baseStat(s, key)})`); }
  return out;
}

/** What beating these enemies is worth (config.rewards): XP and gold by each enemy's threat — wounds × (WS+S+T+I)/4. */
export function fightReward(f: { enemies: string[]; doomTier: number }): { xp: number; gold: number } {
  const R = config.rewards; let xp = R.fightBase, gold = R.fightGoldBase;
  for (const id of f.enemies) {
    const p = D.ENEMY_PROFILES.find((x: any) => x.id === id); if (!p) continue;
    const s = p.stats, t = p.maxWounds * (s.WS + s.S + s.T + s.I) / 4 / R.threatPerXp * (1 + R.doomTierBonus * (p.noDoomBonus ? 0 : f.doomTier));
    const e = GREATER_DAEMONS.includes(id) ? Math.max(t, R.greaterDaemonXp) : t;   // a greater daemon is worth at least 1000 (user 2026-12-09)
    xp += Math.round(e); gold += Math.round(e * R.goldPerXp);
  }
  return { xp, gold };
}

/** XP for resolving an event, by its tier or kind (config.rewards.event); nothing for an empty or failed result. */
function eventReward(ev: EventDef, res: Result | undefined, ok: boolean): number {
  if (!ok || !res?.fx || !Object.keys(res.fx).length || ev.kind === "system") return 0;
  const E_ = config.rewards.event;
  return (ev.kind === "common" && ev.tier ? E_[ev.tier] : E_[ev.kind]) ?? 0;
}

/** Applies a finished battle: Fate, deaths, rewards, the win/lose results and recruit offers. */
export function finishFight(run: Run, r: FightResult): Outcome {
  if (run.pending?.kind !== "fight") throw Error("진행 중인 전투가 없습니다.");
  const f = run.pending.fight;
  run.pending = null;
  const chips: string[] = [];
  const wipe = r.winner !== "allies";

  for (const a of (f.duel ? [] : r.allies)) {   // a tournament duel ends when one side yields
    const m = run.members.find(x => x.id === a.memberId);
    if (!m) continue;
    let fate = a.fate ?? fateOf(m.state);
    // a won fight costs no Fate, even for those who fell in it (user 2026-12-14: the front rank was all but sure to die);
    // a wiped-out company still pays 1 + wipeExtra each
    const loss = wipe ? 1 + config.fate.wipeExtra : 0;
    if (!loss) { setFate(m.state, fate); continue; }
    fate -= loss;
    setFate(m.state, fate);
    chips.push(`${nameOf(m)} 운명점 -${loss}${fate > 0 ? ` (남은 ${fate})` : ""}`);
    if (fate <= 0) {
      run.members = run.members.filter(x => x !== m);
      run.fallen.push({ name: nameOf(m), turn: run.turn, cause: f.label, ...(m.hero ? { hero: true } : {}) });
      if (m.hero) run.heroState = m.state;
      if (m.companion) { companionState(run, m.companion).stage = "dead"; widow(run, m.companion); }   // their remaining story closes
      chips.push(`${nameOf(m)} 사망`);
      log(run, `${josa(nameOf(m), "이", "가")} ${f.label}에서 쓰러졌다.`, "death");
      if (m.hero) { finish(run, endingById("death")); return { text: "", chips }; }
    }
  }

  let text = "";
  if (!wipe) {
    const pay = fightReward(f);
    chips.push(...winGrowth(run, f, r), ...bossLoot(run, f));
    const fx: Fx = { ...(f.win?.fx || {}), xp: pay.xp + (f.win?.fx?.xp || 0) + (f.eventXp || 0), gold: pay.gold + (f.win?.fx?.gold || 0) };
    text = f.win?.text ?? "";
    const again = applyFx(run, fx, f.eventKind, chips);
    if (again) run.pending = { kind: "fight", fight: again };
    if (f.eventKind === "major") chips.push(...gainFate(run, config.fate.onMajor, "대형 퀘스트"));
    const mainEv = f.mainEvent && EV_BY.get(f.mainEvent);
    if (mainEv) { countSlip(run, mainEv.region!, f.win?.fx); completeMain(run, mainEv); }
    // (no gold recruits: companions come only through quests — user rule 2026-12-08)
    log(run, `${f.label} 승리`, "fight");
  } else {
    text = f.lose?.text ?? "모험단이 무너졌다. 겨우 목숨만 건져 물러났다.";
    const lostMain = f.mainEvent ? EV_BY.get(f.mainEvent) : undefined;
    const again = applyFx(run, f.lose?.fx, f.eventKind, chips);   // its own follow-up (a rescue, ...) comes before the next step
    if (again) run.pending = { kind: "fight", fight: again };
    if (lostMain?.advanceOnLoss) { completeMain(run, lostMain); run.restTurn = run.turn + 1; run.nextMain = Math.max(run.nextMain ?? 0, run.turn + 2); }
    else if (f.mainEvent) { run.nextMain = run.turn + 1 + config.main.gapMax; chips.push("이 일은 아직 끝나지 않았다"); }
    log(run, `${f.label} 패배 (전멸)`, "fight");
  }
  const source = f.dialogueSource;
  if (source) text = withReply(run, text, source.id, source.index, !wipe, source.stance);
  return { text, chips };
}

function gainFate(run: Run, n: number, why: string): string[] {
  if (!n) return [];
  for (const m of run.members) setFate(m.state, fateOf(m.state) + n);
  return [`${why} · 전원 운명점 +${n}`];
}

/** A runesmith engraves a rune on the member's best equipped weapon (or metal armour). */
function engraveRune(m: Member, r: { no: number; on?: "weapon" | "armour" }): string {
  const s = m.state, rows = ownedItems(s).filter((x: any) => x.equipped && x.item);
  const want = r.on === "armour" ? (x: any) => x.item.category === "방어구" : (x: any) => String(x.item.category).startsWith("무기") && !/Dagger|단검/i.test(x.name);
  const row = rows.filter(want).sort((a: any, b: any) => (b.item.pricePennies || 0) - (a.item.pricePennies || 0))[0];
  const rune = (CATALOG.RUNES as any[]).find(x => x.No === r.no);
  if (!row || !rune) return "룬을 새길 장비가 없다";
  try { E.attachRune(s, row.key, r.no, true); } catch (e) { return `룬 각인 실패 · ${(e as Error).message}`; }
  return `${nameOf(m)}의 ${row.item?.name || row.name}에 ${rune["한글명"]} 각인`;
}

// ---------------------------------------------------------------- endeavours

/** Every member raises one characteristic by 1 (base value only; harder from 70/80/90). */
function endeavours(run: Run): string[] {
  const K = config.endeavour, notes: string[] = [];
  for (const m of run.members) {
    const s = m.state;
    const jobs = (run.runeJobs || []).filter(j => j.smith === m.id);
    if (jobs.length) { for (const job of jobs) notes.push(runeWork(run, m, job)); continue; }   // rune work instead of the endeavour
    if (m.endeavour.startsWith("career:")) {   // career change instead of training this turn
      const id = m.endeavour.slice(7), cost = careerChangeCost(s, id);
      if (s.xp < cost) { notes.push(`${nameOf(m)} · 직업 변경 대기 (경험치 ${cost} 필요)`); continue; }
      s.xp -= cost;
      notes.push(...applyCareer(run, m, id, cost).map(x => `${x} (경험치 -${cost})`));
      m.endeavour = "auto";
      continue;
    }
    s.trained = s.trained || {};
    const open = STATS.filter(k => baseStat(s, k) < K.cap), mainOpen = (E.availableStats(R, s) as string[]).filter(k => open.includes(k));
    // "알아서": the lowest of the career's main characteristics (the half-price ones) that can still grow; any other only
    // when those are all at the cap (user 2026-12-10; before, the lowest of all ten, so a warrior trained Fellowship)
    const lowest = (mainOpen.length ? mainOpen : open.length ? open : STATS).slice().sort((a, b) => baseStat(s, a) - baseStat(s, b))[0];
    let key = m.endeavour !== "auto" && STATS.includes(m.endeavour) ? m.endeavour : lowest;
    const base = baseStat(s, key);
    if (base >= K.cap) { notes.push(`${nameOf(m)} · ${statName(key)} 상한`); continue; }
    let p = 1;
    for (const t of K.chance) if (base >= t.at) p = t.p;
    p *= BASE().training.chanceMul[baseLevel(run, "training")] ?? 1;   // the base's training ground (2026-12-12)
    if (next(run) < p) {
      s.trained[key] = (s.trained[key] || 0) + K.gain;
      notes.push(`${nameOf(m)} · ${statName(key)} +${K.gain} (${baseStat(s, key)})`);
    } else notes.push(`${nameOf(m)} · ${statName(key)} 단련 실패`);
  }
  return notes;
}

// ---------------------------------------------------------------- magic items (v54 Archives of the Empire tables)

/** Rolls a found magic item on the v54 Archives tables and gives it to the member, identified. */
function giveMagicItem(run: Run, m: Member, o: { type?: string; name?: string }): string {
  const draw = (n = 100) => 1 + Math.floor(next(run) * n);
  for (let i = 0; i < 50; i++) {
    const design = A.createArchiveDesign(R, { type: o.type || "random", found: true, draw });
    if (design.pending?.length) continue;          // results the GM must pick: roll again
    try {
      const item = A.acquireArchiveItem(R, m.state, { name: o.name || design.base?.name ? `${o.name || "이름 없는 " + (design.base?.name || "유물")}` : "이름 없는 유물", design, verified: true, identified: true, note: `캠페인 ${run.turn}턴` });
      { const c = m.state.customItems.find((x: any) => x.id === item.id), b = design.base && ([...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]).find(x => x.english === design.base.english); if (c && b) c.baseItemId = b.id; }
      autoEquip(m.state);
      const names = Object.values(X.ARCHIVE_TABLES as Record<string, any[]>).flat();
      const abil = (design.abilities || []).map((k: string) => names.find(x => x.id === k)?.name ?? k).join(", ");
      return `${nameOf(m)} · 마법 물품 획득: ${item.name}${abil ? ` (${abil})` : ""}${design.quirks?.length ? " · 특이점 있음" : ""}`;
    } catch (e) { return `마법 물품 생성 실패 · ${(e as Error).message}`; }
  }
  return "마법 물품을 굴리지 못했다";
}

// ---------------------------------------------------------------- company battle standard and runic jewellery

/** The company's one battle standard (user rule: one per company): the banner with the most runes, carried by its owner. */
export function companyBanner(run: Run, members: Member[] = run.members): { member: Member; key: string; name: string; runes: number[] } | null {
  let best: { member: Member; key: string; name: string; runes: number[] } | null = null;
  for (const m of members) for (const r of ownedItems(m.state) as any[]) {
    if (!isBanner(r.item)) continue;
    const runes = (r.runes || []).map((x: any) => x.No);
    if (!best || runes.length > best.runes.length) best = { member: m, key: r.key, name: r.item.name, runes };
  }
  return best;
}

/** The piece of jewellery a member wears (one per person), if any. */
export function wornJewellery(m: Member): { name: string; runes: string[] } | null {
  const r = (ownedItems(m.state) as any[]).find(x => x.equipped && x.item?.category === "장신구" || x.equipped && runeForms(x.item).includes("탈리스만 룬"));
  return r ? { name: r.item.name, runes: (r.runes || []).map((x: any) => x["한글명"]) } : null;
}

/** Items of a member that can take some kind of rune, with the kinds (for the rune work screen). */
export function runeTargets(m: Member): { key: string; name: string; forms: string[] }[] {
  return (ownedItems(m.state) as any[]).map(r => ({ key: r.key, name: r.item?.name ?? r.name, forms: runeForms(r.item) })).filter(x => x.forms.length);
}

// ---------------------------------------------------------------- ancient relics (GPT relic events, 2026-12-09)

/** Base items of the relic rewards: catalog id, and the archive-table type for the elven magic ones. */
const RELIC: Record<string, { items: string[]; magic?: "weapon" | "armour"; runes?: "무기 룬" | "방어구 룬" | "탈리스만 룬"; anvil?: boolean }> = {
  "dwarf-runic-weapon:axe": { items: ["1"], runes: "무기 룬" },
  "dwarf-runic-weapon:hammer": { items: ["2"], runes: "무기 룬" },
  "dwarf-runic-armour": { items: ["33"], runes: "방어구 룬" },
  "asur-magic-hoeth": { items: ["supp-greatsword-of-hoeth"], magic: "weapon" },
  "asur-magic-weapon:spear": { items: ["supp-high-elf-spear"], magic: "weapon" },
  "asur-magic-weapon:sword": { items: ["supp-high-elf-sword"], magic: "weapon" },
  "asur-magic-armour": { items: ["supp-ithilmar-breastplate", "supp-ithilmar-helm", "supp-ithilmar-bracers", "supp-ithilmar-plate-leggings"], magic: "armour" },
  "asur-magic-dragon-armour": { items: ["supp-dragon-armour-breastplate", "supp-dragon-armour-helm", "supp-dragon-armour-bracers", "supp-dragon-armour-plate-leggings"], magic: "armour" },
  "dwarf-runic-armour-set": { items: ["33", "30", "32", "31"], runes: "방어구 룬" },   // boss loot: a whole gromril suit, the runes on the breastplate
  "anvil-of-doom": { items: ["49"], anvil: true },
  "dwarf-runic-talisman:ring": { items: ["acc-ring"], runes: "탈리스만 룬" },
  "dwarf-runic-talisman:amulet": { items: ["acc-amulet"], runes: "탈리스만 룬" },
  "dwarf-runic-talisman:necklace": { items: ["acc-necklace"], runes: "탈리스만 룬" },
};
const RUNE_COUNT_NAME = ["", "옛 룬 장비", "숙련 장인의 유산", "고대의 명작", "셋의 법칙을 넘어선 걸작"];   // 3 runes are 명작 (builder.itemGrade)
const ELF_COUNT_NAME = ["", "옛 아수르 장비", "명장의 유산", "고대 걸작", "전설의 걸작"];

/** Who carries the relic: a dwarf (runic gear), a high elf (asur gear) or a runesmith (the anvil), else the hero. */
function relicBearer(run: Run, r: (typeof RELIC)[string]): Member {
  const pick = (f: (m: Member) => boolean) => run.members.find(m => m.hero && f(m)) ?? run.members.find(f);
  return (r.anvil ? pick(m => isRunesmith(m)) : r.runes ? pick(m => m.state.species === "Dwarf") : pick(m => m.state.species === "High Elf")) ?? hero(run);
}

// ---------------------------------------------------------------- cursed relics (user 2026-12-11)

export interface CurseOffer { turn: number; kind: string; id: string; power: string; bearer: string; rng: number; key?: string; spec: { title: string; lines: string[] } }
const POWER_KO: Record<string, string> = { khorne: "코른", nurgle: "너글", slaanesh: "슬라네시", tzeentch: "진치", any: "이름 없는 혼돈" };

/** A relic that is or would be given: what comes out of it, for the card (base numbers, every rune and enchantment). */
export function itemSpec(s: any, key: string): { title: string; lines: string[] } {
  const row = (ownedItems(s) as any[]).find(r => r.key === key);
  if (!row) return { title: "알 수 없는 물건", lines: [] };
  const g = gearRow(row), lines: string[] = [];
  const cat = String(row.item?.category || ""), sub = gf(row, "하위분류");
  lines.push(`종류: ${cat || "-"}${sub ? ` · ${sub}` : ""}`);
  if (g.damage !== "-") lines.push(`피해 ${g.damage}${g.reach !== "-" ? ` · ${g.reach}` : ""}${g.group !== "-" ? ` · ${g.group}` : ""}`);
  if (g.ap) lines.push(`방어점 ${g.ap}${g.locations ? ` (${g.locations})` : ""}`);
  if (g.qualities && g.qualities !== "-") lines.push(`품질: ${g.qualities}`);
  const runes = row.runes || [];
  lines.push(runes.length ? `룬 ${runes.length}개` : "룬 없음");
  for (const r of runes) lines.push(`· ${r["한글명"]} — ${r["효과 요약"] || ""}`);
  const names = Object.values(X.ARCHIVE_TABLES as Record<string, any[]>).flat();
  const abil: string[] = (row.item?.magicalArtifact?.abilities || []).filter((k: string) => k !== "pending-28");
  lines.push(abil.length ? `마법 부여 ${abil.length}개` : "마법 부여 없음");
  for (const k of abil) { const a = names.find(x => x.id === k); lines.push(`· ${a?.name ?? k} — ${a?.text ?? ""}`); }
  for (const q of row.item?.magicalArtifact?.quirks || []) lines.push(`특이점: ${typeof q === "string" ? q : q.text ?? q.name ?? ""}`);
  const worth = itemValue(row);
  if (worth > 0) lines.push(`값어치 약 ${worth.toLocaleString()} 골드`);
  return { title: row.item?.name ?? row.name, lines };
}

/** Of the pieces a relic brings, the one that carries the runes or the magic (a suit's breastplate). */
const mainOf = (rows: any[]) => rows.find(r => r.runes?.length || r.item?.magicalArtifact) ?? rows[0];
function makeRelic(run: Run, o: { kind: string; id: string }, m: Member): string {
  return o.kind === "magic" ? giveMagicItem(run, m, { type: "random" }) : giveRelic(run, o.id, { bearer: m });
}
/** Rolls the relic once per turn on a copy of the run, so the card can show its exact specs; taking it replays the same roll. */
function cursedOffer(run: Run): CurseOffer {
  if (run.curseOffer?.turn === run.turn) return run.curseOffer;
  const K = (config as any).curse, kinds = Object.keys(K.kinds), kind = kinds[Math.floor(next(run) * kinds.length)];
  const ids: string[] = K.kinds[kind], id = ids[Math.floor(next(run) * ids.length)];
  const power = K.powers[Math.floor(next(run) * K.powers.length)];
  const bearer = kind === "magic" ? hero(run) : relicBearer(run, RELIC[id]);
  const offer: CurseOffer = { turn: run.turn, kind, id, power, bearer: bearer.id, rng: run.rng, spec: { title: "", lines: [] } };
  const copy: Run = JSON.parse(JSON.stringify(run)), cm = copy.members.find(x => x.id === bearer.id)!;
  const before = new Set((ownedItems(cm.state) as any[]).map(r => r.key));
  makeRelic(copy, offer, cm);
  const fresh = (ownedItems(cm.state) as any[]).filter(r => !before.has(r.key)), main = mainOf(fresh), key = main?.key;
  const spec = key ? itemSpec(cm.state, key) : { title: "유물", lines: [] };
  const rest = fresh.filter(r => r !== main).map(r => r.item?.name ?? r.name);
  offer.spec = { title: spec.title, lines: [`지닐 사람: ${nameOf(bearer)}`, ...spec.lines, ...(rest.length ? [`함께 오는 것: ${rest.join(", ")} (저주는 위 물건에만)`] : []), `저주: ${POWER_KO[power]} — 지니는 동안 ${K.every}턴마다 오염 저항 (${checkLabel(K.test)}), 얻을 때도 한 번`, `저주 정화: 신전에 ${Math.max(K.cleanseMin, Math.round((main ? itemValue(main) : 0) * K.cleanseShare)).toLocaleString()} 골드`] };
  return (run.curseOffer = offer);
}
function takeCursedRelic(run: Run): string[] {
  const o = run.curseOffer; if (!o) return [];
  const m = run.members.find(x => x.id === o.bearer) ?? hero(run), K = (config as any).curse;
  const before = new Set((ownedItems(m.state) as any[]).map(r => r.key)), saved = run.rng;
  run.rng = o.rng;                                   // the same roll the card showed
  const chip = makeRelic(run, o, m);
  run.rng = (saved ^ 0x9e3779b9) >>> 0;              // then on with a fresh sequence
  const key = mainOf((ownedItems(m.state) as any[]).filter(r => !before.has(r.key)))?.key;
  if (key) (m.state.cursed ||= {})[key] = { power: o.power, since: run.turn };
  delete run.curseOffer;
  log(run, `${josa(nameOf(m), "이", "가")} ${POWER_KO[o.power]}의 저주가 깃든 유물을 얻었다.`, "event");
  return [chip, `저주 · ${POWER_KO[o.power]}`, ...exposureTest(run, { level: K.exposure, test: K.test, power: o.power }, [m])];
}
/** Cursed things the company carries now (sold or lost ones drop out). */
export function cursedItems(run: Run): { member: Member; key: string; item: string; power: string; since: number; cost: number }[] {
  const K = (config as any).curse, out: any[] = [];
  for (const m of run.members) for (const [key, c] of Object.entries<any>(m.state.cursed || {})) {
    const row = (ownedItems(m.state) as any[]).find(r => r.key === key);
    if (!row) { delete m.state.cursed[key]; continue; }
    out.push({ member: m, key, item: row.item?.name ?? row.name, power: c.power, since: c.since, cost: Math.max(K.cleanseMin, Math.round(itemValue(row) * K.cleanseShare)) });
  }
  return out;
}
const cleanseCost = (run: Run) => cursedItems(run).reduce((a, x) => a + x.cost, 0);
const cleanseOne = (run: Run, which: string) => cursedItems(run).filter(x => `${x.member.id}|${x.key}` === which);
const cleansePrice = (run: Run, which: boolean | string) => typeof which === "string" ? cleanseOne(run, which).reduce((a, x) => a + x.cost, 0) : cleanseCost(run);
/** The choices a card offers now: the temple names each cursed thing on its own, then all of them, then leaving (user
 *  2026-12-14: with several cursed things the only offer was to cleanse them all). Other cards: their own choices. */
function eventChoices(run: Run, ev: EventDef): ChoiceDef[] {
  if (ev.offer !== "cleanse") return ev.choices;
  const items = cursedItems(run);
  if (items.length < 2) return ev.choices;
  const all = ev.choices.find(c => c.ok?.fx?.cleanse) ?? ev.choices[0], rest = ev.choices.filter(c => c !== all);
  return [...items.map(x => ({ label: `금화 ${x.cost.toLocaleString()}을(를) 기부하고 ${x.item}(${nameOf(x.member)})만 정화한다.`, align: all.align,
    ok: { text: all.ok?.text, fx: { cleanse: `${x.member.id}|${x.key}` } } }) as ChoiceDef), all, ...rest];
}
function cleanseCurses(run: Run, which: boolean | string = true): string[] {
  const all = typeof which === "string" ? cleanseOne(run, which) : cursedItems(run), cost = cleansePrice(run, which);
  if (!all.length) return [];
  if (run.gold < cost) return [`골드가 모자라 정화하지 못했다 (${cost.toLocaleString()} 필요)`];
  run.gold -= cost;
  for (const x of all) delete x.member.state.cursed[x.key];
  log(run, `신전이 저주를 거두었다 (${all.map(x => x.item).join(", ")}).`, "event");
  return [`골드 −${cost.toLocaleString()}`, ...all.map(x => `${x.item} · 저주가 풀렸다`)];
}
/** Every few turns each cursed thing tests its bearer. */
function curseTick(run: Run): string[] {
  const K = (config as any).curse, out: string[] = [];
  for (const x of cursedItems(run)) {
    if ((run.turn - x.since) <= 0 || (run.turn - x.since) % K.every) continue;
    out.push(`${x.item}의 저주`, ...exposureTest(run, { level: K.exposure, test: K.test, power: x.power }, [x.member]));
    if (run.ended) break;
  }
  return out;
}

/** Rolls and hands over one relic; the result is generated once and kept with the item. */
export function giveRelic(run: Run, id: string, o: { count?: number; bearer?: Member } = {}): string {
  const r = RELIC[id];
  if (!r) return `알 수 없는 유물 ${id}`;
  const m = o.bearer ?? relicBearer(run, r), s = m.state;
  const all = [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[];
  if (r.magic) {
    const it = all.find(x => x.id === r.items[0]);
    const base = A.archiveBases(r.magic).find((b: any) => b.english === it?.english);
    if (!base) return `유물 기본형을 찾지 못했다 (${it?.name ?? r.items[0]})`;
    const draw = (n = 100) => 1 + Math.floor(next(run) * n);
    // how many magic effects (config.relicMagic.chance: 1 89.9% · 2 9% · 3 1% · 4 0.1%, user 2026-12-09); each from the v54 table
    let want = o.count ?? 1;
    if (!o.count) { let r = next(run), acc = 0; const ch: number[] = config.relicMagic.chance; for (let k = 0; k < ch.length; k++) { acc += ch[k]; if (r < acc) { want = k + 1; break; } } }
    const got: string[] = [];
    let design: any = null;
    for (let i = 0; i < 200 && got.length < want; i++) {
      const d = A.createArchiveDesign(R, { type: r.magic, base, found: false, draw });
      if (d.pending?.length || !d.abilities?.length) continue;
      design ||= d;
      for (const k of d.abilities) if (got.length < want && !got.includes(k) && k !== "gromril") got.push(k);   // no dwarf gromril on asur gear
    }
    if (design) {
      design.abilities = got;
      design.legendary = got.length >= 3;
      design.found = true;   // an old enchanted weapon found as it is: the base stays the one the event names
      try {
        const item = A.acquireArchiveItem(R, s, { name: it.name, design, verified: true, identified: true, note: `유물 발견 ${run.turn}턴` });
        { const c = s.customItems.find((x: any) => x.id === item.id); if (c) { c.baseItemId = it.id; if (/Greatsword of Hoeth/i.test(it.english)) c.swordDance = true; } }
        for (const extra of r.items.slice(1)) giveGear(s, extra);   // the rest of the suit
        autoEquip(s);
        const names = Object.values(X.ARCHIVE_TABLES as Record<string, any[]>).flat();
        const abil = (design.abilities || []).map((k: string) => names.find(x => x.id === k)?.name ?? k).join(", ");
        return `${nameOf(m)} · ${ELF_COUNT_NAME[got.length]}: ${itemGrade(0, got.length)} ${it.name}${r.items.length > 1 ? " 한 벌" : ""} (${abil})`;
      } catch (e) { return `유물 생성 실패 · ${(e as Error).message}`; }
    }
    return "유물의 마법을 굴리지 못했다";
  }
  if (r.anvil) {
    if ("anvil-owned" in run.flags) return "파멸의 모루는 이미 모험단에 있다";
    run.flags["anvil-owned"] = run.turn;
    giveGear(s, r.items[0]);
    return `${nameOf(m)} · 파멸의 모루 확보${isRunesmith(m) ? " (파멸 룬을 아는 룬스미스가 전투에서 쓸 수 있다)" : ""}`;
  }
  // dwarf runic gear: 1-3 runes (60/30/9), exactly 1% four (user rule); only runes the battle engine implements
  const roll = 1 + Math.floor(next(run) * 100);
  const n = o.count ?? (roll === 100 ? 4 : roll >= 91 ? 3 : roll >= 61 ? 2 : 1);
  const L = config.rune.lore, cat = r.runes!;
  const pool = (ids: number[]) => ids.filter(no => runeInfo(no)?.["분류"] === cat);
  const shuffle = (a: number[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next(run) * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const runes = [...shuffle(pool(L.normal)).slice(0, n === 4 ? 3 : n), ...(n === 4 ? shuffle(pool(L.master)).slice(0, 1) : [])];
  const it = all.find(x => x.id === r.items[0]);
  giveGear(s, r.items[0]);
  const row = (ownedItems(s) as any[]).filter(x => x.item?.id === r.items[0] && !(s.runeItems?.[x.key]?.length)).pop();
  if (!row) return `유물 지급 실패 (${it?.name})`;
  s.runeItems = s.runeItems || {};
  runes.forEach((no, i) => {
    if (i < 3) { try { E.attachRune(s, row.key, no, true); return; } catch { /* the 4th goes past the rule of three below */ } }
    (s.runeItems[row.key] ??= []).push(no);
  });
  if (runes.length > 3) (s.ancientRunes ||= {})[row.key] = true;   // a proven ancient exception, not a licence for a 4th rune
  for (const extra of r.items.slice(1)) giveGear(s, extra);   // the rest of the suit
  autoEquip(s);
  return `${nameOf(m)} · ${RUNE_COUNT_NAME[runes.length]}: ${itemGrade(runes.length, 0)} ${it?.name}${r.items.length > 1 ? " 한 벌" : ""} (${runes.map(no => runeName(no)).join(", ")})`;
}

/** A named boss beaten (user 2026-12-10): a sure reward for the hero. Gear is 명작 (3 runes / 2 magic effects), 걸작 at
 *  config.bossLoot.masterwork (4 runes / 3 effects). A dwarf hero gets gromril rune gear (suit, weapon, talisman in turn), a
 *  high elf asur magic gear (ithilmar or, for a dragon prince, dragon armour; then a blade by the weapon in hand); anyone
 *  else takes what the land makes: Ulthuan ithilmar, Karaz Ankor gromril rune gear, the Empire a purse of gold. */
function bossLoot(run: Run, f: FightRequest): string[] {
  const B = (config as any).bossLoot;
  if (!f.enemies.some(id => (config.bosses?.[id] || GREATER_DAEMONS.includes(id)) && !B.exclude.includes(id))) return [];
  const h = run.members.find(m => m.hero); if (!h) return [];
  const top = next(run) < B.masterwork, turnNo = run.flags["boss-loot"] || 0;
  run.flags["boss-loot"] = turnNo + 1;
  const sp = h.state.species, kind = sp === "Dwarf" ? "gromril" : sp === "High Elf" ? "asur" : run.region === "ulthuan" ? "ithilmar" : run.region === "karaz" ? "gromril" : "gold";
  if (kind === "gold") { run.gold += B.empireGold; log(run, `보스 전리품 · 제국의 포상금 ${B.empireGold} 골드`, "fight"); return [`보스 전리품 · 제국의 포상금 ${B.empireGold.toLocaleString()} 골드`]; }
  const main = String((ownedItems(h.state) as any[]).find(x => x.equipped && String(x.item?.category).startsWith("무기"))?.item?.english ?? "");
  const id = kind === "gromril" ? ["dwarf-runic-armour-set", /hammer/i.test(main) ? "dwarf-runic-weapon:hammer" : "dwarf-runic-weapon:axe", "dwarf-runic-talisman:amulet"][turnNo % 3]
    : kind === "ithilmar" ? "asur-magic-armour"
    : turnNo % 2 === 0 ? (h.state.career === "elf-dragon-prince" ? "asur-magic-dragon-armour" : "asur-magic-armour")
    : /greatsword|two-handed/i.test(main) ? "asur-magic-hoeth" : /spear/i.test(main) ? "asur-magic-weapon:spear" : "asur-magic-weapon:sword";
  const runic = !!RELIC[id].runes, count = runic ? (top ? 4 : 3) : (top ? 3 : 2);
  const got = giveRelic(run, id, { count, bearer: h });
  log(run, `보스 전리품 · ${got}`, "fight");
  return [`보스 전리품 · ${got}`];
}

// ---------------------------------------------------------------- names for the screens

export const enemyName = (id: string) => D.ENEMY_PROFILES.find((p: any) => p.id === id)?.name ?? id;
export const runeInfo = (no: number) => (CATALOG.RUNES as any[]).find(x => x.No === no);
export const runeName = (no: number) => runeInfo(no)?.["한글명"] ?? `룬 ${no}`;

// ---------------------------------------------------------------- company and shop

/** Lets a member go (not the hero). */
export function dismiss(run: Run, memberId: string) {
  const m = run.members.find(x => x.id === memberId);
  if (!m || m.hero) throw Error("주인공은 내보낼 수 없습니다.");
  run.members = run.members.filter(x => x !== m);
  if (m.companion) {   // a formal companion taken off the roster is "benched": they can be met again (not estranged)
    const c = companionState(run, m.companion); c.state = m.state; c.stage = m.temp ? "away" : "benched";
    if (!m.temp) run.flags[`benched-${m.companion}`] = 1;
  }
  arrangeParty(run);
  cancelRuneJob(run, m.id);
  log(run, `${josa(nameOf(m), "이", "가")} 모험단을 떠났다.`, "party");
}

export interface ShopItem { id: string; name: string; category: string; stats: string; price: number }
const gcOf = (it: any): number => {
  if (it.pricePennies) return it.pricePennies / 240;
  const m = String(it.fields?.["가격/가치"] || "").match(/([\d.]+)\s*GC/);
  return m ? Number(m[1]) : 0;
};

/** What the current region sells (v54 catalogue: weapons, armour, consumables), with fame and grudge applied. */
/** The catalog's key-stat line ("Reach Short, Damage +SB+2", "Body, AP 1, Penalty —") in Korean. */
const STAT_WORDS: [RegExp, string][] = [
  [/^\+20 Runesmithing Extended Tests$/, "룬 세공 연장 판정 +20"], [/^Beastmen\/Chaos research portfolio$/, "비스트맨·카오스 연구 자료"],
  [/^Scholar\/witch hunter interest$/, "학자와 위치 헌터가 관심을 가짐"], [/^Disease cure recipes reduce infection recovery test difficulty$/, "질병 치료법: 감염 회복 판정이 쉬워짐"],
  [/\bIllumination (\d+) yards\b/g, "조명 $1야드"], [/\b(\d+) yards in directed (\d+)° arc\b/g, "$2° 방향으로 $1야드"],
  [/\bM(\d+);/g, "이동 $1;"], [/\bWalk\b/g, "걷기"], [/\bTrot\b/g, "속보"], [/\bCanter\b/g, "구보"],
  [/\bPenalty\s*([−-]\d+)\s*SL\s+Perception\b/g, "불이익 지각 $1 SL"], [/\bPenalty\s*([−-]\d+)\s*SL\s+Stealth\b/g, "불이익 은신 $1 SL"],
  [/\bReach\b/g, "길이"], [/\bRange\b/g, "사거리"], [/\bDamage\b/g, "피해"], [/\bPenalty\s*[—–-]\s*$/g, "불이익 없음"],
  [/\bPenalty\s*[—–-](?=,|$)/g, "불이익 없음"], [/\bPenalty\b/g, "불이익"], [/\bVery Short\b/g, "아주 짧음"], [/\bVery Long\b/g, "아주 긺"],
  [/\bPersonal\b/g, "개인"], [/\bShort\b/g, "짧음"], [/\bAverage\b/g, "보통"], [/\bLong\b/g, "긺"], [/\bMassive\b/g, "거대"],
  [/\bBody\b/g, "몸통"], [/\bArms\b/g, "팔"], [/\bLegs\b/g, "다리"], [/\bHead\b/g, "머리"], [/\bShield\b/g, "방패"],
  [/\bPerception\b/g, "지각"], [/\bStealth\b/g, "은신"],
];
export function statsKo(line: string): string {
  let t = String(line || "");
  for (const [re, ko] of STAT_WORDS) t = t.replace(re, ko);
  return I18N.koAbbr(t);
}

/** Consumables taken off the shelves (user 2026-12-14): their rules lean on systems the game does not have
 *  (drinking and the elves' Yenlui, disease, long rests). */
const WORTHLESS = /나리노차 와인|선루트 추출액|소화 강장제|어스 루트|팩스토릴|나이트셰이드|솔트워트/;
export function shopItems(run: Run): ShopItem[] {
  const zone = REGIONS[run.region].shopZone, race = REGIONS[run.region].race as Race;
  const lv = config.fame.levels[fameLevel(run.fame)];
  const titleOff = run.region === "empire" ? config.titles.discount[run.title ?? 0] ?? 0 : 0;   // a noble title opens Imperial purses
  const mul = (1 - Math.min(0.5, lv.discount + titleOff)) * (run.rep[race] < config.rep.grudgeBelow ? config.rep.grudgePriceMul : 1);
  const seen = new Set<string>(), out: ShopItem[] = [];
  // weapons and armour: the region's own three-tier set only (user 2026-12-14); the catalogue's old pieces are not sold
  for (const it of regionSet(run.region)) { seen.add(it.name); out.push({ id: it.id, name: it.name, category: it.category, stats: statsKo(it.fields?.["핵심 수치"] || ""), price: Math.max(1, Math.ceil(gcOf(it) * mul)) }); }
  for (const it of [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]) {
    const extra = it.category === "장신구" || it.id === BANNER_ID;   // jewellery and the battle standard: every shop
    if (!extra && it.category !== "소모품") continue;
    if (!extra && WORTHLESS.test(it.name)) continue;   // consumables whose rules the game has no use for (user 2026-12-14)
    if (!extra && /비매품|불가/.test(String(it.fields?.["상점판매"] || "") + String(it.fields?.["구매가능"] || ""))) continue;
    if (!extra && it.zones?.length && !it.zones.includes(zone)) continue;
    if (isFirearm(it)) continue;   // user 2026-12-12: firearms are made only at the base's workshop
    const base = gcOf(it);
    if (!base || seen.has(it.name)) continue;
    seen.add(it.name);
    out.push({ id: it.id, name: it.name, category: it.category, stats: statsKo(it.fields?.["핵심 수치"] || ""), price: Math.max(1, Math.ceil(base * mul)) });
  }
  return out.sort((a, b) => a.category.localeCompare(b.category) || a.price - b.price);
}

// ---------------------------------------------------------------- base crafting (user 2026-12-12)

const ALL_ITEMS = () => [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[];
const subCat = (it: any) => String(it.fields?.["하위분류"] ?? "");
/** Dwarf gunpowder weapons and Empire firearms: ranged blackpowder and engineering weapons. */
export const isFirearm = (it: any) => it?.category === "무기" && /^원거리\/(BLACKPOWDER|ENGINEERING)$/.test(subCat(it));
const isMelee = (it: any) => it?.category === "무기" && /^근접\//.test(subCat(it));
/** Gromril armour (user 2026-12-13): made at a level-2 forge for its going price. */
const isGromrilArmour = (it: any) => it?.category === "방어구" && /그롬릴/.test(subCat(it));
/** Workshop tier of a firearm: 1 pistols, 2 long guns, 3 engineering pieces (config.base.workshop.tier, else by kind). */
export const firearmTier = (it: any): number => (config as any).base.workshop.tier[it.id] ?? (/ENGINEERING$/.test(subCat(it)) ? 3 : 2);
/** The going price, with the same fame and title discounts as a shop (no regional stock). */
function craftPrice(run: Run, it: any, where: "forge" | "workshop" = "workshop"): number {
  const F = (config as any).base.forge, lv = config.fame.levels[fameLevel(run.fame)], titleOff = config.titles.discount[run.title ?? 0] ?? 0;
  let price = gcOf(it) * (1 - Math.min(0.5, lv.discount + titleOff));
  if (where === "forge") {
    price *= 1 - (F.discount[baseLevel(run, "forge")] ?? 0);   // the forge's own discount by level (user 2026-12-13)
    if (isGromrilArmour(it)) price *= F.gromrilPrice;         // gromril armour at half its going price
  }
  return Math.max(1, Math.ceil(price));
}
export const isEngineer = (m: Member) => (config as any).base.workshop.engineers.includes(String(m.state.career));
/** What the forge (melee weapons) or the workshop (firearms) can make now, with the price and why not. */
export function craftList(run: Run, where: "forge" | "workshop"): { id: string; name: string; stats: string; price: number; tier: number; locked: string }[] {
  const lv = baseLevel(run, where), eng = run.members.some(isEngineer), seen = new Set<string>(), out: any[] = [];
  // the forge makes all three regions' sets and, after Eight Peaks, gromril (user 2026-12-14); the workshop its firearms
  for (const it of where === "forge" ? [...tieredItems().filter(x => !x.tiered.special), ...ALL_ITEMS().filter(isGromrilArmour)] : ALL_ITEMS()) {
    if (!(where === "forge" ? !!it.tiered || isGromrilArmour(it) : isFirearm(it)) || !gcOf(it) || seen.has(it.id)) continue;
    seen.add(it.id);
    const gromril = where === "forge" && isGromrilArmour(it), tier = where === "workshop" ? firearmTier(it) : 1;
    const locked = !lv ? `${where === "forge" ? "대장간" : "공방"}이 없다` : tier > lv ? `${tier}단계 ${where === "forge" ? "대장간" : "공방"}에서 만든다`
      : gromril && !run.flags[(config as any).base.forge.gromrilFlag] ? "카라크 여덟 봉우리 이야기를 끝내야 주조할 수 있다" : where === "workshop" && !eng ? "엔지니어가 있어야 만든다" : "";
    out.push({ id: it.id, name: it.name, stats: statsKo(it.fields?.["핵심 수치"] || ""), price: craftPrice(run, it, where), tier, locked, gromril } as any);
  }
  return out.sort((a, b) => a.tier - b.tier || a.price - b.price);
}
/** Makes an item at once for its going price: melee weapons at the forge, firearms at the workshop (an engineer needed). */
export function craft(run: Run, where: "forge" | "workshop", memberId: string, itemId: string): string {
  const row = craftList(run, where).find(x => x.id === itemId), m = run.members.find(x => x.id === memberId);
  if (!row || !m) throw Error("만들 수 없는 물건입니다.");
  if (row.locked) throw Error(row.locked + ".");
  if (run.gold < row.price) throw Error("골드가 부족합니다.");
  const src = ALL_ITEMS().find(x => x.id === itemId);
  run.gold -= row.price;
  m.state.extraGear.push({ item: src.english || src.name, specId: src.id, automatic: false });
  autoEquip(m.state);
  log(run, `${where === "forge" ? "대장간" : "공방"}에서 ${nameOf(m)}의 ${row.name}을(를) 만들었다 (골드 ${row.price}).`, "shop");
  return `${row.name} 제작 · ${nameOf(m)} · 골드 -${row.price}`;
}

// ---------------------------------------------------------------- the tavern (user 2026-12-12)

/** This year's recruits at the tavern: three, new every year, by the tavern's level (config.base.tavern). */
export function tavernList(run: Run) {
  const T = (config as any).base.tavern, lv = baseLevel(run, "tavern");
  if (!lv) return [];
  if (!run.tavern || run.turn - run.tavern.turn >= T.refreshTurns || (run.tavern as any).level !== lv) {   // a new year, or a bigger tavern
    const list = [];
    for (let i = 0; i < T.count; i++) list.push(tavernRecruit(run, Math.min(lv, T.tiers.length) - (i === T.count - 1 || lv === 1 ? 0 : Math.floor(next(run) * lv))));
    run.tavern = { turn: run.turn, list, level: lv } as any;
  }
  return run.tavern!.list;
}
function tavernRecruit(run: Run, tierNo: number) {
  const T = (config as any).base.tavern, t = T.tiers[Math.max(1, tierNo) - 1];
  const races: Race[] = ["human", "human", "dwarf", "elf"], race = races[Math.floor(next(run) * races.length)], species = RACE_SPECIES[race];
  const elites = (config.careers.elite as string[]).filter(id => species === "Dwarf" ? /^dwarf-|^94$/.test(id) : species === "High Elf" ? /^elf-/.test(id) : false);
  const careerId = t.elite && elites.length && next(run) < T.eliteChance ? elites[Math.floor(next(run) * elites.length)] : undefined;
  let state: any;
  try { state = randomCharacter({ species, careerId }, run.members.map(nameOf)); } catch { state = randomCharacter({ species }, run.members.map(nameOf)); }
  state.level = t.levels[Math.floor(next(run) * t.levels.length)];
  const mains = (E.availableStats(R, state) as string[]).length ? E.availableStats(R, state) as string[] : STATS.slice(0, 3);
  const want = t.avg[0] + Math.floor(next(run) * (t.avg[1] - t.avg[0] + 1));
  state.trained = state.trained || {};
  for (let guard = 0; guard < 400; guard++) {   // raise the career's main characteristics until their average meets the mark
    const avg = mains.reduce((a, k) => a + totalStat(state, k), 0) / mains.length;
    if (avg >= want) break;
    const k = mains.slice().sort((a, b) => totalStat(state, a) - totalStat(state, b))[0];
    state.trained[k] = (state.trained[k] || 0) + 1;
  }
  autoEquip(state);
  return { state, race, price: t.price, align: randomAlign(run), tier: tierNo };
}
/** Hires one of this year's recruits (a free place in the company needed). */
export function tavernHire(run: Run, index: number): string {
  const list = tavernList(run), c = list[index];
  if (!c) throw Error("없는 후보입니다.");
  if (run.members.length >= config.partyMax) throw Error(`모험단이 가득 찼다 (${config.partyMax}명).`);
  if (run.gold < c.price) throw Error("골드가 부족합니다.");
  run.gold -= c.price;
  const m = addMember(run, c.state, false, c.align, c.race);
  run.tavern!.list.splice(index, 1);
  log(run, `선술집에서 ${josa(nameOf(m), "을", "를")} 고용했다 (골드 ${c.price}).`, "party");
  return `${nameOf(m)} 고용 · 골드 -${c.price}`;
}

export function buy(run: Run, memberId: string, itemId: string) {
  const it = shopItems(run).find(x => x.id === itemId), m = run.members.find(x => x.id === memberId);
  if (!it || !m) throw Error("살 수 없는 물건입니다.");
  if (run.gold < it.price) throw Error("골드가 부족합니다.");
  const src = [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS].find((x: any) => x.id === itemId) as any;
  run.gold -= it.price;
  m.state.extraGear.push({ item: src.english || src.name, specId: src.id, automatic: false });
  autoEquip(m.state);
  log(run, `${nameOf(m)} · ${it.name} 구입 (골드 ${it.price})`, "shop");
}

// ---------------------------------------------------------------- black market (user design 2026-12-09)
// Two trades when the marketeer turns up (event "black-market"): goods that came in cheap (50-80% of the going
// price, some of them stolen), and a designated order of any priced item at double the price, arriving next turn.

/** Not traded: no physical goods, nothing a company can carry, and named weapons whose owner the lore knows. */
const MARKET_SKIP = /^(능력|질병|보물|차량|무기\/포병|무기\/설치형|폭발물\/설치형|문서)/;
const LORE_OWNED = new Set(["117"]);   // Ghal Maraz (Karl Franz). Unpriced famous rune weapons stay out anyway.
const catKey = (it: any) => `${it.category}/${it.fields?.["대분류"] ?? ""}`;

function marketable(it: any): boolean {
  return gcOf(it) > 0 && !LORE_OWNED.has(it.id) && !MARKET_SKIP.test(catKey(it)) && !isFirearm(it);
}

/** The cheap goods of this visit: weapons, armour and magic things, at least a few gold worth. */
function stockMarket(run: Run) {
  const B = config.blackMarket, seen = new Set<string>();
  // weapons and armour from all three regions' sets (user 2026-12-14: the catalogue's old pieces are gone), magic things as before
  const pool = ([...tieredItems().filter(it => !it.tiered.special), ...([...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]).filter(it => it.category === "마법물품" || (!run.tiered && /^(무기|방어구)$/.test(it.category)))] as any[])
    .filter(it => (it.tiered || marketable(it)) && gcOf(it) >= B.minBase && it.id !== "49")
    .filter(it => !seen.has(it.name) && seen.add(it.name));
  const offers: MarketOffer[] = [];
  for (let i = 0; i < B.offers && pool.length; i++) {
    const it = pool.splice(Math.floor(next(run) * pool.length), 1)[0];
    const base = gcOf(it), cut = B.bargain[0] + next(run) * (B.bargain[1] - B.bargain[0]);
    offers.push({ id: it.id, base: Math.ceil(base), price: Math.max(1, Math.ceil(base * cut)), stolen: next(run) < B.stolenChance });
  }
  run.market = { turn: run.turn, offers };
}

export interface MarketItem { id: string; name: string; category: string; stats: string; base: number; price: number; stolen?: boolean; bought?: boolean }

const itemOf = (id: string) => ([...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]).find(x => x.id === id);

/** This visit's cheap goods, for the screen. */
export function marketOffers(run: Run): MarketItem[] {
  return (run.market?.turn === run.turn ? run.market.offers : []).map(o => {
    const it = itemOf(o.id);
    return { id: o.id, name: it?.name ?? o.id, category: it?.category ?? "", stats: statsKo(it?.fields?.["핵심 수치"] || ""), base: o.base, price: o.price, stolen: o.stolen, bought: o.bought };
  });
}

/** Everything that can be ordered by name, at the designated price (double the going price). */
export function marketCatalog(): MarketItem[] {
  const seen = new Set<string>(), out: MarketItem[] = [];
  for (const it of [...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]) {
    if (!marketable(it) || seen.has(it.name)) continue;
    if (/^(무기|방어구)$/.test(it.category) && !it.tiered) continue;   // weapons and armour: the three-tier sets only (2026-12-14); gromril at the forge
    if (it.tiered?.special) continue;
    seen.add(it.name);
    const base = gcOf(it);
    out.push({ id: it.id, name: it.name, category: it.category, stats: statsKo(it.fields?.["핵심 수치"] || ""), base: Math.ceil(base), price: Math.ceil(base * config.blackMarket.orderMul) });
  }
  return out.sort((a, b) => a.category.localeCompare(b.category) || a.price - b.price);
}

export function marketBuy(run: Run, memberId: string, index: number): string {
  const o = run.market?.turn === run.turn ? run.market.offers[index] : undefined, m = run.members.find(x => x.id === memberId);
  if (!o || o.bought || !m) throw Error("살 수 없는 물건입니다.");
  if (run.gold < o.price) throw Error("골드가 부족합니다.");
  const it = itemOf(o.id);
  run.gold -= o.price; o.bought = true;
  m.state.extraGear.push({ item: it.english || it.name, specId: it.id, automatic: false });
  autoEquip(m.state);
  let note = "";
  if (o.stolen) {   // stolen goods: word gets round among the region's folk
    const race = REGIONS[run.region].race as Race;
    run.rep[race] = Math.max(-100, run.rep[race] - config.blackMarket.stolenRep);
    note = ` · 장물이라는 소문 (${RACE_NAME[race]} 평판 -${config.blackMarket.stolenRep})`;
  }
  log(run, `${nameOf(m)} · 암시장에서 ${it.name} 구입 (골드 ${o.price})${note}`, "shop");
  return `${it.name} 구입${note}`;
}

export function marketOrder(run: Run, memberId: string, itemId: string): string {
  const it = marketCatalog().find(x => x.id === itemId), m = run.members.find(x => x.id === memberId);
  if (!it || !m) throw Error("주문할 수 없는 물건입니다.");
  if (itemId === "49" && ("anvil-owned" in run.flags || run.orders?.some(o => o.id === "49"))) throw Error("파멸의 모루는 이미 모험단에 있거나 오는 중입니다.");
  if (run.gold < it.price) throw Error("골드가 부족합니다.");
  run.gold -= it.price;
  if (itemId === "49") run.flags["anvil-owned"] = run.turn;
  (run.orders ||= []).push({ id: itemId, member: m.id, due: run.turn + config.blackMarket.orderDelay, price: it.price });
  log(run, `${nameOf(m)} · 암시장에 ${it.name} 주문 (골드 ${it.price}, ${config.blackMarket.orderDelay * 2}개월 뒤 도착)`, "shop");
  return `${it.name} 주문`;
}

/** Orders whose time has come reach their buyer (or the hero, if the buyer is gone). */
function deliverOrders(run: Run): string[] {
  const out: string[] = [];
  for (const o of (run.orders || []).filter(x => x.due <= run.turn)) {
    const m = run.members.find(x => x.id === o.member) ?? hero(run), it = itemOf(o.id);
    m.state.extraGear.push({ item: it.english || it.name, specId: it.id, automatic: false });
    autoEquip(m.state);
    out.push(`암시장 주문 도착 · ${nameOf(m)} · ${it.name}`);
    log(run, `암상인이 주문한 ${it.name}을(를) ${nameOf(m)}에게 넘겼다.`, "shop");
  }
  run.orders = (run.orders || []).filter(x => x.due > run.turn);
  return out;
}

// ---------------------------------------------------------------- selling gear (user design 2026-12-09)
// Any owned piece can be sold from the shop screen at any time. Value = going price × rune multiplier (1 rune 32,
// 2 128, 3 256, 4 1024) × 10 per magic effect (multiplied). The company's best haggler gets 50% of the value,
// rising with their Haggle skill to 100%; the Dealmaker talent (Advantage on Haggle) adds a little.

const catalogByName = (name: string) => ([...CATALOG.ITEMS, ...CATALOG.SUPPLEMENTAL_ITEMS] as any[]).find(x => x.name === name);

/** Going price of the plain piece (a found magic item is valued by the base item it was made from). */
function plainValue(it: any): number {
  if (!it) return 0;
  if (it.magicalArtifact) {
    const base = (it.baseItemId && itemOf(it.baseItemId)) || catalogByName(String(it.name).replace(/^이름 없는 /, ""));
    return base ? gcOf(base) : gcOf(it);
  }
  return gcOf(it);
}

/** Gromril and ithilmar pieces already cost about 2^7 times ordinary gear, so their runes multiply less. */
const isPrecious = (it: any) => new RegExp(config.sell.material).test(`${it?.name ?? ""} ${it?.english ?? ""}`);

export function itemValue(row: any): number {
  const S = config.sell, runes = Math.min(4, row.runes?.length ?? 0);
  const magic = (row.item?.magicalArtifact?.abilities || []).filter((k: string) => k !== "pending-28").length;
  const runeMul = (isPrecious(row.item) ? S.materialRuneValue : S.runeValue)[runes];
  return Math.round(plainValue(row.item) * runeMul * Math.pow(S.magicValue, magic));
}

/** Why a piece cannot be sold: a four-rune masterwork kills anyone but its rightful bearer (like Snorri's hammer). */
export function unsellable(row: any): string | null {
  return (row.runes?.length ?? 0) >= 4 ? "팔 수 없다 · 주인이 아닌 자가 쥐면 죽는 룬 걸작" : null;
}

/** Who haggles for the company and what share of the value they get. */
export function sellRate(run: Run): { who: Member; haggle: number; dealmaker: boolean; rate: number } {
  const S = config.sell;
  let best: { who: Member; haggle: number; dealmaker: boolean; rate: number } | null = null;
  for (const m of run.members) {
    const haggle = skillValue(m.state, "Haggle");
    const dealmaker = (E.selectedTalents(m.state) || []).some((t: string) => /^Dealmaker/.test(t));
    const rate = Math.min(S.max, S.base + (S.max - S.base) * Math.max(0, Math.min(1, (haggle - S.from) / (S.to - S.from))) + (dealmaker ? S.dealmaker : 0));
    if (!best || rate > best.rate) best = { who: m, haggle, dealmaker, rate };
  }
  return best!;
}

export interface SellRow { key: string; name: string; detail: string; equipped: boolean; value: number; price: number; locked?: string }

export function sellOffers(run: Run, memberId: string): SellRow[] {
  const m = run.members.find(x => x.id === memberId);
  if (!m) return [];
  const { rate } = sellRate(run), names = Object.values(X.ARCHIVE_TABLES as Record<string, any[]>).flat();
  return (ownedItems(m.state) as any[]).filter(r => r.item && !/맨손/.test(r.name)).map(r => {
    const value = itemValue(r);
    const runes = (r.runes || []).map((x: any) => x["한글명"]);
    const magic = (r.item.magicalArtifact?.abilities || []).map((k: string) => names.find(x => x.id === k)?.name ?? k);
    const locked = unsellable(r);
    return { key: r.key, name: r.item.name, detail: [...runes, ...magic].join(", "), equipped: !!r.equipped, value, price: Math.floor(value * rate), ...(locked ? { locked } : {}) };
  }).filter(r => r.price > 0).sort((a, b) => b.price - a.price);
}

export function sellItem(run: Run, memberId: string, key: string): string {
  const m = run.members.find(x => x.id === memberId);
  const row = m && sellOffers(run, memberId).find(r => r.key === key);
  if (!m || !row) throw Error("팔 수 없는 물건입니다.");
  if (row.locked) throw Error(row.locked);
  (m.state.sold ||= []).push(key);
  run.gold += row.price;
  autoEquip(m.state);
  const { who, rate } = sellRate(run);
  log(run, `${nameOf(m)}의 ${row.name}${row.detail ? ` (${row.detail})` : ""}을(를) 골드 ${row.price}에 팔았다 (흥정 ${nameOf(who)}, 값의 ${Math.round(rate * 100)}%).`, "shop");
  return `${row.name} 판매 · 골드 +${row.price}`;
}

// ---------------------------------------------------------------- company runesmith

export const isRunesmith = (m: Member) => m.state.species === "Dwarf" && (E.skillRanks(m.state).Runesmithing || 0) > 0 && E.learnedRunes(m.state).length > 0;
const runeOf = (no: number) => (CATALOG.RUNES as any[]).find(x => x.No === no);
const isMaster = (no: number) => runeOf(no)?.["종류"] === "마스터";
const hasAnvil = (run: Run) => run.members.some(m => ownedItems(m.state).some((r: any) => /Anvil of Doom/i.test(r.item?.english || r.name)));

/** Why this smith may not engrave this rune on that member's item ("" = allowed). */
export function runeBlock(run: Run, smithId: string, targetId: string, itemKey: string, no: number): string {
  const smith = run.members.find(m => m.id === smithId), target = run.members.find(m => m.id === targetId);
  if (!smith || !target) return "없는 단원입니다.";
  if (!isRunesmith(smith)) return "룬스미싱 기술과 룬 지식이 있는 드워프만 룬을 새길 수 있습니다.";
  if (!E.learnedRunes(smith.state).includes(no)) return "그 룬을 아직 배우지 않았습니다.";
  const forge = baseLevel(run, "forge");   // user 2026-12-12: a runesmith engraves only at the base's forge (events still engrave)
  if (!forge) return "본거지에 대장간이 있어야 룬스미스가 룬을 새길 수 있습니다.";
  if (isMaster(no) && forge < 2) return "마스터 룬은 2단계 대장간부터 새길 수 있습니다.";
  if ((run.runeJobs || []).length >= forge) return `화로 칸이 모두 찼습니다 (${forge}칸).`;
  if ((run.runeJobs || []).some(j => j.target === targetId && j.itemKey === itemKey)) return "그 장비는 이미 화로에 들어 있습니다.";
  const rune = runeOf(no);
  if (!rune || !Number(rune["필요 SL"])) return "연장 판정으로 새기는 룬이 아닙니다.";
  if (target !== smith && !smith.hero) {
    const need = config.rune.memberTrust[isMaster(no) ? "master" : "normal"];
    if (smith.trust < need) return `${nameOf(smith)}의 신뢰가 ${need} 이상이어야 남의 장비에 ${isMaster(no) ? "마스터 " : ""}룬을 새겨 줍니다 (지금 ${smith.trust}).`;
  }
  try { withRuneCap(run, target, itemKey, () => E.checkRuneItem(target.state, itemKey, rune)); } catch (e) { return (e as Error).message; }
  return "";
}
/** Runs a rules call with the item's masterwork trial result in force (four runes, or two master runes). */
function withRuneCap<T>(run: Run, target: Member, itemKey: string, f: () => T): T {
  const won = run.forgeTrials?.[`${target.id}|${itemKey}`];
  target.state.runeCaps = { ...(target.state.runeCaps || {}) };
  if (won === "four" || won === "twomaster") target.state.runeCaps[itemKey] = won; else delete target.state.runeCaps[itemKey];
  return f();
}
/** The masterwork trial at a level-3 forge (user 2026-12-12): the runesmith's Dexterity at -50; a win lets that item take
 *  four runes, or two master runes. One try per item, ever; engraving still takes its own tests. */
export function forgeTrial(run: Run, smithId: string, targetId: string, itemKey: string, mode: "four" | "twomaster"): string {
  const smith = run.members.find(m => m.id === smithId), target = run.members.find(m => m.id === targetId);
  if (!smith || !target) throw Error("없는 단원입니다.");
  if (baseLevel(run, "forge") < 3) throw Error("3단계 룬 대장간에서만 도전할 수 있습니다.");
  if (!isRunesmith(smith)) throw Error("룬스미스만 도전할 수 있습니다.");
  const k = `${targetId}|${itemKey}`, done = run.forgeTrials?.[k];
  if (done) throw Error(done === "failed" ? "이 장비는 이미 도전에 실패했습니다. 다시는 걸작이 될 수 없습니다." : "이 장비는 이미 걸작 도전에 성공했습니다.");
  const target_ = totalStat(smith.state, "Dex") + BASE().forge.trialMod, roll = d100(run), ok = roll <= 5 || (roll <= target_ && roll < 96);
  (run.forgeTrials ??= {})[k] = ok ? mode : "failed";
  const what = mode === "four" ? "룬 네 개" : "마스터 룬 두 개", item = ownedItems(target.state).find((r: any) => r.key === itemKey), nm = item?.item?.name || item?.name || "장비";
  log(run, `${nameOf(smith)}의 걸작 도전 (${nm}, ${what}) · 손재주 ${target_} · ${roll} → ${ok ? "성공" : "실패"}`, "rune");
  return `${nameOf(smith)} · 걸작 도전 ${ok ? "성공" : "실패"} (손재주 ${target_}, 굴림 ${roll}) · ${nm}${ok ? `에 ${what}를 새길 수 있다` : "은(는) 다시 도전할 수 없다"}`;
}

/** Forgotten rune lore: the party's runesmith learns a rune they lack — a master rune one time in four (config.rune.lore). */
function learnLostRune(run: Run, from: "lore" | "engineering" = "lore"): string {
  const L = config.rune[from], smiths = run.members.filter(m => isRunesmith(m));
  if (!smiths.length) return "룬을 읽을 룬스미스가 없다";
  const lacks = (m: Member, ids: number[]) => ids.filter(no => !E.learnedRunes(m.state).includes(no));
  const m = smiths.slice().sort((a, b) => lacks(b, [...L.normal, ...L.master]).length - lacks(a, [...L.normal, ...L.master]).length)[0];
  const wantMaster = next(run) < L.masterChance;
  let pool = lacks(m, wantMaster ? L.master : L.normal);
  if (!pool.length) pool = lacks(m, wantMaster ? L.normal : L.master);
  if (!pool.length) return from === "engineering" ? `${josa(nameOf(m), "은", "는")} 길드가 가르치는 공학 룬을 이미 다 안다` : `${josa(nameOf(m), "은", "는")} 이미 모든 룬을 안다`;
  const no = pool[Math.floor(next(run) * pool.length)], master = L.master.includes(no), firstMaster = master && !E.learnedRunes(m.state).some((x: number) => L.master.includes(x));
  m.state.runeRecipes = [...new Set([...(m.state.runeRecipes || []), no])];
  log(run, from === "engineering" ? `${josa(nameOf(m), "이", "가")} 기술자 길드에서 ${runeName(no)}을(를) 배웠다.` : `${josa(nameOf(m), "이", "가")} 잊혀진 ${runeName(no)}을(를) 되찾았다.`, "party");
  return `${nameOf(m)} · ${master ? "마스터 룬 " : ""}${runeName(no)} 습득${firstMaster ? " (이제 파멸 룬도 다룰 수 있다)" : ""}`;
}

/** Starts an engraving; the smith gives up their endeavour every turn until it is done or cancelled. */
export function startRuneJob(run: Run, smithId: string, targetId: string, itemKey: string, no: number) {
  const why = runeBlock(run, smithId, targetId, itemKey, no);
  if (why) throw Error(why);
  (run.runeJobs ||= []).push({ id: `rj${run.nextId++}`, smith: smithId, target: targetId, itemKey, rune: no, sl: 0, need: Number(runeOf(no)["필요 SL"]) });
}
/** An engraving on the Anvil of Doom (relic-anvil-3, user 2026-12-12): no extended test; the rule of three still holds
 *  (user: "4개 이상 금지" = three at most). Uses one of run.anvilRunes. Returns the chip, or throws why not. */
export function anvilEngrave(run: Run, smithId: string, targetId: string, itemKey: string, no: number): string {
  if (!(run.anvilRunes! > 0)) throw Error("파멸의 모루로 새길 기회가 남아 있지 않습니다.");
  const smith = run.members.find(m => m.id === smithId), target = run.members.find(m => m.id === targetId);
  if (!smith || !target) throw Error("없는 단원입니다.");
  if (!isRunesmith(smith)) throw Error("룬스미스만 모루 앞에 설 수 있습니다.");
  if (!E.learnedRunes(smith.state).includes(no)) throw Error("그 룬을 아직 배우지 않았습니다.");
  const rune = runeOf(no), now = target.state.runeItems?.[itemKey] || [];
  withRuneCap(run, target, itemKey, () => E.checkRuneItem(target.state, itemKey, rune));   // three runes at most (four after a masterwork trial), one master rune (two), the right kind of item
  (target.state.runeItems ||= {})[itemKey] = [...now, no];
  run.anvilRunes! -= 1; autoEquip(target.state);
  const name = rune["한글명"];
  log(run, `${josa(nameOf(smith), "이", "가")} 파멸의 모루에서 ${nameOf(target)}의 장비에 ${name}을(를) 새겼다.`, "rune");
  return `${nameOf(smith)} · 파멸의 모루로 ${nameOf(target)}의 장비에 ${name} (남은 기회 ${run.anvilRunes})`;
}
/** Stops one engraving (its id), or every engraving of that smith (their member id). */
export function cancelRuneJob(run: Run, key: string) { run.runeJobs = (run.runeJobs || []).filter(j => j.id !== key && j.smith !== key); }
const dropJob = (run: Run, job: RuneJob) => { run.runeJobs = (run.runeJobs || []).filter(j => j !== job); };

function runeWork(run: Run, m: Member, job: RuneJob): string {
  const target = run.members.find(x => x.id === job.target);
  if (!target) { dropJob(run, job); return `${nameOf(m)} · 룬 작업 대상이 떠나 작업을 접었다`; }
  const skill = skillValue(m.state, "Runesmithing"), mod = hasAnvil(run) ? config.rune.anvilBonus : 0;
  const name = runeOf(job.rune)["한글명"];
  // v54: one extended test per week; a turn is config.rune.testsPerTurn weeks
  let weeks = 0;
  for (; weeks < config.rune.testsPerTurn && job.sl < job.need; weeks++) {
    const t = E.runeTest4e(skill, d100(run), 0, mod);
    job.sl = Math.max(0, job.sl + t.sl);
  }
  if (job.sl < job.need) return `${nameOf(m)} · ${name} 각인 ${weeks}주 작업${mod ? " (파멸의 모루 +" + mod + ")" : ""} → 진행 ${job.sl}/${job.need}`;
  dropJob(run, job);
  try { withRuneCap(run, target, job.itemKey, () => E.attachRune(target.state, job.itemKey, job.rune, true)); } catch (e) { return `${nameOf(m)} · 각인 실패: ${(e as Error).message}`; }
  log(run, `${josa(nameOf(m), "이", "가")} ${nameOf(target)}의 장비에 ${name}을(를) 새겼다.`, "rune");
  return `${nameOf(m)} · ${nameOf(target)}의 장비에 ${name} 완성`;
}

// ---------------------------------------------------------------- quest companions

const CDEF: Record<string, any> = (COMP as any).companions;
export const companionDefs = CDEF;
export const companionConfig = COMP as any;
export const fighters = (run: Run) => run.members.filter(m => !m.support);
export const formalCount = (run: Run) => run.members.filter(m => !m.temp).length;

/** Bond in words, never the number (경계 · 협력 · 신뢰 · 깊은 신뢰). */
export function bondWord(n: number): string {
  let w = "";
  for (const [at, word] of (COMP as any).bond.words) if (n >= at) w = word;
  return w;
}

function companionState(run: Run, id: string): CompanionState {
  const all = (run.companions ||= {});
  return all[id] ||= { stage: "met", bond: grudgePair(run, id) ? (COMP as any).bond.startGrudge ?? 0 : (COMP as any).bond.start, keys: [] };
}

/** An elf hero with a dwarf companion, or a dwarf hero with an elf companion: the old grudge (user 2026-12-12) — the bond
 *  starts lower and alignment gains are scaled up so that the same share of fitting choices still reaches 100. */
function grudgePair(run: Run, id: string): boolean {
  const h = run.members.find(m => m.hero)?.state.species ?? run.heroState?.species ?? "", c = CDEF[id]?.species ?? "";
  const elf = (sp: string) => sp === "High Elf" || sp === "Wood Elf";
  return (elf(h) && c === "Dwarf") || (h === "Dwarf" && elf(c));
}

function companionCharacter(id: string): any {
  const d = CDEF[id];
  const s = randomCharacter({ species: d.species, careerId: d.careerId, name: d.name, gender: d.gender });
  if (d.art) s.profile = { ...(s.profile || {}), art: d.art };   // their own picture set (user 2026-12-12: Berin uses H2-f, the pistol stand)
  s.xp += d.xp || 0; s.xpEarned += d.xp || 0;
  autoSpend(null, s);
  if (d.level) s.level = d.level;   // a companion met mid-career (e.g. Leon, Merchant level 2)
  if (d.mount) s.mount = { ...d.mount, custom: true };   // a companion's own mount is theirs to keep
  for (const id of d.gear ?? []) giveGear(s, id);
  giveSignature(s, d); s.profile = { ...(s.profile || {}), signatureGiven: 1 };
  if (d.runes?.length) {   // a runesmith companion (Nio): the runes they know from the start, and the craft to use them
    s.runeRecipes = [...new Set([...(s.runeRecipes || []), ...d.runes])];
    for (let i = 0; i < 5 && !((E.skillRanks(s).Runesmithing || 0) > 0); i++) {
      const cost = E.advancementCost(R, s, "skill", "Runesmithing");
      if (cost == null) break;
      s.xp += cost; s.xpEarned += cost;
      try { E.buy(R, s, "skill", "Runesmithing"); } catch { break; }
    }
  }
  autoEquip(s);
  return s;
}

/** Re-balances fighters and supporters: at most config.partyMax fight, temporary companions step back first. */
function arrangeParty(run: Run) {
  let room = config.partyMax - run.members.filter(m => !m.temp).length;
  for (const m of run.members.filter(x => x.temp)) { m.support = room <= 0; if (room > 0) room--; }
}

/** A companion's alignment in this run: changed by the story (realign), else the one in companions.json. */
export const companionAlign = (run: Run, id: string): Align => (run.companions?.[id] as any)?.align ?? CDEF[id]?.align ?? { law: 0, good: 0 };
/** The story changes a companion's alignment for good (Nio: lawful evil -> lawful neutral, user 2026-12-13). */
function realign(run: Run, id: string, a?: Align): string[] {
  const d = CDEF[id]; if (!d || !a) return [];
  const c: any = companionState(run, id); c.align = { law: a.law, good: a.good };
  for (const m of run.members) if (m.companion === id) m.align = { ...c.align };
  const word = alignLabel(c.align, false);
  log(run, `${d.name}의 성향이 ${word}(으)로 바뀌었다.`, "party");
  return [`${d.name} · 성향이 ${word}(으)로 바뀌었다`];
}
function companionStep(run: Run, id: string, step: "meet" | "join" | "leave" | "accept" | "part" | "die" | "realign", force = false): string[] {
  const d = CDEF[id];
  if (!d) { run.warnings.push(`없는 동료: ${id}`); return []; }
  if ((step === "part" || step === "leave") && !run.companions?.[id]) return [];   // never met: nothing to part from
  if (run.companions?.[id]?.stage === "dead") return [];                          // the dead stay dead
  const c = companionState(run, id);
  const inParty = run.members.find(m => m.companion === id);
  if (step === "meet") return [`${josa(d.name, "을", "를")} 만났다`];
  if (step === "die") {   // a companion gives their life in the story (Eight Peaks: Garm stays behind, GPT 2026-12-12)
    if (inParty) { c.state = inParty.state; run.members = run.members.filter(m => m !== inParty); arrangeParty(run); }
    c.stage = "dead"; widow(run, id);
    run.fallen.push({ name: d.name, turn: run.turn, cause: "스스로 남아 길을 열었다" });
    log(run, `${josa(d.name, "이", "가")} 돌아오지 못했다.`, "death");
    return [`${d.name} · 돌아오지 못했다`];
  }
  if (step === "join") {
    if (inParty || c.stage === "parted") return [];
    // a companion we have hurt (bond under bond.refuseBelow, 5) keeps their distance. Fixed 2026-12-12: the bar was the second
    // bond word (20) while bonds now start at 10, so no story companion ever travelled with the company
    if (!force && c.stage !== "joined" && c.bond < ((COMP as any).bond.refuseBelow ?? 5)) return [`${josa(d.name, "은", "는")} 함께하지 않는다 (관계: ${bondWord(c.bond)})`];
    const state = c.state ?? companionCharacter(id);
    const m = addMember(run, state, false, { ...companionAlign(run, id) }, undefined);
    m.companion = id; m.temp = c.stage !== "joined";
    c.stage = c.stage === "joined" ? "joined" : "temp";
    arrangeParty(run);
    log(run, `${josa(d.name, "이", "가")} ${m.temp ? "이번 일에 함께한다" : "모험단에 돌아왔다"}.`, "party");
    return [`${d.name} ${m.temp ? "임시 동행" : "합류"}${m.support ? " (정원이 차서 뒤에서 지원)" : ""}`];
  }
  if (step === "leave") {
    if (!inParty || !inParty.temp) return [];
    c.state = inParty.state; c.stage = "away";
    run.members = run.members.filter(m => m !== inParty);
    arrangeParty(run);
    log(run, `${josa(d.name, "이", "가")} 자기 일로 돌아갔다.`, "party");
    return [`${josa(d.name, "이", "가")} 본업으로 돌아갔다`];
  }
  if (step === "accept") {
    if (formalCount(run) >= config.partyMax && !(inParty && !inParty.temp)) {
      if (!run.queue.includes("@swap:" + id)) run.queue.unshift("@swap:" + id);   // next: choose who makes room
      return [`정원이 찼다 — ${josa(d.name, "과", "와")} 교체할 동료를 고른다`];
    }
    c.stage = "joined"; delete run.flags[`benched-${id}`];
    if (inParty) inParty.temp = false;
    else { const m = addMember(run, c.state ?? companionCharacter(id), false, { ...companionAlign(run, id) }); m.companion = id; m.temp = false; }
    arrangeParty(run);
    log(run, `${josa(d.name, "이", "가")} 정식으로 모험단에 합류했다.`, "party");
    return [`${d.name} 정식 합류`];
  }
  // part: goes their own way for good
  if (inParty) { c.state = inParty.state; run.members = run.members.filter(m => m !== inParty); arrangeParty(run); }
  c.stage = "parted";
  log(run, `${josa(d.name, "과", "와")} 헤어졌다.`, "party");
  return [`${josa(d.name, "과", "와")} 각자의 길로`];
}

/** Temporary companions stay in their own region's story: moving away sends them back (they can meet us again there). */
function regionTemps(run: Run): string[] {
  const out: string[] = [];
  for (const m of [...run.members]) if (m.temp && m.companion && CDEF[m.companion]?.region && CDEF[m.companion].region !== run.region) out.push(...companionStep(run, m.companion, "leave"));
  return out;
}

/** A join offer that no longer applies: the companion already joined, parted, died, or the offer is already waiting. */
function offerSettled(run: Run, id: string): boolean {
  if (!id.startsWith("offer-")) return false;
  const st = run.companions?.[id.slice(6)]?.stage;
  return st === "joined" || st === "parted" || st === "dead" || run.queue.includes(id);
}
/** User 2026-12-10: a quest companion asks to join for good as soon as the bond reaches the joining bar
 *  (recruitInfo), whatever the story's own offer scene would wait for. Once per companion. */
function joinOffers(run: Run) {
  for (const [id, c] of Object.entries(run.companions || {}) as [string, CompanionState][]) {
    if (!["temp", "away", "met"].includes(c.stage) || run.flags[`offered-${id}`] || offerSettled(run, `offer-${id}`)) continue;
    if (CDEF[id]?.offerAfter && !run.flags[CDEF[id].offerAfter]) continue;   // Garm and Dorin ask only once Eight Peaks is retaken (user 2026-12-13)
    if (!EVENTS.some(e => e.id === `offer-${id}`) || !recruitInfo(run, id).ok) continue;
    run.flags[`offered-${id}`] = 1; run.queue.push(`offer-${id}`);
  }
}

/** A bond change tied to one concrete deed; the same deed never counts twice. */
/** Per companion: the most bond every scene can give (the best choice of each), and the scale that brings a perfect
 *  run to companions.json bond.perfect (user 2026-12-10: reaching 100 takes nearly every choice their way). */
const BOND_SCALE: Record<string, number> = (() => {
  const gains: Record<string, number> = {}, of = (fx: any): any[] => !fx ? [] : [...[fx.bond ?? []].flat(), ...of(fx.fight?.win?.fx), ...of(fx.fight?.lose?.fx)];
  const B0 = (COMP as any).bond, skip = (B0.sceneExclude ?? []).map((x: string) => new RegExp(x));
  for (const e of EVENTS as any[]) {
    if (skip.some((x: RegExp) => x.test(e.id))) continue;   // situational scenes are not on every run's path
    if ([e.req ?? []].flat().some((r: any) => typeof r === "string" && /^bond:\w+>=(\d+)$/.test(r) && Number(r.split(">=")[1]) >= (B0.perfect ?? 100))) continue;   // opens only past the scene target
    const best: Record<string, number> = {};
    for (const c of e.choices ?? []) for (const o of [c.ok, c.fail]) for (const b of of(o?.fx)) if (!b.raw) best[b.id] = Math.max(best[b.id] ?? 0, b.n ?? 0);
    for (const [id, n] of Object.entries(best)) gains[id] = (gains[id] ?? 0) + n;
  }
  const B = (COMP as any).bond, out: Record<string, number> = {};
  for (const [id, g] of Object.entries(gains)) out[id] = B.sceneScale === "raw" ? 1 : g > 0 ? ((B.perfect ?? 100) - B.start) / g : 1;   // raw (2026-12-12): alignment drives the bond, scenes add their own numbers
  return out;
})();
function bondChange(run: Run, id: string, n: number, key: string, why?: string, raw = false): string[] {
  const d = CDEF[id];
  if (!d || !n || !run.companions?.[id] || run.companions[id].stage === "dead") return [];   // only someone we have met (and who lives) hears of what we did
  const c = companionState(run, id);
  if (c.keys.includes(key)) return [];
  c.keys.push(key);
  const before = bondWord(c.bond);
  c.bond = clamp(c.bond + (n > 0 && !raw ? n * (BOND_SCALE[id] ?? 1) : n), 0, 100);
  const after = bondWord(c.bond);
  return [`${d.name} ${n > 0 ? "▲" : "▼"}${why ? ` · ${why}` : ""}${after !== before ? ` (${before} → ${after})` : ""}`];
}

// ---------------------------------------------------------------- growth

/**
 * Every member spends XP every turn on the career's main characteristics only (cheapest step
 * first; each step brings one random career talent) and steps up a career level when the tracker
 * is full. A career change waiting in the endeavour slot keeps its XP. There is no manual buying
 * (user 2026-12-10: the growth screen was removed).
 */
function autoGrowth(run: Run): string[] {
  const notes: string[] = [];
  for (const m of run.members) {
    const s = m.state, bought: string[] = [];
    // a career change waiting in the endeavour slot keeps its XP (it is paid at the next turn's endeavours)
    const keep = m.endeavour?.startsWith("career:") ? careerChangeCost(s, m.endeavour.slice(7)) : 0;
    for (let guard = 0; guard < 50; guard++) {
      const need = E.promotionNeed(s);
      if (need && s.tracker >= need && s.xp - keep >= 100 && s.level < E.maxLevel(R, s) && !promoteBlock(s)) {
        try { E.promote(s, R); ensureMount(s); bought.push(`승급 → ${careerLevelName(s)}`); continue; } catch { /* not allowed yet */ }
      }
      // the career's main characteristics only, the cheapest step first, each with one career talent (user 2026-12-10)
      const got = buyMainStat(s, s.xp - keep, () => next(run)); if (!got) break;
      bought.push(...got);
    }
    if (bought.length) notes.push(`${nameOf(m)} · 자동 성장: ${bought.join(", ")}`);
  }
  return notes;
}

/** Resources at a moment, to show what a choice changed ("이전 → 이후"). */
export function snapshot(run: Run) {
  return { gold: run.gold, rep: { ...run.rep }, doom: run.doom, fame: run.fame, xp: Object.fromEntries(run.members.map(m => [m.id, m.state.xp])) };
}

export function setEndeavour(run: Run, memberId: string, key: string) {
  const m = run.members.find(x => x.id === memberId);
  if (!m) throw Error("없는 단원입니다.");
  if (key.startsWith("career:")) {
    if (!careerOptions(m).some(c => c.id === key.slice(7))) throw Error("이 단원은 엔데버로 그 직업이 될 수 없습니다 (상위 직업은 전직 사건으로만).");
  } else if (key !== "auto" && !STATS.includes(key)) throw Error("없는 능력치입니다.");
  m.endeavour = key;
}

// ---------------------------------------------------------------- endings

function endingById(id: string): Ending {
  const e = ENDINGS.find(x => x.id === id);
  return e ? { id, title: e.title, text: e.text, bg: e.bg } : { id, title: id, text: "" };
}
function pickEnding(run: Run): Ending {
  const e = ENDINGS.find(x => !x.special && test(run, x.req)) ?? ENDINGS.find(x => x.id === "default");
  return { id: e.id, title: e.title, text: e.text, bg: e.bg };
}
/** The 20 years are up, or the player asked: the hero retires alive (user 2026-12-10: not a death). The ending still
 *  reads the company's deeds (savior / legend / grim / default); the length of the road is told in years. */
function retirement(run: Run): Ending {
  const e = pickEnding(run), years = Math.floor(run.turn * config.calendar.monthsPerTurn / 12);
  return { ...e, text: years === 20 ? e.text : e.text.replace("스무 해", `${years}년`), retired: true };
}
/** Takes the road again after a retirement (user 2026-12-10: "원한다면 계속 이어서 플레이"): no year limit from now on;
 *  the company retires when the player says so. Death and the end of the world still end it. */
export function keepGoing(run: Run) {
  if (!run.ended?.retired) throw Error("은퇴한 모험만 이어 갈 수 있습니다.");
  run.ended = null;
  run.endless = true;
  log(run, "은퇴를 미루고 다시 길에 오른다", "end");
}
/** Why the company cannot retire now ("" when it can): only after the 20 years, between story steps. */
export function retireBlock(run: Run): string {
  if (run.ended) return "모험이 끝났습니다.";
  if (!run.endless) return "스무 해를 채우면 은퇴할 수 있습니다.";
  return travelBlock(run);
}
export function retire(run: Run): Step {
  const why = retireBlock(run); if (why) throw Error(why);
  return finish(run, retirement(run));
}
/** The base's lines for the ending (data/base-epilogue.json, editable as table "epilogue"): each building's last level. */
export function baseEpilogue(run: Run): string[] {
  if (!baseUnlocked(run)) return [];
  const L = (EPI as any).lines, out = BASE_IDS.filter(id => baseLevel(run, id) > 0).map(id => L[id]?.[baseLevel(run, id) - 1]).filter(Boolean);
  return out.length ? out : [L.none];
}
function finish(run: Run, e: Ending): Step {
  run.ended = e;
  run.pending = null;
  log(run, `결말 · ${e.title}`, "end");
  return { kind: "ended", ending: e };
}

// ---------------------------------------------------------------- misc

function log(run: Run, text: string, kind: string) {
  run.log.push({ turn: run.turn, text, kind });
  if (run.log.length > 400) run.log.splice(0, run.log.length - 400);
}

export const save = (run: Run) => JSON.stringify(run);
export function load(json: string): Run {
  const run = JSON.parse(json);
  if (run?.v !== 1) throw Error("알 수 없는 저장 형식입니다.");
  migrate(run);
  for (const m of run.members || []) if (m.state && !m.state.equipSlots) try { autoEquip(m.state); } catch { /* keep the old gear list */ }   // equipment slots (2026-12-10)
  for (const m of run.members || []) if (m.state?.mutations?.length) recomputeMutations(m.state);   // mutation modifiers (2026-12-11)
  // Eight Peaks restructure (2026-12-12): Karaz main has four steps now. A save past step 3 without the siege won waits
  // for the siege (major-ep) instead of a step that no longer exists.
  if ((run.main?.karaz ?? 0) > 3 && !run.flags?.["k-main-complete"]) {
    run.main.karaz = 3;
    if (run.flags["angrund-enlisted"] && !run.flags["done-ep"]) run.flags["ep-siege-ready"] = 1;
  }
  for (const m of run.members || []) if (m.companion && m.state && CDEF[m.companion]?.gender && !m.state.profile?.gender) m.state.profile = { ...(m.state.profile || {}), gender: CDEF[m.companion].gender };   // genders (2026-12-10)
  for (const [cid, st] of [...(run.members || []).filter((m: any) => m.companion).map((m: any) => [m.companion, m.state]), ...Object.entries<any>(run.companions || {}).map(([id, c]) => [id, c.state])] as [string, any][])
  {
    if (st && CDEF[cid]?.runes?.length && CDEF[cid].runes.some((no: number) => !(st.runeRecipes || []).includes(no))) st.runeRecipes = [...new Set([...(st.runeRecipes || []), ...CDEF[cid].runes])];   // runes a companion knows from the start (added later: Nio 2026-12-13)
    if (st && CDEF[cid]?.signature && !st.profile?.signatureGiven) { giveSignature(st, CDEF[cid]); st.profile = { ...(st.profile || {}), signatureGiven: 1 }; }   // signature items (2026-12-13)
  }
  for (const st of [...(run.members || []).filter((m: any) => m.companion).map((m: any) => [m.companion, m.state]), ...Object.entries<any>(run.companions || {}).map(([id, c]) => [id, c.state])] as [string, any][])
    if (st[1] && CDEF[st[0]]?.art && st[1].profile?.art !== CDEF[st[0]].art) st[1].profile = { ...(st[1].profile || {}), art: CDEF[st[0]].art };   // picture sets (2026-12-12)
  for (const [id, c] of Object.entries<any>(run.companions || {})) if (c.state && CDEF[id]?.gender && !c.state.profile?.gender) c.state.profile = { ...(c.state.profile || {}), gender: CDEF[id].gender };
  if (run.ended && !run.ended.retired && !["death", "doom"].includes(run.ended.id) && run.members.some((m: Member) => m.hero)) run.ended.retired = true;   // a run that hit the 20 years before retirement existed
  return run;
}

/** Old records read with the integrated scenario's meaning (docs/story/WFRP_THREE_REGIONS_INTEGRATED.ko.md, 2026-12-09). */
const FLAG_ALIAS: Record<string, string> = {
  "kz-heirloom-returned": "k-heirloom-returned", "kz-heirloom-sold": "k-04-taken", "kz-dorin-duty-settled": "k-dorin-duty-settled",
  "kz-fallen-names": "k-fallen-returned", "kz-outpost-secured": "k-outpost-held", "kz-outpost-ruined": "k-outpost-lost",
  "kz-gate-held": "k-gate-held", "kz-main-complete": "k-main-complete", "kz-eight-peaks-won": "kg-complete",
};

/**
 * A save from before the integrated scenario keeps its characters, companions, bonds, gear and rewards; only
 * story positions and record names are read anew. Nothing is paid out again and nothing is taken back.
 */
function migrate(run: Run) {
  if ((run as any).story >= 2) return;
  (run as any).story = 2;
  const old = Object.keys(run.seen ?? {}).some(k => /^(ul-|kz-|kd-|kg-|ph-0|no-0)/.test(k));
  if (!old) return;
  for (const [a, b] of Object.entries(FLAG_ALIAS)) if (run.flags[a] && !run.flags[b]) run.flags[b] = run.flags[a];
  // old personal events seen: their new counterparts are not replayed
  for (const [a, b] of [["kd-d", "p-do"], ["kg-g", "p-ga"]]) for (const n of [1, 2, 3])
    if (run.seen[a + n] != null) { run.seen[b + n] ??= run.seen[a + n]; run.flags[`${b}${n}-done`] = 1; }
  const M = (run.main ||= {});
  // Ulthuan: the old 27 steps were six parts (1-4, 5-7, 8-12, 13-18, 19-23, 24-27); a finished part is a finished new scenario
  if (M.ulthuan) M.ulthuan = 4 * [4, 7, 12, 18, 23, 27].filter(e => M.ulthuan >= e).length;
  // Karaz kept its 24 steps; the old five-step Empire sample is replaced by the new 24-step story
  if (M.empire && M.empire <= 5 && !run.flags["done-ph"] && !run.flags["done-norsca"]) M.empire = 0;
  if (M.ulthuan >= 24) run.flags["u-main-complete"] = 1;
  // a pending or queued event that no longer exists is dropped (its turn already passed)
  run.queue = (run.queue ?? []).filter(id => id.startsWith("@") || EV_BY.has(id));
  if (run.pending?.kind === "event" && !EV_BY.has(run.pending.ev.id) && !run.pending.ev.id.startsWith("@")) run.pending = null as any;
  run.nextMain = Math.min(run.nextMain ?? 0, run.turn + 1);
  log(run, "이야기가 새 통합 시나리오로 이어진다. 지금까지의 동료·성장·소지품·완료 기록은 그대로다.", "main");
}

// ---------------------------------------------------------------- equipment sheet (user 2026-12-10)

export interface GearRow { key: string; name: string; runes: string[]; group: string; reach: string; damage: string; ap: number; locations: string; qualities: string; enc: string; slots: string[]; untrained?: string; cursed?: string }
/** Ranged weapon groups a character can shoot, read from the battle profile the rules engine builds — the same rule the
 *  battle applies (battle/ranks cannotShoot): Ranged is an advanced skill; crossbows and thrown weapons need no training. */
export function rangedTraining(s: any): (row: any) => boolean {
  let a: any; try { a = C.fromBuilder(R, s, ownedItems(s)); } catch { return () => true; }
  return row => { if (!slotsFor(row).includes("ranged")) return true; const g = rangedGroup(row);
    return !g || ["Crossbow", "Throwing", "Blackpowder", "Engineering"].includes(g) ||   // guns: no Ranged (Blackpowder) needed (user 2026-12-14)
      (a.skills?.[`Ranged (${g})`] ?? 0) > (a.stats?.BS ?? 0); };
}
setRangedCheck(rangedTraining);
const RANGED_KO: Record<string, string> = { Bow: "활", Blackpowder: "화약", Sling: "투석", Engineering: "공학", Explosives: "폭발물", Entangling: "얽기" };
const gf = (r: any, k: string) => String(r.item?.fields?.[k] ?? "").trim();
/** The character sheet above the equipment (user 2026-12-10: talents and specs together with the gear): characteristics,
 *  derived values, trained skills and learned talents as the battle profile has them (what a fight actually uses), with the
 *  Korean summary of each talent and its battle effect where the engine implements one. */
export interface SheetTalent { key: string; name: string; rank: number; max: number; summary: string; battle: string }
export function characterSheet(m: Member) {
  const s = m.state, d = E.derived(s);
  let a: any = {}; try { a = C.fromBuilder(R, s, ownedItems(s)); } catch { /* an odd save: the sheet shows what it can */ }
  const TI = (I18N as any).talentInfo || {}, EFF = (D as any).TALENT_EFFECTS || {};
  const stats: { key: string; name: string; base: number; total: number }[] = E.STATS.map((k: string) => ({ key: k, name: statName(k), base: baseStat(s, k), total: totalStat(s, k) }));
  const skills = Object.entries<number>(a.skills || {}).map(([k, v]) => ({ key: k, name: skillName(k), value: v })).sort((x, y) => y.value - x.value);
  const talents: SheetTalent[] = Object.entries<number>(a.talents || {}).filter(([, n]) => n > 0).map(([k, n]) => {
    let max = 0; try { max = E.talentLimit(E.talentInfo(R, k), s); } catch { /* unknown talent */ }
    return { key: k, name: talentName(k), rank: n, max: Math.max(max, n), summary: TI[k]?.summary ?? "", battle: EFF[k] ?? "" };
  }).sort((x, y) => Number(!!y.battle) - Number(!!x.battle) || x.name.localeCompare(y.name, "ko"));
  const spells = (a.spells || []).map((sp: any) => sp.koName ?? sp.name);
  const mutations: { name: string; text: string; visible: boolean; physical: boolean; battle: string }[] = (s.mutations || []).map((r: any) => { const d0 = mutationDef(r.id), ex = r.extra ? mutationDef(r.extra) : null;
    return { name: d0?.name_ko ?? r.id, text: [d0?.text_ko, ex ? `${ex.name_ko}: ${ex.text_ko}` : ""].filter(Boolean).join(" · "), visible: !!d0?.visible, physical: !!d0?.table.endsWith("physical"), battle: d0?.battle ?? "" }; });
  return { stats, skills, talents, spells, wounds: d.wounds, movement: d.movement, fate: fateOf(s), fortune: d.fortune, corruption: s.corruption || 0, corruptionCap: corruptionCap(s), mutations, xp: s.xp, xpEarned: s.xpEarned, mount: s.mount?.mounted ? s.mount.name : "" };
}
/** An owned item as one line of the sheet. */
export function gearRow(r: any): GearRow {
  const core = gf(r, "핵심 수치"), sub = gf(r, "하위분류");
  const loc = [/Head|머리/i.test(core) && "머리", /Body|몸통/i.test(core) && "몸통", /Arms|팔/i.test(core) && "팔", /Legs|다리/i.test(core) && "다리"].filter(Boolean).join("·");
  const GROUP: Record<string, string> = { BASIC: "기본", "TWO-HANDED": "양손", "TWO HANDED": "양손", BRAWLING: "격투", POLEARM: "장병기", FENCING: "펜싱", PARRY: "막기", FLAIL: "도리깨", CAVALRY: "기병", BOW: "활", CROSSBOW: "쇠뇌", BLACKPOWDER: "화약", ENGINEERING: "공학", SLING: "투석", THROWING: "투척", ENTANGLING: "얽기", EXPLOSIVES: "폭발물" };
  const g = sub.split("/")[1]?.trim().toUpperCase() || "";
  return {
    key: r.key, name: r.item?.name ?? r.name, runes: (r.runes || []).map((x: any) => x["한글명"] || `룬 ${x.No}`),
    group: GROUP[g] || (sub.split("/")[1] || sub || "-"),
    reach: (core.match(/Range\s+([^,]+)/i)?.[1] ? `사거리 ${core.match(/Range\s+([^,]+)/i)![1]}` : core.match(/Reach\s+([^,]+)/i)?.[1] ? ({ "Personal": "몸", "Very Short": "아주 짧음", "Short": "짧음", "Average": "보통", "Long": "긺", "Very Long": "아주 긺", "Massive": "거대" } as any)[core.match(/Reach\s+([^,]+)/i)![1].trim()] ?? core.match(/Reach\s+([^,]+)/i)![1] : "-"),
    damage: (core.match(/(?:Damage|피해)\s*[:：]?\s*([^,]+)/i)?.[1] || "-").replace(/SB/g, "근력B").trim(),
    ap: Number(core.match(/AP\s*[:+]?\s*(\d+)/i)?.[1] || 0), locations: loc,
    qualities: (gf(r, "품질/특성") || "-").replace(/^-$/, "-"), enc: gf(r, "Enc/운반") || "-", slots: slotsFor(r),
  };
}
/** Formal members (not a quest companion along for one quest) share one inventory (user 2026-12-10). */
const sharesGear = (m: Member) => !m.temp;
export interface PoolRow extends GearRow { owner: string; ownerName: string; inSlot: string }
/** The member's sheet: what is in each slot, whether the player fixed it, the items that can go in a slot (the
 *  company's shared inventory for a formal member: everyone's items, marked with who carries them) and the carried gear. */
export function gearSheet(m: Member, run?: Run) {
  const s = m.state; autoEquip(s);
  const rows = (ownedItems(s) as any[]).filter(r => r.item);
  const slot: Record<string, GearRow | null> = {};
  const shoot = rangedTraining(s), mark = (r: any, st: any = s): GearRow => { const g = gearRow(r); if (!shoot(r)) g.untrained = `훈련 필요 · 원거리(${RANGED_KO[rangedGroup(r)] ?? rangedGroup(r)})`; const c = st.cursed?.[r.key]; if (c) g.cursed = `${POWER_KO[c.power] ?? c.power}의 저주`; return g; };
  for (const k of EQUIP_SLOTS) { const key = s.equipSlots?.[k]; const r = key && rows.find(x => x.key === key); slot[k] = r ? mark(r) : null; }
  const lock = { ...(s.equipLock || {}) } as Record<string, string>;
  const holders = run && sharesGear(m) ? run.members.filter(sharesGear) : [m];
  const pool: PoolRow[] = [];
  for (const h of holders) {
    autoEquip(h.state);
    const slots = Object.entries(h.state.equipSlots || {}) as [string, string | null][];
    for (const r of (ownedItems(h.state) as any[]).filter(r => r.item)) {
      const inSlot = slots.find(([, v]) => v === r.key)?.[0] ?? "";
      pool.push({ ...mark(r, h.state), owner: h.id, ownerName: nameOf(h), inSlot });   // "훈련 필요" is for the member whose sheet this is
    }
  }
  return { slot, lock, pool, shared: holders.length > 1, carried: pool.filter(r => !r.inSlot), tb: Math.floor(totalStat(s, "T") / 10) };
}
/** Puts an item in a slot. `value` is "auto", "none", an own item key, or "owner|key" for an item a formal companion
 *  carries: it moves into this member's pack first (taken out of the other's slot if it was worn). */
export function setEquip(run: Run, memberId: string, slot: string, value: string) {
  const m = run.members.find(x => x.id === memberId); if (!m) throw Error("단원을 찾을 수 없습니다.");
  const [owner, key] = value.includes("|") ? value.split("|") : [m.id, value];
  if (owner !== m.id && key) {
    const from = run.members.find(x => x.id === owner);
    if (!from || !sharesGear(from) || !sharesGear(m)) throw Error("정식 동료끼리만 물건을 나눠 씁니다.");
    const moved = transferItem(from.state, m.state, key);
    if (from.state.cursed?.[key]) { (m.state.cursed ||= {})[moved] = from.state.cursed[key]; delete from.state.cursed[key]; }   // the curse goes with the thing
    log(run, `${nameOf(from)} → ${nameOf(m)} · 물건 건넴`, "party");
    setEquipSlot(m.state, slot, moved); return;
  }
  setEquipSlot(m.state, slot, key);
}
