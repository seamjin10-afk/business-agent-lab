// @ts-nocheck
// Character-builder glue ported from the legacy workshop app (it lived next to the UI there).
// ownedItems() is what C.fromBuilder() needs to know a character's weapons and armour.
import { E, CATALOG } from "./engine.js";
import R from "./rules.json" with { type: "json" };

const { ITEMS, SUPPLEMENTAL_ITEMS, RUNES, resolveItemSpec } = CATALOG;
E.configureRunes(RUNES);

// Campaign rune forms (user decision 2026-12-09): the engine's rule of forms, with talisman runes only on jewellery
// (ring, amulet, necklace, pendant, signet ring), protection runes only on a battle standard and engineering runes
// on dwarf ranged weapons (the engine's own rule allowed them on artillery only).
const JEWELLERY = /Amulet|Jewellery|Pendant|Medallion|Signet Ring|Necklace/i;
export function runeForms(item) {
  if (!item || item.magicalArtifact) return [];
  if (item.category === "장신구") return ["탈리스만 룬"];
  // engineering runes go on dwarf ranged weapons (handguns, crossbows, pistols, drakeguns, throwing axes)
  if (item.category === "무기" && /^(원거리|투척)/.test(item.fields?.["하위분류"] || "") && (item.zones || []).includes("드워프")) return ["공학 룬"];
  const en = item.english || "";
  return CATALOG.runeFormsFor(item).filter(f => f === "탈리스만 룬" ? JEWELLERY.test(en) : f === "보호 룬" ? /Battle Standard/i.test(en) : true);
}
export const isJewellery = item => !!item && runeForms(item).includes("탈리스만 룬");
export const isBanner = item => !!item && runeForms(item).includes("보호 룬");
E.configureRuneItemResolver((state, key) => {
  const row = ownedItems(state).find(r => r.key === key);
  return row ? { ...row, runeForms: runeForms(row.item) } : null;
});

export const rules = R;

export function initialGear(state) {
  const first = E.career(R, { ...state, career: state.originCareer || state.career });
  if (!first) return [];
  return ["Clothing", "Dagger", "Pouch",
    ...E.CLASS_GEAR[first.class].flatMap(t => E.dwarfTrapping(state, t)),
    ...first.levels[0].trappings,
    ...state.bonusGear.flatMap(t => E.dwarfTrapping(state, t))]
    .filter(x => x !== "None").map(x => state.gearChoices[x] || x);
}

export function ownedItems(state) {
  const all = [...ITEMS, ...SUPPLEMENTAL_ITEMS];
  const rows = initialGear(state).map((name, i) => ({ key: "start-" + i, name, source: "시작 장비", item: resolveItemSpec(name) }));
  state.extraGear.forEach((g, i) => rows.push({ key: "extra-" + i, name: g.item, source: g.automatic ? "커리어 지급" : "모험 중 확보", item: all.find(x => x.id === g.specId) || resolveItemSpec(g.item) }));
  state.purchases.forEach((p, i) => {
    const item = ITEMS.find(x => x.id === p.id && x.zones.includes(p.zone)) || ITEMS.find(x => x.legacyId === p.id && x.zones.includes(p.zone));
    if (item) for (let j = 0; j < p.quantity; j++) rows.push({ key: "purchase-" + i + "-" + j, name: item.english, source: "상점 구매", item });
  });
  (state.customItems || []).forEach(item => rows.push({ key: item.id, name: item.name, source: item.questReward ? "퀘스트 보상" : item.magicalArtifact ? "마법 유물 제작" : "사용자 제작", item }));
  const sold = new Set(state.sold || []);   // sold in the campaign: gone, but keys stay put (runes and equipment are keyed by row)
  return rows.filter(row => !sold.has(row.key)).map(row => {
    const item = row.item?.magicalArtifact ? row.item : (all.find(x => x.id === state.itemSpecs[row.key]) || row.item);
    const runes = (state.runeItems[row.key] || []).map(n => RUNES.find(r => r.No === n)).filter(Boolean);
    const grade = itemGrade(runes.length, item?.magicalArtifact?.abilities?.length || 0);
    return { ...row, item: grade && item ? { ...item, name: `${grade} ${item.name}`, baseName: item.name, grade } : item, equipped: state.equipped.includes(row.key), runes };
  });
}

/** A rune-engraved or magical item's grade, put before its name so like items can be told apart (user 2026-12-10):
 *  runes 1–2 수작 · 3 명작 · 4 걸작; magic effects 1 수작 · 2 명작 · 3 or more 걸작; the higher of the two. */
