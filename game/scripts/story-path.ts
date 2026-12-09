// Walks each region's main story with the first open choice and won fights, and checks an old save's migration.
//   npx tsx scripts/story-path.ts
import * as G from "../src/campaign/engine";

for (const region of ["ulthuan", "karaz", "empire"]) {
  const run = G.createRun({ seed: 7, hero: G.randomCharacter(), companions: [] });
  (run as any).region = region; run.visited = [region]; run.nextMain = 0;
  const turn0 = run.turn; let steps = 0; const seen: string[] = [];
  while ((run.main?.[region] ?? 0) < 24 && steps++ < 3000) {
    const s = G.advance(run);
    if (s.kind === "ended") { console.log(region, "ended", s.ending.id); break; }
    if (s.kind === "fight") { G.finishFight(run, { winner: "allies", allies: run.members.map(m => ({ memberId: m.id, dead: false })) } as any); continue; }
    const v = s.view; const open = v.choices.filter((c: any) => !c.locked);
    if (/^[uke]\d\d$/.test(v.id)) seen.push(v.id);
    G.choose(run, open[0].i);
    run.doom = 0; for (const m of run.members) m.state.wounds = m.state.maxWounds ?? m.state.wounds;
  }
  console.log(region, "main", run.main?.[region], "turns", run.turn - turn0, "members", run.members.map(m => (m.companion ?? "hero") + (m.temp ? "(임시)" : "")).join(","),
    "flags", Object.keys(run.flags).filter(f => /complete|offer|joined/.test(f)).join(","), "warn", run.warnings.slice(0, 3));
}

// an old save: Ulthuan step 13 done, Karaz 9, old empire sample 3, old flags and personal events
const old = G.createRun({ seed: 9, hero: G.randomCharacter(), companions: [] });
Object.assign(old, { main: { ulthuan: 13, karaz: 9, empire: 3 }, queue: ["ul-14", "@recruit"] });
old.seen = { "ul-13": 40, "kd-d1": 30 };
old.flags = { "kz-heirloom-returned": 1, "kz-gate-held": 1 };
const m = G.load(JSON.stringify(old));
console.log("migrated", m.main, Object.keys(m.flags).join(","), m.queue, m.seen["p-do1"]);
