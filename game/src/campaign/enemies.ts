// Extra enemy profiles for the campaign, built from the engine's own profiles so they use
// the same rules. Importing this module registers them in D.ENEMY_PROFILES once.
import { D } from "../rules/engine.js";

function derive(baseId: string, id: string, patch: Record<string, any>) {
  if (D.ENEMY_PROFILES.some((p: any) => p.id === id)) return;
  const base = D.ENEMY_PROFILES.find((p: any) => p.id === baseId);
  if (!base) throw new Error(`없는 기반 프로필: ${baseId}`);
  const p = JSON.parse(JSON.stringify(base));
  Object.assign(p, patch, { id, stats: { ...p.stats, ...(patch.stats || {}) } });
  p.source = { book: "campaign", note: `${baseId} 기반 임시 수치` };
  D.ENEMY_PROFILES.push(p);
}

const weapon = (name: string, damage: number, extra: Record<string, any> = {}) =>
  ({ id: name, name, damage, sb: false, qualities: {}, group: "Basic", reach: "Average", ranged: false, runes: [], ...extra });

// [임시 수치] 초반 적. 이름·능력치는 사용자가 정한 것이 아니라 시험용이다.
derive("elf", "cult-acolyte", { name: "쾌락 컬트 신도", faction: "chaos", stats: { WS: 30, Fel: 40 }, maxWounds: 11, weapons: [weapon("단검", 5, { reach: "Very Short" })] });
derive("elf", "cult-noble", { name: "쾌락 컬트 귀족", faction: "chaos", stats: { WS: 42, I: 52, Fel: 50 }, maxWounds: 13, weapons: [weapon("레이피어", 6, { group: "Fencing", reach: "Long", qualities: { Fast: 1, Impale: 1 } })] });
derive("human", "bandit", { name: "산적", faction: "humans", stats: { WS: 30, BS: 25 }, maxWounds: 11, weapons: [weapon("몽둥이", 5)] });
derive("human", "norse-raider", { name: "노스카 약탈자", faction: "chaos", stats: { WS: 40, S: 40, T: 40 }, maxWounds: 15, weapons: [weapon("도끼", 8)] });

export const CAMPAIGN_ENEMIES = ["cult-acolyte", "cult-noble", "bandit", "norse-raider"];
