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
  return rows.filter(row => !sold.has(row.key)).map(row => ({
    ...row,
    item: row.item?.magicalArtifact ? row.item : (all.find(x => x.id === state.itemSpecs[row.key]) || row.item),
    equipped: state.equipped.includes(row.key),
    runes: (state.runeItems[row.key] || []).map(n => RUNES.find(r => r.No === n)).filter(Boolean),
  }));
}

const apOf = row => {
  const n = row.item?.fields?.["핵심 수치"] || "";
  const ap = Number(n.match(/AP\s*[:+]?\s*(\d+)/i)?.[1]);
  const slots = [/Head|머리/i, /Body|몸통/i, /Arms|팔/i, /Legs|다리/i].map(re => re.test(n));
  return { ap: Number.isFinite(ap) ? ap : 0, slots };
};

/** Equip every weapon/shield and, per body location, the single best armour piece. */
export function autoEquip(state) {
  const rows = ownedItems(state);
  const keep = new Set();
  const best = [null, null, null, null];
  for (const row of rows) {
    if (!row.item) continue;
    if (row.item.category === "방어구") {
      const { ap, slots } = apOf(row);
      if (ap <= 0) continue;
      slots.forEach((on, i) => { if (on && (!best[i] || apOf(best[i]).ap < ap)) best[i] = row; });
    } else if (String(row.item.category).startsWith("무기")) keep.add(row.key);
  }
  best.forEach(row => row && keep.add(row.key));
  // one piece of jewellery per person: the one with the most runes (a plain trinket does nothing, so none is worn)
  const jewel = rows.filter(r => isJewellery(r.item) && r.runes.length).sort((a, b) => b.runes.length - a.runes.length)[0];
  if (jewel) keep.add(jewel.key);
  state.equipped = rows.filter(r => keep.has(r.key)).map(r => r.key);
  return state;
}
