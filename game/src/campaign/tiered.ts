/** The campaign's three-tier weapons and armour (user 2026-12-14, data/items-tiered.json from scripts/tiered_items.py).
 *  Weapons deal Strength Bonus + 4 / 6 / 8 (two melee weapons and one ranged weapon a tier per region, shields 1 / 2 / 3),
 *  armour is AP 0 / 1 / 2 by location; only gromril is AP 3. Each region's shop sells its own set; the forge makes all.
 *  In a new game (run.tiered) every weapon and armour piece a character gets is turned into the nearest piece of their
 *  people's set: a catalogue row takes the new item's spec (state.itemSpecs, so runes and the slot stay with the row),
 *  a one-off thing (a relic, a magic item) keeps its name, runes and magic and takes the tier's numbers. Firearms (the
 *  workshop), gromril, jewellery, the battle standard and the elves' own named armour stay as they are. */
import { CATALOG } from "../rules/engine.js";
import { ownedItems, autoEquip } from "../rules/builder.js";
import DATA from "./data/items-tiered.json";

export type SetId = "empire" | "karaz" | "ulthuan";
export interface Tier { set: SetId; kind: "melee" | "ranged" | "shield" | "armour"; tier: number; two?: boolean; group?: string; part?: string; special?: boolean }

const ITEMS = (DATA as any).items as any[];
for (const it of ITEMS) if (!CATALOG.SUPPLEMENTAL_ITEMS.some((x: any) => x.id === it.id)) CATALOG.SUPPLEMENTAL_ITEMS.push(it);

export const tieredItems = (): any[] => ITEMS;
/** The set a region's shop sells. */
export const regionSet = (region: string): any[] => ITEMS.filter(it => it.tiered.set === region && !it.tiered.special);
/** A people's own set: humans and halflings the Empire's, dwarfs Karaz Ankor's, elves Ulthuan's. */
export const setOfSpecies = (species: string): SetId => species === "Dwarf" ? "karaz" : species === "High Elf" || species === "Wood Elf" ? "ulthuan" : "empire";

const f = (it: any, k: string) => String(it?.fields?.[k] ?? "");
const isFirearm = (it: any) => it?.category === "무기" && /^원거리\/(BLACKPOWDER|ENGINEERING)$/.test(f(it, "하위분류"));
const isGromril = (it: any) => /그롬릴|gromril/i.test(`${f(it, "하위분류")} ${it?.name ?? ""}`);
/** The elves' named armour (dragon armour, ithilmar, ithiltaen, the White Lion cloak) is already AP 2: it stays. */
const isNamedArmour = (it: any) => /드래곤 아머|이실마르|이실타엔|화이트 라이언/.test(it?.name ?? "") && !it?.tiered;
const twoHanded = (it: any) => /TWO.?HANDED|양손/.test(`${f(it, "하위분류")} ${f(it, "사용 조건·제한")}`);
const isShieldItem = (it: any) => /Shield|방패/i.test(`${f(it, "품질/특성")} ${f(it, "하위분류")} ${it?.english ?? ""}`) && !/^근접/.test(f(it, "하위분류"));
const damageOf = (it: any): number => { const m = f(it, "핵심 수치").match(/(?:Damage|피해)\s*[:：]?\s*\+?\s*(?:SB\s*\+?\s*)?(\d+)/i); return m ? Number(m[1]) : 4; };
const apOf = (it: any): number => Number(f(it, "핵심 수치").match(/AP\s*[:+]?\s*(\d+)/i)?.[1] ?? 0);
const partsOf = (it: any): string[] => { const n = f(it, "핵심 수치"); return [["head", /Head|머리/i], ["body", /Body|몸통/i], ["arms", /Arms|팔/i], ["legs", /Legs|다리/i]].filter(([, re]) => (re as RegExp).test(n)).map(([p]) => p as string); };
/** Weapon tier from the old damage: up to +4 → 4, +5–6 → 6, +7 and more → 8; armour tier from AP: 0, 1, 2 and more → 2. */
export const weaponTier = (n: number) => n <= 4 ? 4 : n <= 6 ? 6 : 8;
export const armourTier = (ap: number) => Math.max(0, Math.min(2, ap));

