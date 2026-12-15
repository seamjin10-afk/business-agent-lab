// Darkest Dungeon style rank combat on top of the ported WFRP engine.
//
// Each side stands in 4 ranks (1 = front). One actor per rank; an actor with the
// Swarm trait is one engine participant drawn as a crowd. Rank rules decide WHO may
// act on WHOM; the engine still rolls the dice, applies damage, criticals and
// conditions. Right before an engine call the two participants are placed on the
// engine grid at a distance that satisfies its reach / range checks ("projection"),
// everyone else is parked out of the way, and the formation is restored afterwards.
import { C, D, E } from "../rules/engine.js";

export const RANKS = 4;
export type Side = "allies" | "enemies";

export type ActionKind = "attack" | "cast" | "channel" | "skill" | "charge" | "retreat" | "guard" | "defend" | "swap" | "reload";

export interface RankAction {
  kind: ActionKind;
  label: string;
  weaponId?: string;
  spellId?: string;
  /** engine action for an active skill (technique, disarm, breath, …) */
  action?: string;
  techniqueId?: string;
  /** a called shot (user 2026-12-10): "head" (with a Pummel weapon: a stun attempt) or "weak" (the least armoured spot) */
  called?: "head" | "weak";
  /** ranks the user may stand in */
  from: number[];
  /** enemy ranks it can reach (empty for self/ally actions) */
  to: number[];
}

/** The formation: actor ids per side, front first. Large and bigger monsters are 2 ranks wide. */
export interface Formation {
  allies: string[]; enemies: string[]; width: Record<string, number>;
  /** ally id → guardian id: attacks on the ally go to the guardian until the guardian's next turn */
  guard: Record<string, string>;
  /** a Shieldsman push waiting for the player's yes/no */
  pendingPush?: { attacker: string; target: string } | null;
  /** actor id → round of its last breath (user 2026-12-10: a dragon breathes every second round, else it fights in melee) */
  breathAt?: Record<string, number>;
}

const ALL = [1, 2, 3, 4];
const MELEE_TARGETS = [1, 2];

/** Which ranks a weapon may be used from (user rules, 2026-11). */
export function weaponRanks(w: any): { from: number[]; to: number[]; label: string } {
  if (!w.ranged) {
    const short = ["Personal", "Very Short", "Short"].includes(w.reach);
    return short
      ? { from: [1], to: MELEE_TARGETS, label: "근접(짧음)" }
      : { from: [1, 2], to: MELEE_TARGETS, label: w.group === "Polearm" ? "근접(창)" : "근접" };
  }
  // Pistols and thrown weapons are short ranged; bows, crossbows, guns, slings long ranged.
  // the Pistol quality decides (드워프 피스톨, 드레이크파이어 피스톨, 석궁 권총 … all carry it); names are a fallback
  const pistol = !!w.qualities?.Pistol || /pistol|권총|피스톨/i.test(String(w.name) + " " + String(w.english ?? "")) || w.group === "Throwing";
  return pistol
    ? { from: [1, 2, 3], to: ALL, label: "단거리 사격" }
    : { from: [2, 3, 4], to: ALL, label: "사격" };
}

export function makeFormation(b: any): Formation {
  const width: Record<string, number> = {};
  // A Swarm is one rank however big the crowd; other Large+ creatures take two. A rider stays one
  // rank on a horse or a dragon; the mount takes no rank of its own and stands with its rider.
  for (const a of b.actors) width[a.id] = a.isMount ? 0 : C.footprint(a) > 1 && !C.trait(a, "Swarm") && !a.mountId ? 2 : 1;
  const side = (team: Side) => {
    const ids: string[] = [];
    let used = 0;
    for (const a of b.actors.filter((x: any) => x.team === team && !x.isMount)) {
      if (used + width[a.id] > RANKS) continue;
      ids.push(a.id);
      used += width[a.id];
    }
    return ids;
  };
  // a boss that holds the rear (Skarsnik) starts behind its troops
  const f0 = { allies: side("allies"), enemies: side("enemies") };
  const rearLast = (ids: string[]) => [...ids.filter(id => !b.actors.find((a: any) => a.id === id)?.boss?.holdBack), ...ids.filter(id => b.actors.find((a: any) => a.id === id)?.boss?.holdBack)];
  const f: Formation = { allies: f0.allies, enemies: rearLast(f0.enemies), width, guard: {} };
  pairMounts(b, f);
  return f;
}

/** Each mount goes right in front of its rider with width 0: same rank, never a target of its own. */
function pairMounts(b: any, f: Formation) {
  for (const s of ["allies", "enemies"] as Side[]) {
    const loose = (id: string) => !!actor(b, id)?.isMount && !!f.width[id];   // a riderless mount stands on its own
    const ids = f[s].filter(id => !actor(b, id)?.isMount || loose(id));
    const out: string[] = [];
    for (const id of ids) {
      const m = actor(b, actor(b, id)?.mountId ?? "");
      if (m && m.team === actor(b, id).team && !loose(m.id)) out.push(m.id);
      out.push(id);
    }
    f[s] = out;
  }
}

export function sideOf(f: Formation, id: string): Side { return f.allies.includes(id) ? "allies" : "enemies"; }
/** First (front-most) rank the unit stands in. */
export function rankOf(f: Formation, id: string): number {
  const side = f[sideOf(f, id)];
  let r = 1;
  for (const x of side) { if (x === id) return r; r += f.width[x] ?? 1; }
  return 0;
}
/** Every rank the unit covers (two for a large monster). */
export function ranksOf(f: Formation, id: string): number[] {
  const r = rankOf(f, id);
  // a mount (width 0, placed right before its rider) acts from its rider's rank (2026-12-10: mounts could do nothing)
  return Array.from({ length: Math.max(1, f.width[id] ?? 1) }, (_, i) => r + i);
}
const overlaps = (a: number[], b: number[]) => a.some(x => b.includes(x));
const actor = (b: any, id: string) => b.actors.find((a: any) => a.id === id);

