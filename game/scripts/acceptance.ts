// Acceptance checks for the capstone (2026-12-15): (1) the pre-fight win-rate prediction against real outcomes,
// (2) the battle AI: every battle ends and what it chooses. Run: npm run acceptance
import * as G from "../src/campaign/engine";
import * as B from "../src/campaign/battle";
import * as K from "../src/battle/ranks";
import { C } from "../src/rules/engine.js";
// 1. win-rate prediction: 20 mock battles (as the game), then one real battle on another seed
const fights = [["orc"], ["goblin", "goblin-swarm"], ["orc", "orc"], ["orc", "orc", "goblin-swarm", "orc-swarm"], ["black-orc", "black-orc"], ["chaos-warrior"], ["skarsnik", "black-orc", "goblin-swarm"]];
const rows: [number, number][] = []; let t = 0, n = 0;
for (let i = 0; i < 84; i++) {
  const r: any = G.createRun({ seed: 1000 + i, hero: G.randomCharacter(), companions: [G.randomCharacter(), G.randomCharacter()] });
  for (const m of r.members) { m.state.xp += 1500; G.autoSpend(r, m.state); }
  const f: any = { enemies: fights[i % fights.length], label: "t", background: "battle-town", eventKind: "scenario", doomTier: 0 };
  const json = G.save(r); let w = 0; const t0 = performance.now();
  for (let k = 0; k < 20; k++) if (B.autoBattle(G.load(json), f, (k + 1) * 2654435761 >>> 0).winner === "allies") w++;
  t += performance.now() - t0; n++;
  rows.push([w / 20, B.autoBattle(G.load(json), f, 777000 + i).winner === "allies" ? 1 : 0]);
}
const brier = rows.reduce((a, [p, o]) => a + (p - o) ** 2, 0) / rows.length, base = rows.reduce((a, [, o]) => a + o, 0) / rows.length;
const brier0 = rows.reduce((a, [, o]) => a + (base - o) ** 2, 0) / rows.length;
console.log(`예측 ${rows.length}건 · 20판 계산 평균 ${(t / n / 1000).toFixed(2)}초 · Brier ${brier.toFixed(3)} (늘 평균만 말할 때 ${brier0.toFixed(3)})`);
for (const [lo, hi] of [[0, 0.2], [0.2, 0.5], [0.5, 0.8], [0.8, 1.01]]) { const g = rows.filter(([p]) => p >= lo && p < hi); if (g.length) console.log(`  예측 ${lo * 100}~${Math.min(100, hi * 100)}%: ${g.length}건, 실제 승률 ${Math.round(100 * g.reduce((a, [, o]) => a + o, 0) / g.length)}%`); }
// 2. battle AI: every battle ends; what the AI chooses
const kinds: Record<string, number> = {}; let done = 0, N = 60, stalls = 0, approach = 0;
for (let i = 0; i < N; i++) {
  const r: any = G.createRun({ seed: 3000 + i, hero: G.randomCharacter(), companions: [G.randomCharacter(), G.randomCharacter(), G.randomCharacter()] });
  const b: any = B.createBattle(r, { enemies: fights[i % fights.length], label: "t", background: "battle-town", eventKind: "scenario", doomTier: 0 } as any, i, "auto");
  const form = K.makeFormation(b); let g = 0, last = "", lr = 1;
  while (b.status === "running" && g++ < 4000) {
    if (b.pending) { K.settlePending(b); continue; }
    if (b.round !== lr) { lr = b.round; K.hordeRound(b, form); }
    const cur = C.current(b), key = `${b.round}:${b.turn}:${cur?.id}`; let spent = "";
    if (cur && key !== last) { K.startTurn(form, cur); last = key; spent = K.bossTurn(b, form, cur); }
    if (!cur || K.cannotAct(cur, b) || spent) { K.skipTurn(b, cur); continue; }
    const live = b.actors.find((x: any) => x.id === cur.id), { act, target } = K.aiChoose(b, form, live, {});
    kinds[act.kind] = (kinds[act.kind] || 0) + 1;
    if (act.kind === "swap") approach++;
    if (K.perform(b, form, live, act, target)) K.skipTurn(b, cur);
    K.compact(b, form); K.refreshDoors(b);
  }
  if (b.status !== "running") done++; else stalls++;
}
console.log(`전투 AI: ${N}판 중 ${done}판 끝남, 멈춤 ${stalls} · 고른 행동`, kinds);
