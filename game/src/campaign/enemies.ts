// Extra enemy profiles for the campaign, built from the engine's own profiles so they use
// the same rules. Importing this module registers them in D.ENEMY_PROFILES once.
import { D } from "../rules/engine.js";

function derive(baseId: string, id: string, patch: Record<string, any>) {
  if (D.ENEMY_PROFILES.some((p: any) => p.id === id)) return;
  const base = D.ENEMY_PROFILES.find((p: any) => p.id === baseId);
  if (!base) throw new Error(`없는 기반 프로필: ${baseId}`);
  const p = JSON.parse(JSON.stringify(base));
  Object.assign(p, patch, { id, stats: { ...p.stats, ...(patch.stats || {}) } });
  p.baseProfileId ??= base.baseProfileId || baseId;   // its base's portrait on the fight card (2026-12-10)
  p.source = { book: "campaign", note: `${baseId} 기반 임시 수치` };
  D.ENEMY_PROFILES.push(p);
}

/** WFRP 4e core p.339 Elite creature trait: WS +20, BS +20, WP +20 on top of the base profile. */
function elite(baseId: string, id: string, name: string) {
  const base = D.ENEMY_PROFILES.find((p: any) => p.id === baseId);
  if (!base) throw new Error(`없는 기반 프로필: ${baseId}`);
  derive(baseId, id, { name, stats: { WS: base.stats.WS + 20, BS: base.stats.BS + 20, WP: base.stats.WP + 20 }, traits: { ...base.traits, Elite: 1 } });
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === id);
  if (p) p.source = { book: "core4", page: 339, note: `${baseId} + 엘리트(Elite)` };
}

// 용의 산의 정예 용 (사용자 지시 2026-12-09): 드래곤 + 엘리트 특성
elite("dragon", "dragon-elite", "칼레도르의 정예 용");

const weapon = (name: string, damage: number, extra: Record<string, any> = {}) =>
  ({ id: name, name, damage, sb: false, qualities: {}, group: "Basic", reach: "Average", ranged: false, runes: [], ...extra });

// [임시 수치] 초반 적. 이름·능력치는 사용자가 정한 것이 아니라 시험용이다.
derive("elf", "cult-acolyte", { name: "쾌락 컬트 신도", faction: "chaos", stats: { WS: 30, Fel: 40 }, maxWounds: 11, weapons: [weapon("단검", 5, { reach: "Very Short" })] });
derive("elf", "cult-noble", { name: "쾌락 컬트 귀족", faction: "chaos", stats: { WS: 42, I: 52, Fel: 50 }, maxWounds: 13, weapons: [weapon("레이피어", 6, { group: "Fencing", reach: "Long", qualities: { Fast: 1, Impale: 1 } })] });
derive("human", "bandit", { name: "산적", faction: "humans", stats: { WS: 30, BS: 25 }, maxWounds: 11, weapons: [weapon("몽둥이", 5)] });
derive("human", "norse-raider", { name: "노스카 약탈자", faction: "chaos", stats: { WS: 40, S: 40, T: 40 }, maxWounds: 15, weapons: [weapon("도끼", 8)] });

// [임시 수치] 울수안 시나리오 4~5의 드루키(다크엘프). 원서 스탯을 찾으면 교체.
derive("elf", "druchii-corsair", { name: "드루키 해적", faction: "druchii", stats: { WS: 45, BS: 40, WP: 35 }, maxWounds: 14, armour: { head: 0, body: 2, leftArm: 2, rightArm: 2, leftLeg: 0, rightLeg: 0 }, weapons: [weapon("굽은 검", 7)] });
derive("elf", "druchii-assassin", { name: "드루키 암살자", faction: "druchii", stats: { WS: 60, I: 65, Ag: 60, Dex: 50 }, maxWounds: 14, weapons: [weapon("독 단검", 6, { reach: "Very Short", qualities: { Fast: 1 } })] });