/** Conscious actors move forward over the fallen; fallen ones go to the back, in order. */
export function compact(b: any, f: Formation) {
  for (const s of ["allies", "enemies"] as Side[]) {
    const standing = (id: string) => { const a = actor(b, id); return C.conscious(a) && !a.escaped; };
    // a mount whose rider is down or gone fights on as a unit of its own: it takes ranks and can be attacked
    for (const id of f[s]) { const m = actor(b, id); if (!m?.isMount || f.width[id] || !standing(id)) continue;
      const rider = b.actors.find((x: any) => x.mountId === id); if (rider && standing(rider.id)) continue;
      f.width[id] = C.footprint(m) > 1 && !C.trait(m, "Swarm") ? 2 : 1; }
    const up = f[s].filter(standing);
    const down = f[s].filter(id => !standing(id));
    const rear = (id: string) => { const a = actor(b, id); return !!(a.boss?.holdBack || a.bossRetreat); };
    f[s] = [...up.filter(id => !rear(id)), ...up.filter(rear), ...down];
  }
  pairMounts(b, f);
}

/** The line as places: a mount drawn with its rider (width 0, right before them) shares the rider's place. */
export function standGroups(f: Formation, side: Side): string[][] {
  const out: string[][] = []; let cur: string[] = [];
  for (const id of f[side]) { cur.push(id); if (f.width[id]) { out.push(cur); cur = []; } }
  if (cur.length) out.push(cur);
  return out;
}
/** The place of an actor (a mount drawn with its rider is found at the rider's place). */
function groupOf(b: any, f: Formation, g: string[][], id: string): number {
  const a = actor(b, id), who = a?.isMount && !f.width[id] && a.riderId ? a.riderId : id;
  return g.findIndex(x => x.includes(who));
}

/** Living enemies of `a` standing in the given ranks. */
function targetsIn(b: any, f: Formation, a: any, ranks: number[]) {
  const foes = f[a.team === "allies" ? "enemies" : "allies"];
  return foes.filter(id => f.width[id] !== 0 && overlaps(ranksOf(f, id), ranks) && C.active(actor(b, id)));   // a mount is never a target of its own
}

export function actionsFor(b: any, f: Formation, a: any): RankAction[] {
  const out: RankAction[] = [];
  const seen = new Set<string>();
  const armed = a.weapons.some((w: any) => !/맨손|unarmed/i.test(w.name));
  for (const w of a.weapons) {
    if (w.freeOnly || w.dropped || w.broken) continue;
    if (armed && /맨손|unarmed/i.test(w.name)) continue; // bare hands only when there is nothing else
    if (cannotShoot(a, w)) continue; // the engine refuses untrained ranged weapons
    const r = weaponRanks(w);
    const key = r.label + w.name;
    if (seen.has(key)) continue;
    seen.add(key);
    if (w.ranged && w.loaded === false) out.push({ kind: "reload", label: `재장전 · ${w.name}`, weaponId: w.id, from: ALL, to: [] });
    else {
      out.push({ kind: "attack", label: `${w.name} · ${r.label}`, weaponId: w.id, from: r.from, to: r.to });
      // called shots (engine: −2 SL, none for Deadeye Shot or a Pummel head strike with Strike to Stun): the head — a stun
      // attempt with a Pummel weapon, so Strike to Stun and Iron Jaw come into play — or the target's weakest armour
      if (!/맨손|unarmed/i.test(w.name) && !w.natural && (w.ranged || w === bestMelee(a))) {
        out.push({ kind: "attack", called: "head", label: `${w.name} · ${!w.ranged && w.qualities?.Pummel ? "기절시키기 (머리)" : "머리 노리기"}`, weaponId: w.id, from: r.from, to: r.to });
        if (!w.ranged) out.push({ kind: "attack", called: "weak", label: `${w.name} · 빈틈 노리기`, weaponId: w.id, from: r.from, to: r.to });
      }
    }
  }
  for (const sp of a.spells || []) {
    if (isPushSpell(sp)) { // AoE around the caster: reaches the enemy front from ranks 1-2
      out.push({ kind: "cast", label: `주문 · ${sp.koName ?? sp.name} (밀쳐내기)`, spellId: sp.id, from: [1, 2], to: [] });
      continue;
    }
    if (!/\d|yard|Willpower|Touch/i.test(sp.range || "") || /^You$/i.test(sp.range || "")) continue; // skip self/utility
    const touch = /touch/i.test(sp.range);
    // Casting is not limited by rank: being hit in the front line only matters if it breaks
    // concentration, which the engine resolves. Touch spells still need the foe in reach.
    out.push({ kind: "cast", label: `주문 · ${sp.koName ?? sp.name}`, spellId: sp.id, from: touch ? [1, 2] : ALL, to: touch ? MELEE_TARGETS : ALL });
    if (canChannel(a) && Number(sp.cn) > 0) out.push({ kind: "channel", label: `집중 · ${sp.koName ?? sp.name}`, spellId: sp.id, from: ALL, to: [] });
  }
  out.push(...activeSkills(a));
  // Darkest Dungeon style loadout: only the equipped special skills / spells are offered.
  if (Array.isArray(a.loadout)) for (let i = out.length - 1; i >= 0; i--) if (isLoadoutSkill(out[i]) && !a.loadout.includes(skillKey(out[i]))) out.splice(i, 1);
  const melee = out.find(x => x.kind === "attack" && x.weaponId && !a.weapons.find((w: any) => w.id === x.weaponId)?.ranged);
  if (melee) {
    // WFRP Charge: run in from the back ranks and strike; the charger then takes rank 1.
    out.push({ kind: "charge", label: "돌격", weaponId: melee.weaponId, from: [2, 3], to: MELEE_TARGETS });
  }
  // WFRP Disengage: step out of melee to the rank behind.
  out.push({ kind: "retreat", label: "교전 이탈 (뒤로)", from: [1], to: [] });
  out.push({ kind: "guard", label: "보호 (옆 아군)", from: ALL, to: [] });
  // No generic shove: the v54 workshop has none. Pushing comes from the Push spell and the
  // Shieldsman talent (see perform()).
  out.push({ kind: "swap", label: "자리 바꾸기", from: ALL, to: [] });
  out.push({ kind: "defend", label: "방어 태세", from: ALL, to: [] });
  return out;
}

