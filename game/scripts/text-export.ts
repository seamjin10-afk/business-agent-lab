/** Every editable text of the game, for the dialogue editor page (docs: CAMPAIGN_DATA.md, 대사 편집).
 *  Run: npx tsx scripts/text-export.ts <out.json>. Keys match src/campaign/textEdits.ts ("<table>|<JSON path>"). */
import { writeFileSync } from "fs";
import EVD from "../src/campaign/data/events.json";
import END from "../src/campaign/data/endings.json";
import { applyTextEditsById } from "../src/campaign/textEdits";
import { DIALOGUE_TABLES } from "../src/campaign/partyDialogue";
import { REPLY_TABLES } from "../src/campaign/storyReplies";

type Row = { k: string; g: string; c: string; t: string; sub: string; f: string; s: string };
const out: Row[] = [];
const REGION: Record<string, string> = { empire: "제국", karaz: "카라즈 앙코르", ulthuan: "울쑤안", any: "어디서나" };
const KIND: Record<string, string> = { main: "본편", scenario: "이야기", common: "일반", payoff: "보상", grudge: "원한", doom: "파멸", major: "대형 퀘스트", system: "시스템" };
const SPECIES: Record<string, string> = { Human: "인간", Dwarf: "드워프", "High Elf": "하이엘프", "Wood Elf": "우드엘프", Halfling: "하플링" };

function label(path: (string | number)[]): string {
  const p = path.map(String), parts: string[] = [];
  for (let i = 0; i < p.length; i++) {
    const k = p[i], n = Number(p[i + 1]);
    if (k === "title") parts.push("제목");
    else if (k === "text" && i === p.length - 1 && parts.length === 0) parts.push("본문");
    else if (k === "variants") { parts.push(`본문 변형 ${n + 1}`); i++; }
    else if (k === "addenda") { parts.push(`덧붙임 ${n + 1}`); i++; }
    else if (k === "choices") { parts.push(`선택지 ${n + 1}`); i++; }
    else if (k === "label") { if (p.includes("fight")) parts.push("전투 이름"); else if (parts.length !== 1) parts.push("이름"); }
    else if (k === "ok") parts.push("결과(성공)");
    else if (k === "fail") parts.push("결과(실패)");
    else if (k === "win") parts.push("승리");
    else if (k === "lose") parts.push("패배");
    else if (k === "rare") parts.push("드문 적");
    else if (k === "why") parts.push("호감 사유");
    else if (k === "bond" && !isNaN(n)) i++;
  }
  return parts.join(" · ") || p.join(".");
}
function walk(o: any, path: (string | number)[], visit: (path: (string | number)[], s: string) => void) {
  if (Array.isArray(o)) o.forEach((x, i) => walk(x, [...path, i], visit));
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string" && ["title", "text", "label", "why", "note"].includes(k) && v.trim()) visit([...path, k], v);
    else if (k !== "req" && typeof v === "object") walk(v, [...path, k], visit);
  }
}
const events = (EVD as any).events as any[];
applyTextEditsById("events", events);
for (const e of events) {
  const sub = `${KIND[e.kind] ?? e.kind} · ${REGION[e.region] ?? e.region ?? "어디서나"}${e.order ? ` · ${e.order}번째` : ""}`;
  walk(e, [], (p, s) => {
    const ch = p[0] === "choices" ? e.choices[p[1] as number] : null;   // a choice without a check has one result, not success/failure
    const f = ch && !ch.check ? label(p).replace("결과(성공)", "결과") : label(p);
    out.push({ k: `events|${JSON.stringify([e.id, ...p])}`, g: "사건", c: e.id, t: e.title, sub, f, s });
  });
}
const endings = (END as any).endings as any[];
applyTextEditsById("endings", endings);
for (const e of endings) for (const f of ["title", "text"]) if (e[f]) out.push({ k: `endings|${JSON.stringify([e.id, f])}`, g: "결말", c: e.id, t: e.title, sub: e.special ? "특별 결말" : "결말", f: f === "title" ? "제목" : "본문", s: e[f] });
const D: any = DIALOGUE_TABLES, R: any = REPLY_TABLES;
for (const [a, row] of Object.entries<any>(D.exchanges)) for (const [b, list] of Object.entries<any>(row)) list.forEach((pair: string[], i: number) => pair.forEach((s, j) =>
  out.push({ k: `exchanges|${JSON.stringify([a, b, i, j])}`, g: "동료 대화", c: `${a}-${b}`, t: `${SPECIES[a] ?? a} 주인공 ↔ ${SPECIES[b] ?? b} 동료`, sub: "신뢰에 따라 1→3", f: `대화 ${i + 1} · ${j === 0 ? "주인공" : "동료"}`, s })));
for (const [id, t] of Object.entries<any>(D.asides)) (t as any[]).forEach((s, j) => typeof s === "string" && s &&
  out.push({ k: `asides|${JSON.stringify([id, j])}`, g: "동료 대화", c: `aside-${id}`, t: `사건 ${id} 뒤의 한마디`, sub: "장면 곁말", f: `줄 ${j + 1}`, s }));
for (const [id, t] of Object.entries<any>(R.lines)) (t as string[]).forEach((s, j) =>
  out.push({ k: `lines|${JSON.stringify([id, j])}`, g: "사건 뒤 대사", c: `reply-${id}`, t: `사건 ${id}`, sub: "선택 뒤 인물의 대답", f: j === 0 ? "말하는 이" : `대사 ${j}`, s }));
for (const tbl of ["personal", "claim"]) for (const [id, t] of Object.entries<any>(R[tbl])) (t as string[]).forEach((s, j) =>
  out.push({ k: `${tbl}|${JSON.stringify([id, j])}`, g: "사건 뒤 대사", c: `${tbl}-${id}`, t: `사건 ${id}`, sub: tbl === "personal" ? "종족 관계에 따른 대답" : "소유권 다툼", f: `관계 ${j + 1}단계`, s }));
writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length, "texts", Object.entries(out.reduce((a: any, r) => (a[r.g] = (a[r.g] || 0) + 1, a), {})));