// 느카리: 울수안 히든 보스. 일반 파멸 조우의 키퍼 오브 시크릿과 id를 분리한다(이름만 다름, 수치는 원서 키퍼 오브 시크릿 그대로).
derive("keeper-of-secrets", "nkari", { name: "느카리", noDoomBonus: true });
// 파멸 60 이상에서 무작위로 나타나는 느카리 (파멸 사건 dm-nkari, 사용자 지시 2026-12-10: 키퍼 오브 시크릿 대신 느카리) — 울수안 대형 퀘스트와 따로
derive("keeper-of-secrets", "nkari-abroad", { name: "느카리", noDoomBonus: true });
// 반쯤 구속된 느카리 (파멸 60~84): 모든 능력치 -15, 운드 절반 (사용자 규칙 2026-12-08)
{
  const k = D.ENEMY_PROFILES.find((p: any) => p.id === "keeper-of-secrets");
  const stats = Object.fromEntries(Object.entries(k.stats).map(([s, v]) => [s, Math.max(1, (v as number) - 15)]));
  derive("keeper-of-secrets", "nkari-bound", { name: "사슬에 묶인 느카리", noDoomBonus: true, stats, maxWounds: Math.ceil(k.maxWounds / 2) });
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === "nkari-bound");
  if (p) p.source = { book: "campaign", note: "키퍼 오브 시크릿 - 모든 능력치 15, 운드 절반 (말레리온의 사슬)" };
}

// 블랙 오크 = 오크 + 엘리트 특성 (4판 코어 339쪽: WS +20, BS +20, WP +20). 무기·갑옷은 오크 그대로.
elite("orc", "black-orc", "블랙 오크");

// [임시 수치] 위 derive()는 원서 스탯이 없는 적만 쓴다. (블랙 오크는 원서 엘리트 규칙)
export const CAMPAIGN_ENEMIES = ["cult-acolyte", "cult-noble", "bandit", "norse-raider", "black-orc", "druchii-corsair", "druchii-assassin"];

// ---------------------------------------------------------------- 원서 스탯 (번역 자료)
// docs/warhammer-campaign-inputs/2026-12-08/sources/WFRP_제국_젠취컬트와시나리오_전문.md
// (scripts/extract-bestiary.py로 뽑은 data/bestiary.json에서 골라 옮김). 무기 피해는 원문의
// "무기 +N"(근력 보너스 포함 최종값) 그대로, 갑옷은 원문의 방어 수치.

type Stat = [number, number, number, number, number, number, number, number, number, number, number, number]; // M WS BS S T I Ag Dex Int WP Fel W
const KEYS = ["WS", "BS", "S", "T", "I", "Ag", "Dex", "Int", "WP", "Fel"];
const AP = (all: number, legs = all) => ({ head: all, body: all, leftArm: all, rightArm: all, leftLeg: legs, rightLeg: legs });
function book(id: string, name: string, faction: string, page: number, st: Stat, extra: Record<string, any>) {
  if (D.ENEMY_PROFILES.some((p: any) => p.id === id)) return;
  const stats: Record<string, number> = {};
  KEYS.forEach((k, i) => { stats[k] = st[i + 1]; });
  D.ENEMY_PROFILES.push({
    id, name, faction, m: st[0], stats, maxWounds: st[11], size: "Average",
    armour: AP(0), weapons: [], skills: {}, talents: {}, traits: {},
    source: { book: "번역 자료 · 왕좌 뒤의 권력 외", page }, ...extra,
  });
}
const ranged = (name: string, damage: number, group: string, range = 30, extra: Record<string, any> = {}) =>
  ({ id: name, name, damage, sb: false, qualities: {}, group, reach: "Average", ranged: true, range, runes: [], loaded: true, ...extra });

