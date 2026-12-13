// Campaign data check + random autoplay.
//   npm run campaign-check            data references + 200 runs with real (auto) battles
//   npm run campaign-check -- --n 2000 --fast   fights decided by a coin weighted by party size
// Prints: broken references, events never seen, endings reached, deaths, Doom, warnings.
import { D, E } from "../src/rules/engine.js";
import R from "../src/rules/rules.json";
import * as G from "../src/campaign/engine";
import { autoBattle } from "../src/campaign/battle";

const args = process.argv.slice(2);
const N = Number(args[args.indexOf("--n") + 1]) || 200;
const FAST = args.includes("--fast");
const VERBOSE = args.includes("--verbose");
const SEED = Number(args.find(a => a.startsWith("--seed="))?.slice(7) ?? 1000);
const PARTY = Number(args[args.indexOf("--party") + 1]) || 4; // 주인공 포함 시작 인원
// --policy good: 선(G)·질서(L) 선택을 고름 / evil: 악(E)·혼돈(C) 선택을 고름 / random(기본)
const POLICY = args.includes("--policy") ? args[args.indexOf("--policy") + 1] : "random";
// --majors: start a major quest from the journal as soon as it opens (as a player would); without it majors are never started
const MAJORS = args.includes("--majors");

// ---------------------------------------------------------------- static data check
const problems: string[] = [];
const ids = new Set(G.events.map(e => e.id));
const enemyIds = new Set(D.ENEMY_PROFILES.map((p: any) => p.id));
const checkFx = (where: string, fx: any) => {
  if (!fx) return;
  if (fx.next && !fx.next.startsWith("@") && !ids.has(fx.next)) problems.push(`${where}: next → 없는 사건 ${fx.next}`);
  if (fx.move && fx.move !== "random" && !G.regions[fx.move]) problems.push(`${where}: move → 없는 지역 ${fx.move}`);
  if (fx.doom < 0 && !fx.doomOverride && !where.startsWith("major")) problems.push(`${where}: Doom 감소는 대형 퀘스트에서만 (${fx.doom})`);
  if (fx.doom > 0 && !fx.doomOverride && !/^(main|major|doom):/.test(where)) problems.push(`${where}: Doom 상승은 메인·대형·파멸 사건에서만 (${fx.doom})`);
  for (const x of [fx.companion ?? []].flat()) if (!G.companionConfig.companions[x.id]) problems.push(`${where}: 없는 동료 ${x.id}`);
  for (const b of [fx.bond ?? []].flat()) if (!G.companionConfig.companions[b.id]) problems.push(`${where}: 없는 동료 관계 ${b.id}`);
  for (const n of fx.nextBy ?? []) if (!ids.has(n.id)) problems.push(`${where}: nextBy → 없는 사건 ${n.id}`);
  if (fx.careerChange && !R.careers.some((c: any) => c.id === fx.careerChange)) problems.push(`${where}: 없는 직업 ${fx.careerChange}`);
  const f = fx.fight;
  if (f) {
    for (const e of f.enemies || []) if (!enemyIds.has(e)) problems.push(`${where}: 없는 적 ${e}`);
    for (const v of f.vary || []) for (const e of v.add || []) if (!enemyIds.has(e)) problems.push(`${where}: 변형에 없는 적 ${e}`);
    if ((f.enemies?.length || 0) > 4) problems.push(`${where}: 적은 4열까지 (${f.enemies.length})`);
    checkFx(where + "/win", f.win?.fx); checkFx(where + "/lose", f.lose?.fx);
  }
};
const seenIds = new Set<string>();
for (const e of G.events) {
  if (seenIds.has(e.id)) problems.push(`중복 id: ${e.id}`);
  seenIds.add(e.id);
  if (e.region && e.region !== "any" && !G.regions[e.region]) problems.push(`${e.id}: 없는 지역 ${e.region}`);
  if (!e.choices?.length) problems.push(`${e.id}: 선택지 없음`);
  if ((e.kind === "main" || e.chain) && e.choices.every(c => c.req)) problems.push(`${e.id}: 조건 없는 선택지가 없음 (이야기가 멈출 수 있음)`);
  e.choices.forEach((c, i) => {
    const w = `${["main", "major", "doom"].includes(e.kind) ? e.kind + ":" : ""}${e.id}#${i + 1}`;
    if (c.check && !c.fail) problems.push(`${w}: 판정이 있으면 fail이 필요`);
    if (c.check?.skill && !E.skillInfo(R, c.check.skill)) problems.push(`${w}: 없는 기술 ${c.check.skill}`);
    checkFx(w, c.ok?.fx); checkFx(w + "/fail", c.fail?.fx); (c.okIf ?? []).forEach((o: any, j: number) => checkFx(`${w}/okIf${j + 1}`, o.fx));
  });
}
for (const [id, r] of Object.entries<any>(G.regions)) {
  r.encounters.forEach((t: any[], i: number) => {
    if (t[t.length - 1].max !== 100) problems.push(`${id} 조우 표 ${i}: 마지막 max가 100이 아님`);
    for (const row of t) for (const e of row.enemies) if (!enemyIds.has(e)) problems.push(`${id} 조우 표 ${i}: 없는 적 ${e}`);
  });
}
console.log(problems.length ? `데이터 문제 ${problems.length}건:\n  ` + problems.join("\n  ") : "데이터 참조: 문제 없음");

