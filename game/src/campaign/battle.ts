// Turns a campaign fight into an engine battle (same participants the rank battle screen
// uses) and, for the headless checker, plays it out with both sides on AI.
import { C, D } from "../rules/engine.js";
import { rules as R, ownedItems } from "../rules/builder.js";
import * as K from "../battle/ranks";
import { config, companionConfig, ensureMount, genderOf, mutationTraits, companyBanner, nameOf, runeName, type FightRequest, type FightResult, type Member, type Run } from "./engine";
import "./enemies";

/** Battle participant for a company member ("ally-<memberId>"). */
/** A weapon blessed at Sigmar's temple counts as magical (its blows are magical damage, they can wound daemons). */
function blessed(s: any, r: any) {
  if (!r.item || !(s.blessed || []).some((b: any) => b.key === r.key || b.name === r.name)) return r;
  const f = { ...r.item.fields }, q = String(f["품질/특성"] || "").split(/[,;·]/).map((x: string) => x.trim()).filter((x: string) => x && x !== "-");
  if (!q.some((x: string) => /^(Magical|마법)$/i.test(x))) q.push("Magical");
  f["품질/특성"] = q.join(", ");
  return { ...r, item: { ...r.item, fields: f } };
}

export function memberActor(m: Member, opt: { equip?: string[]; strip?: Set<string> } = {}) {
  if (!m.companion) ensureMount(m.state);   // cavalry careers ride their career mount (covers older saves too)
  const career = R.careers.find((c: any) => c.id === m.state.career);
  const rows = ownedItems(m.state).map((r: any) => blessed(m.state, r))
    .map((r: any) => ({ ...r, equipped: r.equipped || !!opt.equip?.includes(r.key), runes: opt.strip?.has(r.key) ? [] : r.runes }));
  const a = C.fromBuilder(R, m.state, rows);
  const ranged = a.weapons?.some((w: any) => w.ranged) && !a.weapons?.some((w: any) => !w.ranged && w.name !== "Dagger");
  return {
    ...a,
    id: "ally-" + m.id,
    memberId: m.id,          // survives the engine's copy; a mount the engine adds as its own participant has none
    careerId: m.state.career,
    gender: genderOf(m.state),   // the battle stand follows it (sprites.allyArt)
    art: m.state.profile?.art,   // a companion's own picture set (companions.json "art", e.g. Berin H2-f)
    traits: { ...(a.traits || {}), ...mutationTraits(m.state) },   // creature traits from mutations (2026-12-11)
    careerClass: career?.class,
    tactic: (a.spellIds?.length || ranged) ? "ranged" : "melee",
    loadout: K.loadoutOptions(a).map(K.skillKey).slice(0, K.LOADOUT_SIZE),
  };
}

/** An enemy, strengthened by the world's Doom tier (config.doom.enemyBonus). */
export function enemyActor(id: string, doomTier = 0) {
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === id);
  if (!p) throw new Error(`없는 적 프로필: ${id}`);
  // bound daemons (N'Kari) already scale with Doom through their binding stage: no extra Doom bonus
  const bonus = p.noDoomBonus ? { stats: 0, wounds: 0 } : config.doom.enemyBonus[doomTier] ?? { stats: 0, wounds: 0 };
  const stats = { ...p.stats };
  for (const k of ["WS", "BS", "S", "T", "I", "Ag", "WP"]) stats[k] = (stats[k] || 0) + bonus.stats;
  return { ...p, stats, maxWounds: p.maxWounds + bonus.wounds, tactic: D.combatTactic(p).id };
}

/** Temporary companions beyond the four fighters back the others up: +per WS/BS each, up to max. */
export function supportBonus(run: Run) {
  const S = companionConfig.supportBonus;
  return Math.min(S.max, run.members.filter(m => m.support).length * S.per);
}

/** Law of Pride (Dwarf Player's Guide p.124, user rule: exact same rune combination only, masters free):
 *  of rune items with the very same runes, only the first (oldest in the company's order) works in this battle. */
export function lawOfPride(members: Member[], banner: { member: Member; key: string } | null) {
  const seen = new Map<string, string>(), strip = new Map<string, Set<string>>(), notes: string[] = [];
  for (const m of members) for (const r of ownedItems(m.state) as any[]) {
    if (!(r.equipped || (banner?.member === m && banner.key === r.key)) || !r.runes?.length) continue;
    const combo = r.runes.map((x: any) => x.No).sort((a: number, b: number) => a - b).join("-");
    if (!seen.has(combo)) { seen.set(combo, `${nameOf(m)}의 ${r.item?.name ?? r.name}`); continue; }
    (strip.get(m.id) ?? strip.set(m.id, new Set()).get(m.id)!).add(r.key);
    notes.push(`자부심의 법칙 · ${nameOf(m)}의 ${r.item?.name ?? r.name}: ${seen.get(combo)}과(와) 룬이 똑같아 잠든다`);
  }
  return { strip, notes };
}