book("ph-cultist", "보라색 손 사교도", "chaos", 28, [4, 43, 44, 36, 39, 33, 35, 29, 39, 37, 26, 12], {
  weapons: [weapon("도끼", 7), ranged("쇠뇌", 9, "Crossbow", 60, { qualities: { Reload: 1 } })],
  skills: { "Melee (Basic)": 54, Dodge: 45, Athletics: 45, "Ranged (Crossbow)": 54 },
});
book("ph-magus", "보라색 손 사교단 마구스", "chaos", 28, [4, 33, 34, 36, 41, 55, 44, 35, 44, 54, 51, 16], {
  weapons: [weapon("곤봉", 7)], traits: { Fear: 2 },
  skills: { "Melee (Basic)": 44, Dodge: 65, Perception: 65 },
});
book("tzeentch-lesser", "젠취의 하급 악마", "chaos", 43, [4, 60, 50, 40, 30, 75, 60, 35, 50, 70, 45, 17], {
  weapons: [weapon("발톱", 9, { group: "Brawling" })], traits: { Champion: 1, Daemonic: 8, Fear: 2, NightVision: 1, Unstable: 1 },
});
book("stormvermin", "스톰버민", "skaven", 91, [5, 55, 25, 35, 35, 55, 50, 30, 30, 25, 20, 11], {
  weapons: [weapon("짧은 창", 7, { group: "Polearm", reach: "Long" })], armour: AP(3), traits: { Infected: 1, NightVision: 1 },
  shield: 2,
});
book("skaven-warrior", "스케이븐 전사", "skaven", 91, [5, 30, 30, 30, 30, 40, 35, 30, 30, 20, 20, 11], {
  weapons: [weapon("검", 7), ranged("투석구", 7, "Sling", 24)], armour: AP(2), traits: { Infected: 1, NightVision: 1, Afraid: 1 },
});
book("thug", "폭력배", "humans", 94, [4, 42, 28, 56, 41, 35, 36, 29, 33, 25, 23, 12], {
  weapons: [weapon("곤봉", 9)],
});
book("pit-fighter", "투기장 투사", "humans", 110, [4, 51, 36, 53, 47, 58, 38, 33, 21, 28, 28, 19], {
  weapons: [weapon("군용 도리깨", 11, { group: "Flail", qualities: { Distract: 1, Wrap: 1 } })], armour: AP(4, 2),
});
// [임시 수치] 황제의 검술대회 결승 상대 (사용자 설계 2026-12-09): 결투사 계열, 1대1
book("tourney-champion", "지난 대회의 챔피언", "humans", 0, [4, 47, 30, 35, 38, 42, 42, 35, 30, 38, 35, 12], {
  weapons: [weapon("결투용 장검", 7, { group: "Fencing", reach: "Long", qualities: { Fast: 1, Impale: 1 } })], armour: AP(1),
});
book("minotaur", "미노타우르스", "chaos", 67, [6, 65, 25, 51, 50, 25, 35, 25, 20, 30, 15, 36], {
  weapons: [weapon("몽둥이", 9), weapon("뿔", 9, { group: "Brawling" })], size: "Large",
  traits: { Belligerent: 1, Fury: 1, Horns: 9, NightVision: 1 },
});
book("doppelganger", "도플갱어", "chaos", 148, [4, 40, 35, 40, 30, 30, 35, 35, 45, 30, 10, 13], {
  weapons: [weapon("발톱", 7, { group: "Brawling" })],
});