/**
 * Mirrors the engine's ranged rule: without the weapon group's Ranged specialisation a
 * character cannot shoot it at all, except crossbows and throwing weapons (−1 SL instead).
 */
function cannotShoot(a: any, w: any): boolean {
  if (!w.ranged || a.npc || ["Crossbow", "Throwing", "Blackpowder", "Engineering"].includes(w.group)) return false;   // anyone may fire a gun (user 2026-12-14)
  const trained = a.skills?.[`Ranged (${w.group})`];
  return !(trained > a.stats.BS);
}

/** Enemy ids this action can hit right now (rank of the user and of the targets checked). */
/** The melee weapon a fighter leads with (highest damage, bare hands last). */
function bestMelee(a: any) {
  return [...a.weapons].filter((w: any) => !w.ranged && !w.freeOnly && !w.dropped && !/맨손|unarmed/i.test(w.name)).sort((x: any, y: any) => (y.damage ?? 0) - (x.damage ?? 0))[0];
}
/** The hit location with the least armour on a target (head first on a tie). */
function weakSpot(t: any): string {
  const locs = ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"], ap = (l: string) => t.armour?.[l] ?? 0;
  return locs.reduce((best, l) => (ap(l) < ap(best) ? l : best), "head");
}
/** Furious Assault is open right after a melee hit while momentum (or the move) and the extra attack are left. */
const furiousOpen = (b: any, a: any) => !!a.furiousAvailable && !a.furiousUsed && !a.extraAttackUsed && (a.advantage > 0 || !a.moveUsed) && C.active(actor(b, a.furiousAvailable));
export function legalTargets(b: any, f: Formation, a: any, act: RankAction): string[] {
  if (act.kind === "skill" && act.action === "furious") return furiousOpen(b, a) ? [a.furiousAvailable] : [];
  if (!overlaps(ranksOf(f, a.id), act.from) || !act.to.length) return [];
  if (a.actionUsed) return [];
  return targetsIn(b, f, a, act.to);
}

export function usable(b: any, f: Formation, a: any, act: RankAction): boolean {
  if (act.kind === "skill" && act.action === "furious") return furiousOpen(b, a);   // after the action, not instead of it
  if (a.actionUsed || !overlaps(ranksOf(f, a.id), act.from)) return false;
  // a breath weapon needs a round to fill again: once in two rounds (user 2026-12-10)
  if (act.kind === "skill" && act.action === "breath" && f.breathAt?.[a.id] !== undefined && b.round - f.breathAt[a.id] < 2) return false;
  // bite and tail are extra attacks: they need momentum and an unused extra attack (engine rule)
  if (act.kind === "skill" && (act.action === "bite" || act.action === "tail") && (!a.advantage || a.extraAttackUsed)) return false;
  if ((act.kind === "cast" || act.kind === "channel") && !canCastNow(a, act.spellId)) return false;
  if (act.kind === "cast" && !act.to.length) return true; // Push: no single target
  if (act.kind === "defend" || act.kind === "channel" || act.kind === "reload" || (act.kind === "skill" && !act.to.length)) return true;
  if (act.kind === "swap" || act.kind === "guard") return standGroups(f, a.team as Side).length > 1;
  if (act.kind === "retreat") return rankOf(f, a.id) < f[a.team as Side].length && !a.moveUsed;
  return legalTargets(b, f, a, act).length > 0;
}

// ------------------------------------------------------------------ active skills

// Sword dances that strike a foe; the rest are stances on the dancer (engine: perform()).
const TARGETED_DANCES = ["phoenix", "hawk", "water", "final"];

/**
 * Active commands from the v54 workshop's command list (actionGroups) that depend on a
 * talent, trait, rune or sword dance. Plain attack / defend stay as their own buttons.
 */
function activeSkills(a: any): RankAction[] {
  const out: RankAction[] = [];
  const melee = [...a.weapons].filter((w: any) => !w.ranged && !w.freeOnly && !/맨손|unarmed/i.test(w.name))
    .sort((x: any, y: any) => (y.damage ?? 0) - (x.damage ?? 0))[0] ?? a.weapons.find((w: any) => !w.ranged);
  const meleeRanks = melee ? weaponRanks(melee).from : [1];
  const add = (action: string, label: string, mode: "melee" | "ranged" | "self", extra: Partial<RankAction> = {}) =>
    out.push({ kind: "skill", action, label, from: mode === "melee" ? meleeRanks : ALL, to: mode === "melee" ? MELEE_TARGETS : mode === "ranged" ? ALL : [], weaponId: mode === "melee" ? melee?.id : undefined, ...extra });

  const dancer = C.swordDanceWeapon(a);
  for (const id of a.techniques || []) {
    const t = E.SWORD_TECHNIQUES.find((x: any) => x.id === id);
    if (!t || !dancer) continue;
    // Phoenix's Flight is a leaping strike the engine forbids while engaged: rank 2 only.
    const hits = TARGETED_DANCES.includes(id), r = id === "phoenix" ? [2] : weaponRanks(dancer).from;
    out.push({ kind: "skill", action: "technique", techniqueId: id, label: `검무 · ${t.name}`, weaponId: dancer.id, from: r, to: hits ? MELEE_TARGETS : [] });
  }
  for (const [id, talent] of [["disarm", "Disarm"], ["feint", "Feint"], ["beat", "Beat Blade"]]) if (C.talent(a, talent)) add(id, actionName(id), "melee");
  // Furious Assault (4e): after a melee hit, momentum (or the unspent move) buys one more blow at the same foe — an extra
  // attack after the action, so it is offered once the attack has landed (user 2026-12-10: the talent never fired)
  if (C.talent(a, "Furious Assault")) add("furious", "맹렬한 공격", "melee");
  for (const [id, t] of [["distract", "Distract"], ["frenzy", "Frenzy"]]) if (C.talent(a, t) || C.trait(a, t)) add(id, actionName(id), "self");
  if (C.trait(a, "Bite")) add("bite", actionName("bite"), "melee", { from: [1, 2] });
  if (C.trait(a, "Tail")) add("tail", actionName("tail"), "melee", { from: [1, 2] });
  if (C.trait(a, "Breath")) add("breath", actionName("breath"), "melee", { from: [1, 2] });
  const rune = (n: number, min = 1) => a.weapons.find((w: any) => (C.rune(a, n, w) || 0) >= min);
  if (rune(13)) add("throw-rune", actionName("throw-rune"), "ranged", { weaponId: rune(13).id });
  if (rune(5, 2)) add("rune-fire", actionName("rune-fire"), "ranged", { weaponId: rune(5, 2).id });
  if (rune(65)) add("immolate", actionName("immolate"), "self", { weaponId: rune(65).id });
  if (a.doomRunes?.length) add("doom", actionName("doom"), "self");
  return out;
}