export function itemGrade(runes, magic) {
  const r = runes >= 4 ? 3 : runes === 3 ? 2 : runes >= 1 ? 1 : 0, m = Math.min(3, magic || 0);
  return ["", "수작", "명작", "걸작"][Math.max(r, m)];
}

const apOf = row => {
  const n = row.item?.fields?.["핵심 수치"] || "";
  const ap = Number(n.match(/AP\s*[:+]?\s*(\d+)/i)?.[1]);
  const slots = [/Head|머리/i, /Body|몸통/i, /Arms|팔/i, /Legs|다리/i].map(re => re.test(n));
  return { ap: Number.isFinite(ap) ? ap : 0, slots };
};

// ---------------------------------------------------------------- equipment slots (user 2026-12-10)
/** The sheet's slots: armour by body location, one piece of jewellery, and three weapon slots. */
export const ARMOUR_SLOTS = ["head", "body", "arms", "legs"];
export const WEAPON_SLOTS = ["main", "off", "ranged"];
export const EQUIP_SLOTS = [...ARMOUR_SLOTS, "jewel", ...WEAPON_SLOTS];
const field = (row, k) => String(row.item?.fields?.[k] ?? "");
export const isShield = row => /Shield|방패/i.test(field(row, "품질/특성")) || /방패|shield/i.test(field(row, "하위분류") + " " + (row.item?.english || ""));
export const isWeaponRow = row => !!row.item && (String(row.item.category).startsWith("무기") || isShield(row));
export const isRangedRow = row => isWeaponRow(row) && !isShield(row) && (/원거리|ranged|포병/i.test(field(row, "하위분류")) || /Range /i.test(field(row, "핵심 수치")));
export const isTwoHanded = row => /TWO.?HANDED|양손/i.test(field(row, "하위분류") + " " + field(row, "사용 조건·제한"));
/** Rough weapon worth for the automatic choice: the damage bonus, plus a little for runes and magic. */
export const weaponWorth = row => {
  const m = field(row, "핵심 수치").match(/(?:Damage|피해)\s*[:：]?\s*\+?\s*(?:SB\s*\+?\s*)?(\d+)/i);
  return (m ? Number(m[1]) : 0) + 2 * (row.runes?.length || 0) + (row.item?.magicalArtifact ? 2 : 0);
};
export const shieldRank = row => Number(field(row, "품질/특성").match(/Shield\s*\(?(\d+)/i)?.[1] || (isShield(row) ? 1 : 0));
/** The weapon group of a ranged item, as the battle engine names it ("Bow", "Blackpowder", "Crossbow" …). */
export const rangedGroup = row => { const g = (field(row, "하위분류").split("/")[1] || "").trim(); return g ? g[0].toUpperCase() + g.slice(1).toLowerCase() : ""; };
/** Who may shoot what: the campaign hands in a check built from the rules engine's skills (WFRP 4e: Ranged is an advanced
 *  skill — only crossbows and thrown weapons can be used untrained). Given a state, it returns a test for one item row. */
let rangedCheck = () => () => true;
export function setRangedCheck(fn) { rangedCheck = fn || (() => () => true); }
export function canShootRow(state, row) { try { return rangedCheck(state)(row); } catch { return true; } }
/** Which slots an item can go into. */
export function slotsFor(row) {
  if (!row.item) return [];
  if (row.item.category === "방어구" && !isShield(row)) { const { ap, slots } = apOf(row); return ap > 0 || row.item.tiered ? ARMOUR_SLOTS.filter((_, i) => slots[i]) : []; }   // the campaign's AP 0 pieces are worn too (2026-12-14)
  if (isJewellery(row.item)) return ["jewel"];
  if (isShield(row)) return ["off"];
  if (isRangedRow(row)) return ["ranged"];
  if (isWeaponRow(row)) return isTwoHanded(row) ? ["main"] : ["main", "off"];
  return [];
}
/** Fills every slot: a slot the player chose (state.equipLock) keeps that item while it is owned ("none" keeps it empty);
 *  the others take the best owned item — armour by AP, jewellery by runes, main weapon by damage, off hand a shield,
 *  ranged the best ranged weapon. A two-handed main weapon leaves the off hand empty. */
export function autoEquip(state) {
  const rows = ownedItems(state), lock = state.equipLock || {}, slots = {};
  const owned = k => rows.some(r => r.key === k);
  // one thing in one place (2026-12-14: the same sword could be fixed in the main and the off hand); an armour piece may
  // fill every location it covers
  const held = new Set();
  for (const k of EQUIP_SLOTS) if (lock[k] === "none") slots[k] = null;
    else if (lock[k] && owned(lock[k]) && slotsFor(rows.find(r => r.key === lock[k])).includes(k) && (ARMOUR_SLOTS.includes(k) || !held.has(lock[k]))) { slots[k] = lock[k]; if (!ARMOUR_SLOTS.includes(k)) held.add(lock[k]); }
  const taken = new Set(Object.values(slots).filter(Boolean));
  const pick = (k, list, worth) => { if (k in slots) return; const best = list.filter(r => !taken.has(r.key) || ARMOUR_SLOTS.includes(k)).sort((a, b) => worth(b) - worth(a))[0]; slots[k] = best ? best.key : null; if (best) taken.add(best.key); };
  ARMOUR_SLOTS.forEach((k, i) => pick(k, rows.filter(r => slotsFor(r).includes(k)), r => apOf(r).ap + (r.runes?.length || 0) * 0.5 + (/Fine|Durable/.test(field(r, "품질/특성")) ? 0.1 : 0)));
  pick("jewel", rows.filter(r => isJewellery(r.item) && r.runes.length), r => r.runes.length);
  const offFixed = rows.some(r => r.key === slots.off);   // a chosen off-hand item: no two-handed weapon in the main hand
  pick("main", rows.filter(r => slotsFor(r).includes("main") && !(offFixed && isTwoHanded(r))), weaponWorth);
  const main = rows.find(r => r.key === slots.main);
  if (main && isTwoHanded(main)) slots.off = null;
  pick("off", rows.filter(r => isShield(r)), shieldRank);
  // a ranged weapon the character can actually shoot comes first (user 2026-12-10: a pit fighter given a pistol)
  const shoots = (() => { let f; try { f = rangedCheck(state); } catch { f = null; } return r => { try { return f ? f(r) : true; } catch { return true; } }; })();
  pick("ranged", rows.filter(r => slotsFor(r).includes("ranged")), r => weaponWorth(r) + (shoots(r) ? 1000 : 0));
  state.equipSlots = slots;
  const keep = new Set(Object.values(slots).filter(Boolean));
  for (const r of rows) if (isBanner(r.item) && (state.equipped || []).includes(r.key)) keep.add(r.key);   // a carried battle standard stays as it was
  state.equipped = rows.filter(r => keep.has(r.key)).map(r => r.key);
  return state;
}
/** Moves an owned item from one character to another (shared company inventory, user 2026-12-10). Runes and the
 *  chosen spec go with it; the giver's row is closed like a sold one. Returns the item's key on the receiver. */
export function transferItem(from, to, key) {
  const row = ownedItems(from).find(r => r.key === key);
  if (!row) throw Error("그 물건을 가지고 있지 않습니다.");
  let newKey;
  const ci = (from.customItems || []).findIndex(x => x.id === key);
  if (ci >= 0) { const [item] = from.customItems.splice(ci, 1); (to.customItems ||= []).push(item); newKey = item.id; }
  else {
    to.extraGear.push({ item: row.name, specId: row.item?.id, given: true });
    newKey = "extra-" + (to.extraGear.length - 1);
    from.sold = [...(from.sold || []), key];
  }
  if (from.runeItems?.[key]) { to.runeItems[newKey] = from.runeItems[key]; delete from.runeItems[key]; }
  if (from.itemSpecs?.[key]) { to.itemSpecs[newKey] = from.itemSpecs[key]; delete from.itemSpecs[key]; }
  for (const [k, v] of Object.entries(from.equipLock || {})) if (v === key) delete from.equipLock[k];
  autoEquip(from); autoEquip(to);
  return newKey;
}

/** The player puts an item in a slot ("auto" hands the slot back to the automatic choice, "none" leaves it empty). */
export function setEquipSlot(state, slot, value) {
  state.equipLock = state.equipLock || {};
  if (value === "auto") delete state.equipLock[slot]; else state.equipLock[slot] = value;
  if (value !== "auto" && value !== "none" && !ARMOUR_SLOTS.includes(slot))   // a weapon put in one hand leaves the other
    for (const k of [...WEAPON_SLOTS, "jewel"]) if (k !== slot && state.equipLock[k] === value) delete state.equipLock[k];
  if (slot === "main" && value !== "auto" && value !== "none") { const row = ownedItems(state).find(r => r.key === value); if (row && isTwoHanded(row)) state.equipLock.off = "none"; }
  if (slot === "off" && value !== "auto" && value !== "none") { const m = ownedItems(state).find(r => r.key === state.equipLock.main); if (m && isTwoHanded(m)) delete state.equipLock.main; }   // the newer choice wins
  return autoEquip(state);
}