/** What kind of thing an item is for the tiers, or null when it stays as it is. */
function kindOf(it: any): "melee" | "ranged" | "shield" | "armour" | null {
  if (!it || it.tiered || isFirearm(it) || isGromril(it) || isNamedArmour(it)) return null;
  if (isShieldItem(it) && /^(무기|방어구)$/.test(it.category)) return "shield";
  if (it.category === "방어구") return partsOf(it).length ? "armour" : null;
  if (it.category === "무기" || it.category === "마법무기/유물") {
    const sub = f(it, "하위분류");
    if (/^근접/.test(sub)) return "melee";
    if (/^(원거리|투척)/.test(sub)) return /EXPLOSIVES|ENTANGLING/.test(sub) ? null : "ranged";
  }
  return null;
}
/** Kinds of weapon, matched on the English or Korean name (greater kinds first). */
const TYPES: [string, RegExp][] = [
  ["greathammer", /Great ?Hammer|대형망치/i], ["greataxe", /Great ?axe|대형 ?도끼/i], ["greatsword", /Greatsword|Zweihander|Two-?Handed Sword|대검|츠바이핸더/i],
  ["halberd", /Halberd|할버드/i], ["spear", /Spear|Pike|창/i], ["hammer", /Hammer|망치/i], ["mace", /Mace|철퇴/i], ["pick", /Pick|곡괭이/i],
  ["axe", /Axe|도끼/i], ["sword", /Sword|검/i],
  ["crossbow", /Crossbow|석궁|쇠뇌/i], ["longbow", /Longbow|장궁/i], ["bow", /Bow|활|궁/i], ["sling", /Sling|투석구/i], ["throw", /Throwing|투척/i],
];
/** The nearest piece of a set: the same kind of weapon, then the same tier and weapon group, then the same hand. */
export function nearest(set: SetId, it: any, part?: string): any | null {
  const kind = kindOf(it); if (!kind) return null;
  const pool = ITEMS.filter(x => x.tiered.set === set && x.tiered.kind === kind && !x.tiered.special);
  if (kind === "armour") return pool.find(x => x.tiered.tier === armourTier(apOf(it)) && x.tiered.part === part) ?? null;
  if (kind === "shield") { const s = Math.max(1, Math.min(3, Number(f(it, "품질/특성").match(/Shield\s*\(?(\d+)/i)?.[1] ?? 2))); return pool.find(x => x.tiered.tier === s) ?? null; }
  const t = weaponTier(damageOf(it)), same = pool.filter(x => x.tiered.tier === t);
  // the same kind of weapon first (a hammer stays a hammer, a spear a spear), at this tier or the nearest one that has it
  const type = TYPES.find(([, re]) => re.test(`${it.english ?? ""} ${it.name ?? ""}`))?.[0];
  if (type) {
    const kin = pool.filter(x => TYPES.find(([k]) => k === type)![1].test(`${x.english} ${x.name}`)).sort((a, b) => Math.abs(a.tiered.tier - t) - Math.abs(b.tiered.tier - t) || a.tiered.tier - b.tiered.tier);
    if (kin.length) return kin[0];
  }
  if (kind === "ranged") return same[0] ?? null;
  const grp = f(it, "하위분류").split("/")[1] ?? "", two = twoHanded(it);
  return same.find(x => x.tiered.group === grp) ?? same.find(x => x.tiered.two === two) ?? same[0] ?? null;
}

/** Turns a character's weapons and armour into their people's set (a new game only). Idempotent. */
export function retool(state: any): void {
  const set = setOfSpecies(state.species);
  state.itemSpecs ||= {}; state.extraGear ||= [];
  let changed = false;
  const kit = (row: any) => /^start-/.test(row.key) || (/^extra-/.test(row.key) && !!(state.extraGear[Number(row.key.slice(6))]?.automatic || state.extraGear[Number(row.key.slice(6))]?.kit));
  for (const row of ownedItems(state) as any[]) {
    const it = row.item; if (!it || it.tiered) continue;
    const custom = (state.customItems || []).find((x: any) => x.id === row.key);
    if (custom) {   // a relic or a magic thing: its own name, runes and magic, the tier's numbers
      if (custom.tieredDone || !kindOf(custom)) continue;
      const k = kindOf(custom), core = f(custom, "핵심 수치");
      custom.fields = { ...custom.fields };
      if (k === "melee" || k === "ranged") custom.fields["핵심 수치"] = core.replace(/((?:Damage|피해)\s*[:：]?\s*\+?\s*(?:SB\s*\+?\s*)?)(\d+)/i, (_m: string, a: string, n: string) => `${/SB/.test(a) ? a : "+SB+"}${weaponTier(Number(n))}`);
      if (k === "armour") custom.fields["핵심 수치"] = core.replace(/AP\s*[:+]?\s*(\d+)/i, (_m: string, n: string) => `AP ${armourTier(Number(n))}`);
      custom.tieredDone = true; changed = true;
      continue;
    }
    const kind = kindOf(it);
    if (!kind) {   // a lasso, a net or a bomb from the starting kit is not part of the sets: it goes
      if (kit(row) && it.category === "무기" && /^(원거리|투척)\/(EXPLOSIVES|ENTANGLING)/.test(f(it, "하위분류"))) { (state.sold ||= []).push(row.key); changed = true; }
      continue;
    }
    if (kind === "armour") {   // one piece per location the old armour covered
      const parts = partsOf(it), first = nearest(set, it, parts[0]);
      if (!first) continue;
      state.itemSpecs[row.key] = first.id;
      for (const p of parts.slice(1)) { const n = nearest(set, it, p); if (n) state.extraGear.push({ item: n.english, specId: n.id, given: true, ...(kit(row) ? { kit: true } : {}) }); }
    } else {
      const n = nearest(set, it); if (!n) continue;
      state.itemSpecs[row.key] = n.id;
    }
    changed = true;
  }
  // the starting kit (and what a career hands out) keeps one of each: a dagger and a hand weapon both turned into the
  // set's sword, a coat and a cloak into the same quilted coat. Bought, found or runed things are never touched.
  // a knife goes too, unless it is the only blade the character has
  const rows = (ownedItems(state) as any[]).filter(r => r.item?.tiered), have = new Set<string>();
  const armed = rows.some(r => r.item.tiered.kind === "melee" && !DAGGER.test(String(r.name)));
  for (const row of rows) {
    if (kit(row) && !row.runes.length && (have.has(row.item.id) || (armed && DAGGER.test(String(row.name))))) { (state.sold ||= []).push(row.key); changed = true; continue; }
    have.add(row.item.id);
  }
  if (changed) autoEquip(state);
}
/** A knife is not a weapon of the sets: it leaves the starting kit. */
const DAGGER = /^(Dagger|Knife|Main Gauche|단검|칼)$/i;
