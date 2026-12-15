// Campaign items added to the v54 catalogue (user design 2026-12-09). Importing this module registers them once.
// Jewellery: ring, amulet and necklace — the same thing in play (one per person, takes talisman runes), only the look differs.
import { CATALOG } from "../rules/engine.js";

const jewel = (id: string, name: string, english: string, gc: number, look: string) => ({
  id, name, english, category: "장신구", zones: [], pricePennies: gc * 240, supplemental: true,
  fields: {
    "구역분류": "공통", "구매가능": "구매 가능", "품목": name, "대분류": "장신구", "하위분류": "장신구", "한글명": name, "원문명": english,
    "가격/가치": `${gc} GC`, "핵심 수치": "-", "품질/특성": "-",
    "효과/규칙 요약": `${look} 룬스미스가 탈리스만 룬을 새길 수 있다. 장신구는 한 사람이 하나만 찬다.`, "스펙 출처": "캠페인",
  },
});

export const JEWELLERY = [
  jewel("acc-ring", "반지", "Jewellery Ring", 5, "손가락에 끼는 금속 고리."),
  jewel("acc-amulet", "부적", "Amulet Charm", 3, "가죽 끈에 매단 금속·돌 조각."),
  jewel("acc-necklace", "목걸이", "Jewellery Necklace", 8, "목에 거는 사슬과 펜던트."),
];
const SUP: any[] = (CATALOG as any).SUPPLEMENTAL_ITEMS;
for (const j of JEWELLERY) if (!SUP.some(x => x.id === j.id)) SUP.push(j);

/** The battle standard sold in every shop (v54 catalogue id 38, a dwarf piece): it carries protection runes. */
export const BANNER_ID = "38";