// ---------------------------------------------------------------- autoplay
const count = new Map<string, number>();
const endings = new Map<string, number>();
const warnings = new Map<string, number>();
const majors = new Map<string, number>();
let repSum = 0, fallenInFights = 0, turns = 0, doomSum = 0, fights = 0, wins = 0, hires = 0, deaths = 0, stuck = 0;
const t0 = Date.now();
const doomBy = new Map<number, number[]>();
const deathAt = new Map<string, number>();   // where heroes die (2026-12-12)
let corrSum = 0, corrN = 0, mutatedRuns = 0, mutations = 0;   // corruption and mutation (2026-12-11)   // majors done (one per region) → [doom sum, runs, runs that reached 20 years]
const mainSum = new Map<string, number>(), mainVisit = new Map<string, number>(), joined = new Map<string, number>();

for (let i = 0; i < N; i++) {
  const hero = G.randomCharacter();
  const taken = [G.nameOf({ state: hero } as any)];
  const companions = Array.from({ length: PARTY - 1 }, () => { const c = G.randomCharacter({}, taken); taken.push(c.profile.name); return c; });
  const run = G.createRun({ seed: SEED + i, hero, companions });
  let steps = 0;
  for (;;) {
    if (++steps > 2000) { stuck++; console.log(`  막힘: seed ${run.seed} turn ${run.turn}`); break; }
    // a player who took the Angrund envoy's call heads for Karaz Ankor by the map (the call opens the road; 2026-12-10)
    if (run.flags["angrund-enlisted"] && run.region !== "karaz" && G.mainDone(run, run.region) >= G.mainTotal(run.region) && G.mainDone(run, "karaz") < G.mainTotal("karaz") && !G.travelBlock(run) && !G.regionLock(run, "karaz")) G.travel(run, "karaz");
    // and goes back by the map to a region whose story it left unfinished (the envoy now takes the company at once, 2026-12-12)
    const nextHere = ((G as any).events as any[]).find(e => e.kind === "main" && e.region === run.region && e.order === G.mainDone(run, run.region) + 1);
    if (!run.pending && !run.queue.length && (!nextHere || !G.test(run, nextHere.req))) {   // this region's story is done or waits on something else
      const back = run.visited.find((r: string) => r !== run.region && G.mainDone(run, r) < G.mainTotal(r) && !G.regionLock(run, r));
      if (back && !G.travelBlock(run)) G.travel(run, back);
    }
    if (MAJORS && !run.pending && !run.queue.length) for (const e of G.startableMajors(run)) { G.startMajor(run, e.id); break; }
    const s = G.advance(run);
    for (const m of run.members) G.autoSpend(run, m.state); // a player spends XP between events
    if (s.kind === "ended") { endings.set(s.ending.id, (endings.get(s.ending.id) || 0) + 1); if (s.ending.id === "death") { const f = run.fallen.find((x: any) => x.hero); const k = `${f?.cause ?? "?"} @${run.region}`; deathAt.set(k, (deathAt.get(k) || 0) + 1); } break; }
    if (s.kind === "fight") {
      fights++;
      const r = FAST ? coinFight(run) : autoBattle(run, s.fight, run.seed * 31 + steps);
      if (r.winner === "allies") wins++;
      fallenInFights += r.allies.filter(a => a.dead).length;
      G.finishFight(run, r);
      continue;
    }
    count.set(s.view.id, (count.get(s.view.id) || 0) + 1);
    const open = s.view.choices.filter(c => !c.locked);
    const score = (c: any) => !c.align ? 0 : POLICY === "good" ? c.align.good * 2 + c.align.law : POLICY === "evil" ? -c.align.good * 2 - c.align.law : 0;
    const best = Math.max(...open.map(score));
    const pool = POLICY === "random" ? open : open.filter(c => score(c) === best);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? s.view.choices[0];
    if (s.view.id === "@recruit" && !pick.label.startsWith("거절")) hires++;
    const out = G.choose(run, pick.i);
    if (VERBOSE) console.log(`  [${run.turn}] ${s.view.title} → ${pick.label} | ${out.chips.join(", ")}`);
  }
  turns += run.turn; doomSum += run.doom; deaths += run.fallen.length;
  { const all = [...run.members.map(m => m.state), ...(run.heroState ? [run.heroState] : [])]; let any = false; for (const st of all) { corrSum += st.corruption || 0; corrN++; mutations += st.mutations?.length || 0; if (st.mutations?.length) any = true; } if (any) mutatedRuns++; }
  { const n = ["done-nkari", "done-ep"].filter(f => run.flags[f]).length + (run.flags["done-ph"] || run.flags["done-norsca"] ? 1 : 0); const d = doomBy.get(n) ?? [0, 0, 0]; doomBy.set(n, [d[0] + run.doom, d[1] + 1, d[2] + (run.turn >= G.maxTurns() ? 1 : 0)]); }
  for (const k of Object.keys(run.flags)) if (k.startsWith("done-")) majors.set(k, (majors.get(k) || 0) + 1);
  for (const r of Object.keys(run.main || {})) { mainSum.set(r, (mainSum.get(r) || 0) + run.main[r]); if (run.visited.includes(r)) mainVisit.set(r, (mainVisit.get(r) || 0) + 1); }
  for (const [id, c] of Object.entries(run.companions || {})) if ((c as any).stage === "joined") joined.set(id, (joined.get(id) || 0) + 1);
  repSum += Math.max(run.rep.human, run.rep.dwarf, run.rep.elf);
  for (const w of run.warnings) warnings.set(w, (warnings.get(w) || 0) + 1);
}