// ------------------------------------------------------------------ engine projection

/** Puts actors on the engine grid so a rank-legal action also passes the engine's own checks. */
function project(b: any, a: any, t: any, kind: ActionKind, ranged: boolean, f: Formation, leap = false) {
  const saved = b.actors.map((x: any) => ({ id: x.id, x: x.x, y: x.y }));
  let ally = 0, enemy = 0;
  for (const x of b.actors) { // park everyone far apart and out of reach
    if (x.team === "allies") { x.x = 0; x.y = Math.min(b.config.height - 1, ally++ * 3); }
    else { x.x = b.config.width - 1; x.y = Math.min(b.config.height - 1, enemy++ * 3); }
  }
  const gap = ranged ? Math.min(8, 2 * (rankOf(f, a.id) + rankOf(f, t.id) - 1)) : leap ? 3 : 1;
  a.x = 6; a.y = 6;
  // Leave `gap` cells between the attacker's far edge and the target (big creatures cover several).
  t.x = Math.min(b.config.width - C.footprint(t), a.x + C.footprint(a) - 1 + gap); t.y = 6;
  return () => { for (const s of saved) { const x = actor(b, s.id); x.x = s.x; x.y = s.y; } };
}

/**
 * Executes a rank action for the current actor and ends their turn.
 * Returns an error message when the engine refuses (the turn is NOT ended then).
 */
export function perform(b: any, f: Formation, a: any, act: RankAction, targetId?: string, opts: { fortune?: boolean; shieldPush?: "auto" | "ask"; targets?: string[] } = {}): string | null {
  // A refused engine call restores the battle from a backup, which replaces the actor
  // objects; always work on the live ones.
  a = actor(b, a.id);
  if (C.current(b)?.id !== a?.id) return "현재 차례가 아닙니다.";
  // Fast Shot phase at the start of the round (4th edition: any loaded ranged weapon): only a ranged attack is a fast
  // shot; any other choice lets the moment pass and the actor acts in their normal turn later.
  if (C.fastShotPhase(b, a)) {
    const fw = act.kind === "attack" && act.weaponId ? a.weapons.find((x: any) => x.id === act.weaponId) : null;
    if (!fw?.ranged) { C.perform(b, a.id, "end", {}); return null; }
  }
  if (!usable(b, f, a, act)) return "지금 위치에서는 쓸 수 없는 행동입니다.";
  const side = f[a.team as Side];

  if (act.kind === "swap") {
    // targetId names the ally to trade places with; it must stand next to `a`. A rider and the mount drawn with it move as
    // one (2026-12-14: the line held them apart, so a rider "swapped" with their own mount and nothing moved)
    const g = standGroups(f, a.team as Side), gi = groupOf(b, f, g, a.id);
    const gj = targetId ? groupOf(b, f, g, targetId) : gi + 1 < g.length ? gi + 1 : gi - 1;
    if (gi < 0 || gj < 0 || Math.abs(gi - gj) !== 1) return "바로 옆 열의 아군과만 자리를 바꿀 수 있습니다.";
    [g[gi], g[gj]] = [g[gj], g[gi]];
    f[a.team as Side] = g.flat();
    endTurn(b, a);
    return null;
  }
  if (act.kind === "guard") {
    // Darkest Dungeon guard: protect an adjacent ally until this actor's next turn (a rider and mount count as one place).
    const g = standGroups(f, a.team as Side), gi = groupOf(b, f, g, a.id), gj = targetId ? groupOf(b, f, g, targetId) : -1;
    if (gi < 0 || gj < 0 || Math.abs(gi - gj) !== 1) return "바로 옆 열의 아군만 보호할 수 있습니다.";
    const j = side.indexOf(g[gj].find(id => f.width[id]) ?? g[gj][g[gj].length - 1]);
    for (const k of Object.keys(f.guard)) if (f.guard[k] === a.id) delete f.guard[k];
    f.guard[side[j]] = a.id;
    b.log.push({ n: ++b.logCounter, round: b.round, kind: "visual", actor: a.id, name: a.name, team: a.team, action: "defend",
      target: side[j], targetName: actor(b, side[j]).name, label: "보호", outcome: "다음 차례까지 대신 막음",
      text: `${a.name} · 보호 → ${actor(b, side[j]).name}`, dice: [], presentationGroup: b.logCounter });
    endTurn(b, a);
    return null;
  }
  if (act.kind === "retreat") {
    const foe = actor(b, f[a.team === "allies" ? "enemies" : "allies"].find(id => C.active(actor(b, id)))!);
    const restore = foe ? project(b, a, foe, act.kind, false, f) : () => {};
    try { C.perform(b, a.id, "disengage", {}); } catch (e) { restore(); return (e as Error).message; }
    restore();
    const i = side.indexOf(a.id);
    if (!a.conditions?.Prone && i + 1 < side.length) [side[i], side[i + 1]] = [side[i + 1], side[i]];
    endTurn(b, a);
    return null;
  }
  if (act.kind === "cast" && !act.to.length) return castPush(b, f, a, act);
  if (act.kind === "channel") {
    const sp = C.spellFor(a, act.spellId);
    C.perform(b, a.id, "channel", { spellId: act.spellId, wind: windFor(a, sp) });
    endTurn(b, a);
    return null;
  }
  if (act.kind === "skill" && !act.to.length) {
    C.perform(b, a.id, act.action, { techniqueId: act.techniqueId, weaponId: act.weaponId });
    endTurn(b, a);
    return null;
  }
  if (act.kind === "reload") {
    try { C.perform(b, a.id, "reload", { weaponId: act.weaponId }); } catch (e) { return (e as Error).message; }
    endTurn(b, a);
    return null;
  }
  if (act.kind === "defend") {
    C.perform(b, a.id, "defend", {});
    endTurn(b, a);
    return null;
  }

  let t = actor(b, targetId!);
  if (!t || !legalTargets(b, f, a, act).includes(t.id)) return "그 대상은 지금 닿지 않습니다.";
  // A guarded ally: the guardian takes the blow instead.
  const g = f.guard[t.id] && actor(b, f.guard[t.id]);
  if (g && C.conscious(g) && g.team === t.team) {
    b.log.push({ n: ++b.logCounter, round: b.round, kind: "event", text: `${g.name} · 보호: ${t.name} 대신 막아섬` });
    t = g;
  }

  const w = act.weaponId ? a.weapons.find((x: any) => x.id === act.weaponId) : null;
  let result: any = null;
  const verb = C.fastShotPhase(b, a) ? "fast-shot" : "attack";
  const volley = act.kind === "attack" && w?.ranged ? spreadTargets(b, f, a, act, t.id, opts.targets) : [];
  const unshield = lendShield(b, f, t);
  const restore = project(b, a, t, act.kind, act.kind === "cast" ? !/touch/i.test(C.spellFor(a, act.spellId)?.range || "") : act.kind === "skill" ? ["throw-rune", "rune-fire"].includes(act.action!) : !!w?.ranged, f, act.techniqueId === "phoenix" || act.kind === "charge");
  try {
    if (act.kind === "attack") {
      // Dual Wielder (4e): a hit with the main weapon lets the second one strike too (engine option dual; bare hands do not count)
      const off = !w?.ranged && (C.talent(a, "Dual Wielder") || C.rune(a, 6, w)) ? a.weapons.find((x: any) => x.id !== w?.id && !x.ranged && !x.dropped && !x.broken && !x.natural && !/맨손|unarmed/i.test(String(x.name) + String(x.id))) : null;
      const called = act.called === "weak" ? weakSpot(t) : act.called;
      result = C.perform(b, a.id, verb, { target: t.id, weaponId: act.weaponId, fortuneAdvantage: opts.fortune, ...(called ? { called } : {}), ...(off && !a.extraAttackUsed && !called ? { dual: true, offhandId: off.id } : {}) });
    }
    else if (act.kind === "charge") result = C.perform(b, a.id, "charge", { target: t.id, weaponId: act.weaponId, fortuneAdvantage: opts.fortune });
    else if (act.kind === "skill") { result = C.perform(b, a.id, act.action, { target: t.id, weaponId: act.weaponId, techniqueId: act.techniqueId, fortuneAdvantage: opts.fortune }); if (act.action === "breath") (f.breathAt ||= {})[a.id] = b.round; }
    else C.perform(b, a.id, "cast", { target: t.id, spellId: act.spellId, fortuneAdvantage: opts.fortune });
  } catch (e) {
    restore(); unshield();
    return (e as Error).message;
  }
  restore(); unshield();
  if (act.kind === "attack" && w?.ranged && (salvoOf(w) > 1 || volley.length > 1)) volleyRest(b, f, a.id, w.id, verb, volley, salvoOf(w));
  if (["attack", "charge", "skill"].includes(act.kind) && !w?.ranged && result?.won && canShieldPush(b, f, actor(b, a.id), actor(b, t.id))) {
    if (opts.shieldPush === "ask") f.pendingPush = { attacker: a.id, target: t.id };
    else shieldsmanPush(b, f, a.id, t.id);
  }
  if (act.kind === "charge") { // the charger now fights from the front
    const live = actor(b, a.id), i = side.indexOf(a.id);
    if (live && C.conscious(live) && i > 0) { side.splice(i, 1); side.unshift(a.id); }
  }
  compact(b, f);
  // a hit that opens Furious Assault keeps the turn for the follow-up blow (or the player's "턴 넘기기")
  if (!(act.kind === "skill" && act.action === "furious") && furiousOpen(b, actor(b, a.id))) return null;
  endTurn(b, a);
  return null;
}