// GPT 2026-12-11 (2_enemies): enemies of the mutation detection events — witch hunters, a Swordmaster, a Karak ranger (suggested values)
import REACT_ENEMIES from "./data/enemies-react.json";
for (const e of (REACT_ENEMIES as any).enemies) {
  if (D.ENEMY_PROFILES.some((p: any) => p.id === e.id)) continue;
  D.ENEMY_PROFILES.push({
    size: "Average", skills: {}, talents: {}, traits: {}, ...e,
    weapons: e.weapons.map((w: any) => w.ranged ? ranged(w.name, w.damage, w.group, w.range, { qualities: w.qualities || {} }) : weapon(w.name, w.damage, { group: w.group, reach: w.reach || "Average", qualities: w.qualities || {} })),
    source: { book: "GPT 제안", page: 0, note: e.source },
  });
}
// user 2026-12-13 (Nio act 3 「피로 쓰는 맹세」): the Hrungil hunters — three bands of three rangers and a Runelord, ten
// dwarfs. [제안 수치] A ranger is the core dwarf sheet a little lowered, with a crossbow; a band is three of them as one
// fighter (the engine's Swarm rule, core p.342, at three members instead of five). The Runelord: a rune hammer (magical).
// Tuned with the game's auto battle (2026-12-13): the whole hunt about as hard for four as k03's outpost fight.
derive("dwarf", "hrungil-ranger", {
  name: "흐룽길 레인저", maxWounds: 10, stats: { WS: 35, BS: 30, T: 35 }, armour: AP(1),
  weapons: [weapon("도끼", 7), ranged("쇠뇌", 9, "Crossbow", 60, { qualities: { Reload: 1 } })],
  skills: { "Melee (Basic)": 40, "Ranged (Crossbow)": 35 },
});
{
  const r = D.ENEMY_PROFILES.find((p: any) => p.id === "hrungil-ranger");
  if (r && !D.ENEMY_PROFILES.some((p: any) => p.id === "hrungil-ranger-swarm")) {
    const p = JSON.parse(JSON.stringify(r));
    p.id = "hrungil-ranger-swarm"; p.name = "흐룽길 레인저 무리"; p.maxWounds *= 3;   // no +10 WS (balance: about k03's outpost fight)
    p.traits = { ...p.traits, Swarm: 1 }; p.swarmMembers = 3; p.baseProfileId = r.id; p.footprintSize = "Large";
    p.source = { book: "campaign", note: "흐룽길 레인저 셋을 한 참가자로 (Swarm 특성, 4판 코어 342쪽의 무리 규칙을 셋으로)" };
    D.ENEMY_PROFILES.push(p);
  }
}
derive("dwarf", "dwarf-runelord", {
  name: "룬로드", stats: { WS: 50, BS: 35, S: 40, T: 40, I: 35, Ag: 30, Dex: 60, Int: 50, WP: 70, Fel: 35 }, maxWounds: 14, armour: AP(3),
  weapons: [weapon("룬 망치", 7, { magical: true })], skills: { "Melee (Basic)": 60 },
  traits: { MagicResistance: 3, NightVision: 1 },
});
{
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === "dwarf-runelord");
  if (p) p.source = { book: "campaign", note: "제안 수치: 룬 망치(마법 무기), 갑옷 3, 마법 저항 3" };
}
export const BOOK_ENEMIES = ["ph-cultist", "ph-magus", "tzeentch-lesser", "stormvermin", "skaven-warrior", "thug", "pit-fighter", "minotaur", "doppelganger"];

// 호드 보스 (사용자 설계 2026-12-08): 보스가 서 있는 동안 매 라운드 부하가 빈 열을 메운다.
// 퀵: 전열에서 싸우다 운드 40% 아래면 후열로 빠져 매 턴 15% 회복, 80% 이상이면 전열로 돌아온다.
// 스카스닉: 후열을 지킨다(근접은 1~2열만 닿음) → 원거리 화력을 모아야 잡힌다.
function tag(id: string, extra: Record<string, any>) {
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === id);
  if (p) Object.assign(p, extra);
}
tag("queek", { horde: { units: ["clanrat-swarm", "skaven-warrior", "stormvermin"], perRound: 1, max: 10 }, boss: { retreatBelow: 0.4, returnAbove: 0.8, regen: 0.15 } });
tag("skarsnik", { horde: { units: ["goblin-swarm", "goblin", "goblin"], perRound: 1, max: 10 }, boss: { holdBack: true } });

// 영체 보스 (2026-12-09 user rule): greater daemons take only half the wounds from attacks that are not magical
// (runes, magic items, Sigmar's blessing, spells and daemonic attacks count as magical). Applied in rules/engine.js inflictDamage.
export const GREATER_DAEMONS = ["nkari", "nkari-bound", "nkari-abroad", "keeper-of-secrets", "bloodthirster", "great-unclean-one", "lord-of-change"];
for (const id of GREATER_DAEMONS) {
  const p = D.ENEMY_PROFILES.find((x: any) => x.id === id);
  if (p) p.halfMundane = true;
}