function coinFight(run: G.Run) {
  const win = Math.random() < 0.35 + 0.12 * run.members.length;
  return { winner: win ? "allies" as const : "enemies" as const, allies: run.members.map(m => ({ memberId: m.id, dead: !win && Math.random() < 0.3 })) };
}

const pct = (n: number) => `${(100 * n / N).toFixed(1)}%`;
console.log(`\n자동 진행 ${N}판, 시작 인원 ${PARTY}명 (${FAST ? "전투는 확률로" : "전투는 실제 자동 전투"}, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
console.log(`  평균 ${(turns / N).toFixed(1)}턴 / 최대 ${G.maxTurns()}턴 · 평균 Doom ${(doomSum / N).toFixed(1)} · 막힘 ${stuck}`);
console.log(`  오염: 단원 평균 ${(corrSum / Math.max(1, corrN)).toFixed(1)}점 · 변이가 생긴 판 ${(mutatedRuns / N * 100).toFixed(1)}% · 변이 ${mutations}개`);
console.log(`  주인공이 쓰러진 곳: ${[...deathAt].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
console.log(`  끝난 때의 파멸(마친 대형 퀘스트 수별, 지역마다 하나): ${[...doomBy.entries()].sort((a, b) => a[0] - b[0]).map(([n, [d, c, full]]) => `${n}개 ${(d / c).toFixed(1)} (${c}판, 스무 해 채움 ${full})`).join(" · ")}`);
console.log(`  전투당 쓰러져 죽은 아군 ${(fallenInFights / Math.max(1, fights)).toFixed(2)}명 (운명점으로 버틴 경우 포함)`);
console.log(`  전투 ${fights}번, 승률 ${fights ? (100 * wins / fights).toFixed(1) : 0}% · 고용 ${hires}번 · 사망 ${deaths}명`);
console.log(`  선택 방식 ${POLICY} · 가장 높은 종족 평판 평균 ${(repSum / N).toFixed(1)} · 대형 퀘스트 성공: ${[...majors].map(([k, v]) => `${k} ${pct(v)}`).join(" · ") || "없음"}`);
console.log(`  결말: ${[...endings].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v)}`).join(" · ")}`);
console.log(`  메인 진행(방문한 판 기준 평균): ${[...mainSum].map(([r, v]) => `${r} ${(v / Math.max(1, mainVisit.get(r) || 1)).toFixed(1)}/${G.mainTotal(r)}`).join(" · ")} · 정식 동료: ${[...joined].map(([k, v]) => `${k} ${pct(v)}`).join(" · ") || "없음"}`);
const never = G.events.filter(e => !count.has(e.id)).map(e => e.id);
console.log(`  한 번도 안 나온 사건 ${never.length}개${never.length ? ": " + never.join(", ") : ""}`);
if (warnings.size) console.log(`  경고:\n    ` + [...warnings].map(([k, v]) => `${k} ×${v}`).join("\n    "));
process.exit(problems.length || stuck ? 1 : 0);