// ------------------------------------------------------------------ salvo and spread (user 2026-12-12)
// Salvo N: one action fires N shots. Spread N: each shot strikes up to N targets the shooter names (the Grudge-raker:
// Salvo 2, Spread 3 — two shots, each at up to three foes). Every strike is its own attack roll through the engine.

export const salvoOf = (w: any) => Math.max(1, Number(w?.qualities?.Salvo) || 1);
export const spreadOf = (w: any) => Math.max(1, Number(w?.qualities?.Spread) || 1);
/** The targets of a spread shot: the first one, then the ones named (the player), or the nearest other reachable foes. */
export function spreadTargets(b: any, f: Formation, a: any, act: RankAction, first: string, named?: string[]): string[] {
  const w = act.weaponId ? a.weapons.find((x: any) => x.id === act.weaponId) : null, n = spreadOf(w);
  const legal = legalTargets(b, f, a, act).filter(id => id !== first);
  const side = f[(a.team === "allies" ? "enemies" : "allies") as Side], at = side.indexOf(first);
  const rest = named ? named.filter(id => legal.includes(id)) : legal.slice().sort((x, y) => Math.abs(side.indexOf(x) - at) - Math.abs(side.indexOf(y) - at));
  return [first, ...[...new Set(rest)].slice(0, n - 1)];
}
/** The rest of a salvo / spread after the first strike: re-arms the weapon for each extra strike, one bullet per shot. */
function volleyRest(b: any, f: Formation, aid: string, wid: string, verb: string, targets: string[], shots: number) {
  for (let shot = 0; shot < shots; shot++) targets.forEach((tid, i) => {
    if (shot === 0 && i === 0) return;   // already fired
    const a = actor(b, aid), t = actor(b, tid), w = a?.weapons.find((x: any) => x.id === wid);
    if (!a || !w || !C.conscious(a) || !t || !C.active(t)) return;
    a.actionUsed = false; w.loaded = true; w.shots = 1;
    const restore = project(b, a, t, "attack", true, f), unshield = lendShield(b, f, t);
    try { C.perform(b, aid, verb, { target: tid, weaponId: wid }); if (i > 0 && w.ammunition != null) w.ammunition++; }   // a spread is one bullet
    catch { /* the target slipped out of reach */ }
    finally { restore(); unshield(); }
  });
  const a = actor(b, aid), w = a?.weapons.find((x: any) => x.id === wid);
  if (a && w) { a.actionUsed = true; const need = Math.max(0, (w.qualities?.Reload || 0) - 2 * C.rune(a, 59, w)); w.loaded = !need; w.shots = need ? 0 : salvoOf(w); w.reloadSL = 0; }
}