export function createBattle(run: Run, f: FightRequest, seed: number, mode: "auto" | "manual" = "auto") {
  const fighting = f.duel ? run.members.filter(m => m.hero) : run.members.filter(m => !m.support).slice(0, config.partyMax);
  const bonus = f.duel ? 0 : supportBonus(run);
  // one battle standard for the company, raised by its owner; the Law of Pride silences exact copies of a rune combination
  const banner = companyBanner(run, fighting);
  const pride = lawOfPride(fighting, banner);
  const allies = fighting.map(m => memberActor(m, { equip: banner?.member === m ? [banner.key] : [], strip: pride.strip.get(m.id) }))
    .map(a => bonus ? { ...a, stats: { ...a.stats, WS: a.stats.WS + bonus, BS: a.stats.BS + bonus } } : a);
  // the clan's Anvil of Doom (relic event A3): a runesmith strikes the Rune of Oath and Steel over the company once
  if ((run.anvilSupport || 0) > 0 && /^(main|major)$/.test(f.eventKind)) {
    run.anvilSupport!--;
    for (const a of allies) a.armour = Object.fromEntries(Object.entries(a.armour || {}).map(([k, v]) => [k, (v as number) + config.rune.anvilSupportAP]));
  }
  const enemies = f.enemies.map(id => enemyActor(id, f.doomTier ?? 0));
  const b = C.createBattle({ allies, enemies, seed, mode, controlled: allies[0]?.id, config: { background: f.background, deathsDoor: config.deathsDoor.on, deathsDoorBonus: config.deathsDoor.bonus, ...(f.hold ? { holdRounds: f.hold } : {}) } });
  if (f.hold) C.log(b, `목표: ${f.hold}라운드 버티기 (적을 다 쓰러뜨려도 이긴다)`, "round");
  if (banner?.runes.length) C.log(b, `${nameOf(banner.member)}이(가) ${banner.name}을(를) 든다 · ${banner.runes.map(runeName).join(", ")}`, "rune");
  for (const t of pride.notes) C.log(b, t, "rune");
  // horde bosses (Queek, Skarsnik): reinforcement profiles, already scaled for this Doom tier
  b.config.horde = b.actors.filter((a: any) => a.team === "enemies" && a.horde)
    .map((a: any) => ({ boss: a.id, perRound: a.horde.perRound ?? 1, max: a.horde.max ?? 10, units: a.horde.units.map((id: string) => enemyActor(id, f.doomTier ?? 0)) }));
  return b;
}

/** Reads the finished battle back as a campaign result. */
export function battleResult(run: Run, b: any): FightResult {
  return {
    winner: b.winner === "allies" ? "allies" : "enemies",
    allies: b.actors.filter((a: any) => a.team === "allies" && a.memberId).map((a: any) => ({
      memberId: a.memberId,
      dead: !!a.dead,
      fate: a.fate,
    })),
  };
}

/** Plays a battle to the end with both sides on AI (the screen's auto mode, without animation). */
export function autoBattle(run: Run, f: FightRequest, seed: number): FightResult {
  const b = createBattle(run, f, seed, "auto");
  const form = K.makeFormation(b);
  let guard = 0, lastKey = "", lastRound = 1;
  while (b.status === "running" && guard++ < 4000) {
    if (b.pending) { K.settlePending(b); continue; }
    if (b.round !== lastRound) { lastRound = b.round; K.hordeRound(b, form); }
    const cur = C.current(b);
    const key = `${b.round}:${b.turn}:${cur?.id}`;
    let spent = "";
    if (cur && key !== lastKey) { K.startTurn(form, cur); lastKey = key; spent = K.bossTurn(b, form, cur); }
    if (!cur || K.cannotAct(cur, b) || spent) { K.skipTurn(b, cur); continue; }
    let err: string | null = null;
    for (const noSkills of [false, true]) {
      const live = b.actors.find((x: any) => x.id === cur.id);
      const { act, target } = K.aiChoose(b, form, live, { noSkills });
      err = K.perform(b, form, live, act, target);
      if (!err) break;
    }
    if (err) K.skipTurn(b, cur);
    K.compact(b, form);
    K.refreshDoors(b);
  }
  if (b.status === "running") { b.status = "ended"; b.winner = "enemies"; }
  return battleResult(run, b);
}