// ------------------------------------------------------------------ simple AI

/** Picks an action for a non-player actor: best reachable attack, else reposition, else defend. */
export function aiChoose(b: any, f: Formation, a: any, opts: { noSkills?: boolean } = {}): { act: RankAction; target?: string } {
  // in the Fast Shot phase only ranged attacks count; with none the actor waits for their normal turn (perform ends it)
  const fast = C.fastShotPhase(b, a);
  const acts = actionsFor(b, f, a).filter(x => !(opts.noSkills && (x.kind === "skill" || x.kind === "charge"))).filter(x => !fast || !["attack", "cast", "charge", "skill"].includes(x.kind) || (x.kind === "attack" && !!a.weapons.find((w: any) => w.id === x.weaponId)?.ranged));
  const prefersRanged = a.tactic === "ranged";
  let best: { act: RankAction; target: string; score: number } | null = null;
  for (const act of acts.filter(x => (x.kind === "attack" || x.kind === "cast" || x.kind === "charge" || (x.kind === "skill" && x.to.length > 0)) && usable(b, f, a, x))) {
    for (const id of legalTargets(b, f, a, act)) {
      const t = actor(b, id);
      const w = act.weaponId ? a.weapons.find((x: any) => x.id === act.weaponId) : null;
      let score = w ? C.weaponBaseDamage(a, w) : 6;
      if (prefersRanged && (act.kind === "cast" || w?.ranged)) score += 3;
      if (act.kind === "skill") score += 1; // use special moves when they reach
      // 4th edition Feint, Beat Blade and Disarm deal no damage (user 2026-12-10: talents follow 4e): use each only when it pays
      if (act.action === "furious") score += 3;   // a free extra blow
      if (act.called === "head") { const pummelStun = !w?.ranged && w?.qualities?.Pummel; if (!pummelStun && !(w?.ranged && C.talent(a, "Deadeye Shot"))) continue; score += pummelStun ? (C.talent(a, "Strike to Stun") ? 3 : 1) - (t.conditions?.Stunned ? 3 : 0) : 0.5; }
      if (act.called === "weak") { const aps = ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"].map(l => t.armour?.[l] ?? 0); if (Math.max(...aps) - Math.min(...aps) < 3) continue; score += (Math.max(...aps) - Math.min(...aps)) / 3 - 1; }
      if (act.action === "feint") { if (a.feintOn?.target === id) continue; score -= 1; }
      if (act.action === "beat") { if (!t.advantage) continue; score -= 2; }
      if (act.action === "disarm") { const tw = t.weapons?.[t.weaponIndex ?? 0]; if (!tw || tw.dropped || tw.natural || tw.ranged || /unarmed|맨손/i.test(String(tw.id) + tw.name)) continue; score += 1; }
      score += 4 * (1 - t.wounds / Math.max(1, t.maxWounds)); // finish off the wounded
      if (t.horde) score += 6;   // a horde lives as long as its commander: focus the boss
      score += Math.random();
      if (!best || score > best.score) best = { act, target: id, score };
    }
  }
  if (best) return { act: best.act, target: best.target };
  const reload = acts.find(x => x.kind === "reload");
  if (reload) return { act: reload };
  // Nothing in reach: step toward a rank where one of our attacks works.
  const g = standGroups(f, a.team as Side), gi = groupOf(b, f, g, a.id);
  const lead = (k: number) => g[k]?.find(id => f.width[id]) ?? g[k]?.[g[k].length - 1];   // the one who stands for a place
  const side = g.map((_, k) => lead(k)!), i = gi;
  const attacks = acts.filter(x => x.kind === "attack" || x.kind === "cast");
  const wantFront = i > 0 && attacks.some(x => x.from.includes(rankOf(f, side[i - 1])));
  const wantBack = i >= 0 && i + 1 < side.length && attacks.some(x => x.from.includes(rankOf(f, side[i + 1]) + (f.width[side[i + 1]] ?? 1) - 1));
  const swap = acts.find(x => x.kind === "swap")!;
  const stayBack = !!(a.boss?.holdBack || a.bossRetreat);
  if (usable(b, f, a, swap)) {
    if (wantFront && !stayBack && C.conscious(actor(b, side[i - 1]))) return { act: swap, target: side[i - 1] };
    if (wantBack) return { act: swap, target: side[i + 1] };
  }
  return { act: acts.find(x => x.kind === "defend")! };
}

export const swarmSize = (a: any) => (C.trait(a, "Swarm") ? 3 : 1);
export const actionName = (k: string) => D.ACTION_NAMES[k] || k;

/** True when the engine already spent this actor's turn (unconscious, stunned, fast-shot, …). */
/** Out of the turn: unconscious, held, or the action spent — unless a Furious Assault follow-up is still open. */
export const cannotAct = (a: any, b?: any) => !C.conscious(a) || (a.actionUsed && !(b && furiousOpen(b, a))) || !!stuckReason(a);

/** Engine conditions that forbid acting this turn (WFRP: Broken flees, Surprised loses the turn). */
export function stuckReason(a: any): string {
  if (a.conditions?.Broken) return "공황 상태";
  if (a.conditions?.Surprised) return "기습당한 상태";
  if (a.effects?.some((e: any) => e.kind === "cannotAct")) return "행동 불가 효과";
  return "";
}

/** Death's door ends once an ally is healed above 0 wounds (the next killing blow is a first one again). */
export function refreshDoors(b: any) {
  for (const a of b.actors) if (a.deathsDoor && a.wounds > 0) a.deathsDoor = false;
}

/** Ends `a`'s turn if the battle is still running and it is still theirs. */
function endTurn(b: any, a: any) {
  if (b.status === "running" && !b.pending && C.current(b)?.id === a.id) C.perform(b, a.id, "end", {});
}

/** Ends a turn that has nothing left to do. */
export function skipTurn(b: any, a: any) {
  endTurn(b, a);
}

/** Spell wind for channelling, chosen the way the workshop UI did. */
function windFor(a: any, sp: any) {
  return sp?.wind || (sp?.lore === "High Magic" ? "Qhaysh" : Object.keys(a.skills).find(k => k.startsWith("Channelling ("))?.match(/\((.*?)\)/)?.[1]);
}
const canChannel = (a: any) => Object.keys(a.skills || {}).some(k => k.startsWith("Channelling"));

/** Mirrors the engine's casting blocks (burn-out, "cannot cast" effects, a disabled spell). */
const canCastNow = (a: any, id?: string) =>
  (!id || !a.spellIds || a.spellIds.includes(id)) && !a.burnout && !a.effects?.some((e: any) => e.kind === "cannotCast" || (e.kind === "disabledSpell" && (e.id === id || e.disabledSpell === id)));

/**
 * The engine stops on rulings it leaves to the GM (miscast placement, odd armour qualities…).
 * The workshop asked the GM in a dialog; the game has no GM yet, so it records the ruling as
 * a note with no mechanical change (the workshop's "note" ruling) and returns its text.
 */
export function settlePending(b: any): string {
  const p = b.pending;
  if (!p) return "";
  // House rulings fixed by the user (2026-11): Impenetrable cancels the critical,
  // Ring of Protection halves with the .5 rounded down.
  if (p.kind === "archive-impenetrable") { C.resolveArchiveGM(b, "ignore"); return "완전 방호 → 치명상 무효"; }
  if (p.kind === "archive-half") { C.resolveArchiveGM(b, "down"); return `보호의 반지 → ${p.amount} 운드를 반내림`; }
  C.adjudicate(b, p.actor, { kind: "note", value: 0, note: `GM 판정 보류 → 효과 없이 진행: ${p.note || p.kind}` });
  return p.note || p.kind;
}

/** A guard lasts until the guardian's next turn. */
export function startTurn(f: Formation, a: any) {
  for (const k of Object.keys(f.guard)) if (f.guard[k] === a.id) delete f.guard[k];
}

/** Stable key for a loadout entry (special skills, spells and channelling). */
export const skillKey = (x: RankAction) => `${x.kind}:${x.techniqueId || x.spellId || x.action || ""}`;
export const isLoadoutSkill = (x: RankAction) => x.kind === "skill" || x.kind === "cast" || x.kind === "channel";
export const LOADOUT_SIZE = 4;

/** Every special skill an actor could equip (ignores the current loadout). */
export function loadoutOptions(a: any): RankAction[] {
  const saved = a.loadout;
  a.loadout = undefined;
  try { return actionsFor({ actors: [] }, { allies: [], enemies: [], width: {}, guard: {} }, a).filter(isLoadoutSkill); }
  finally { a.loadout = saved; }
}

/**
 * Hit chance, damage range and chance to drop the target, from the engine's own Monte
 * Carlo forecast, run with the pair projected exactly as perform() would place them.
 */
export function forecastFor(b: any, f: Formation, a: any, act: RankAction, targetId: string) {
  const t = actor(b, targetId);
  if (!t || !["attack", "cast", "skill", "charge"].includes(act.kind)) return null;
  const w = act.weaponId ? a.weapons.find((x: any) => x.id === act.weaponId) : null;
  const ranged = act.kind === "cast" ? !/touch/i.test(C.spellFor(a, act.spellId)?.range || "") : act.kind === "skill" ? ["throw-rune", "rune-fire"].includes(act.action!) : !!w?.ranged;
  const restore = project(b, a, t, act.kind, ranged, f, act.techniqueId === "phoenix" || act.kind === "charge");
  try {
    const action = act.kind === "skill" ? act.action : act.kind;
    const r = C.forecast(b, a.id, action, { target: t.id, weaponId: act.weaponId, spellId: act.spellId, techniqueId: act.techniqueId }, { samples: 80 });
    return r.available === false && r.reason ? { reason: r.reason } : r;
  } catch (e) { return { reason: (e as Error).message }; }
  finally { restore(); }
}

// ------------------------------------------------------------------ pushing

const isPushSpell = (sp: any) => sp?.baseId === "f5-push" || /^f5-push(-|$)/.test(sp?.id || "");

/** Moves a unit `n` ranks toward the back of its side (stops at the last rank). */
function pushBack(f: Formation, id: string, n: number) {
  const side = f[sideOf(f, id)], i = side.indexOf(id), j = Math.min(side.length - 1, i + n);
  if (i < 0 || j === i) return 0;
  side.splice(i, 1);
  side.splice(j, 0, id);
  return j - i;
}

const note = (b: any, text: string) => b.log.push({ n: ++b.logCounter, round: b.round, kind: "event", text });

/**
 * Push (v54 engine, unchanged): every creature within Willpower Bonus yards of the caster
 * takes 1d10 ignoring armour, falls Prone and is thrown back. The enemy line is laid out
 * at one engine cell (2 yards) per rank from the caster; the cells each foe is thrown
 * become ranks.
 */
function castPush(b: any, f: Formation, a: any, act: RankAction): string | null {
  const saved = b.actors.map((x: any) => ({ id: x.id, x: x.x, y: x.y }));
  const foes = f[a.team === "allies" ? "enemies" : "allies"], r = rankOf(f, a.id);
  let ally = 0; // allies well out of the blast
  for (const x of b.actors) if (x.team === a.team) { x.x = b.config.width - 1; x.y = Math.min(b.config.height - 1, ally++ * 3); }
  a.x = 2; a.y = 6;
  const start: Record<string, number> = {};
  for (const id of foes) { const t = actor(b, id); t.x = a.x + r + rankOf(f, id) - 1; t.y = 6; start[id] = t.x; }
  let err: string | null = null;
  try { C.perform(b, a.id, "cast", { target: a.id, spellId: act.spellId }); } catch (e) { err = (e as Error).message; }
  const moved = foes.map(id => ({ id, cells: Math.abs(actor(b, id).x - start[id]) }));
  for (const s of saved) { const x = actor(b, s.id); x.x = s.x; x.y = s.y; }
  if (err) return err;
  for (const m of moved.sort((p, q) => rankOf(f, q.id) - rankOf(f, p.id))) {
    if (!m.cells) continue;
    const n = pushBack(f, m.id, m.cells);
    if (n) note(b, `${actor(b, m.id).name} · 밀쳐내기로 ${n}열 뒤로`);
  }
  compact(b, f);
  endTurn(b, a);
  return null;
}

/** Whether a Shieldsman push is available after a won melee exchange. */
export function canShieldPush(b: any, f: Formation, a: any, t: any) {
  if (!a || !t || !C.active(t) || !C.talent(a, "Shieldsman") || !a.advantage || !(a.shield > 0)) return false;
  return a.shieldPushRound !== b.round && !C.trait(t, "Swarm") && !(f.width[t.id] > 1);
}

/**
 * Shieldsman push (talent text in the v54 data, not wired up there): once per round,
 * after winning a melee exchange with a shield, spend Momentum to push the foe 2 yards
 * back and end the engagement — one rank here.
 */
export function shieldsmanPush(b: any, f: Formation, attackerId: string, targetId: string) {
  const a = actor(b, attackerId), t = actor(b, targetId);
  f.pendingPush = null;
  if (!canShieldPush(b, f, a, t)) return;
  a.advantage = 0;
  a.shieldPushRound = b.round;
  const n = pushBack(f, t.id, 1);
  note(b, n ? `${a.name} · 방패 전사: 모멘텀을 써서 ${t.name}을(를) 한 열 밀어냄` : `${a.name} · 방패 전사: 모멘텀을 썼지만 ${t.name} 뒤에 자리가 없음`);
}

/**
 * Shieldsman shield cover, extended (user rule, 2026-11): every ally standing behind a
 * Shieldsman with a shield fights with that shield's rating (AP and the shield defence
 * bonus) for the engine call. The first cover in a round spends the Shieldsman's Momentum,
 * as the talent's "once per round, spend Momentum". Returns the undo.
 */
function lendShield(b: any, f: Formation, t: any): () => void {
  if (!t || t.shield > 0) return () => {};
  const side = f[t.team as Side];
  const cover = side.map(id => actor(b, id)).find(s => s && s.id !== t.id && C.talent(s, "Shieldsman") && s.shield > 0
    && C.conscious(s) && rankOf(f, s.id) < rankOf(f, t.id) && (s.shieldWallRound === b.round || s.advantage > 0));
  if (!cover) return () => {};
  if (cover.shieldWallRound !== b.round) {
    cover.advantage = 0;
    cover.shieldWallRound = b.round;
    note(b, `${cover.name} · 방패 전사: 모멘텀을 써서 이번 라운드 뒤 열 아군을 방패로 엄호`);
  }
  const id = t.id;
  actor(b, id).shield = cover.shield;
  return () => { const live = actor(b, id); if (live) live.shield = 0; };
}

// ---------------------------------------------------------------- horde bosses (campaign)
//
// A boss profile may carry `horde` (reinforcements every round while the boss stands) and
// `boss` behaviour: `holdBack` (stays in the rear ranks: melee cannot reach, shoot it) or
// hit-and-run (`retreatBelow` / `returnAbove` / `regen`: falls back when hurt, heals, returns).
// The reinforcement profiles come ready-made in b.config.horde (built by the campaign).

/** Start of a round: each standing horde boss calls up to `perRound` reinforcements into free ranks. Returns them. */
export function hordeRound(b: any, f: Formation): any[] {
  const added: any[] = [];
  for (const h of b.config.horde ?? []) {
    const boss = actor(b, h.boss);
    if (!boss || !C.conscious(boss)) continue;
    for (let k = 0; k < (h.perRound ?? 1); k++) {
      const side = f[boss.team as Side];
      const used = side.filter(id => C.conscious(actor(b, id))).reduce((n, id) => n + (f.width[id] ?? 1), 0);
      if (used >= RANKS || !h.units?.length || (h.spawned ?? 0) >= (h.max ?? 10)) break;
      const p = h.units[(h.spawned = (h.spawned ?? 0) + 1) % h.units.length];
      const a = C.spawnActor(b, p, boss.team);
      if (!a) break;
      f.width[a.id] = 1;
      side.push(a.id);
      added.push(a);
      C.log(b, `${boss.name}의 부름 → ${a.name}이(가) 전열을 메운다 (다음 라운드부터 행동)`, "summon");
    }
    compact(b, f);
  }
  return added;
}

/**
 * A hit-and-run boss's turn start. Returns a log line when the turn is spent falling back or
 * recovering (the caller ends the turn), "" when the boss acts normally.
 */
export function bossTurn(b: any, f: Formation, a: any): string {
  const s = a.boss;
  if (!s || !s.retreatBelow || !C.conscious(a)) return "";
  const at = `${b.round}:${b.turn}`;
  if (a.bossTurnAt === at) return "";   // once per turn
  a.bossTurnAt = at;
  const side = f[a.team as Side];
  const others = side.filter(id => id !== a.id && C.conscious(actor(b, id))).length;
  const ratio = a.wounds / Math.max(1, a.maxWounds);
  if (!a.bossRetreat) {
    if (ratio >= s.retreatBelow || !others) return "";
    a.bossRetreat = true;
    compact(b, f);
    const msg = `${a.name}이(가) 부하들 뒤로 몸을 뺀다 (후열에서 회복)`;
    C.log(b, msg, "move");
    return msg;
  }
  const heal = Math.ceil(a.maxWounds * (s.regen ?? 0.15));
  a.wounds = Math.min(a.maxWounds, a.wounds + heal);
  if (a.wounds / a.maxWounds >= (s.returnAbove ?? 0.8) || !others) {
    a.bossRetreat = false;
    f[a.team as Side] = [a.id, ...side.filter(id => id !== a.id)];
    compact(b, f);
    C.log(b, `${a.name}이(가) 운드 ${heal}을 회복하고 다시 전열로 뛰어든다`, "move");
    return "";
  }
  const msg = `${a.name}이(가) 후열에서 숨을 고른다 (운드 +${heal})`;
  C.log(b, msg, "heal");
  return msg;
}
