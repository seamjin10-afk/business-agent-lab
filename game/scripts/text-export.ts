/** Every editable text of the game, for the dialogue editor page (docs: CAMPAIGN_DATA.md, 대사 편집), with the context a
 *  writer needs: when an event comes up, what each choice tests and changes, which event follows, and the lines people say
 *  after it (storyReplies / party asides), attached to the event they belong to.
 *  Run: npx tsx scripts/text-export.ts <out.json>. Keys match src/campaign/textEdits.ts ("<table>|<JSON path>"). */
import { readFileSync, writeFileSync } from "fs";
import EVD from "../src/campaign/data/events.json";
import END from "../src/campaign/data/endings.json";
import COMP from "../src/campaign/data/companions.json";
import OMENS from "../src/campaign/data/doom-omens.json";
import EPI from "../src/campaign/data/base-epilogue.json";
import CONFIG from "../src/campaign/data/config.json";
import { applyTextEditsById } from "../src/campaign/textEdits";
import { DIALOGUE_TABLES } from "../src/campaign/partyDialogue";
import { REPLY_TABLES } from "../src/campaign/storyReplies";
import { checkLabel, careerTitle, alignLabel } from "../src/campaign/engine";

type Row = { k: string; c: string; sec: string; f: string; s: string; note?: string };
type Card = { c: string; g: string; t: string; sub: string; when?: string[]; choices?: { check?: string; req?: string[]; fx: string[]; fail?: string[]; win?: string[]; lose?: string[] }[]; next?: string[]; order: number };
const rows: Row[] = [], cards: Record<string, Card> = {};
const REGION: Record<string, string> = { empire: "제국", karaz: "카라즈 앙코르", ulthuan: "울쑤안", any: "어디서나" };
const KIND: Record<string, string> = { main: "본편", scenario: "이야기", common: "일반", payoff: "보상", grudge: "원한", doom: "파멸", major: "대형 퀘스트", system: "시스템" };
const TIER: Record<string, string> = { low: "자주", mid: "보통", high: "드묾" };
const SPECIES: Record<string, string> = { Human: "인간", Dwarf: "드워프", "High Elf": "하이엘프", "Wood Elf": "우드엘프", Halfling: "하플링" };
const RACE: Record<string, string> = { human: "인간", dwarf: "드워프", elf: "엘프" };
const CNAME: Record<string, string> = Object.fromEntries(Object.entries<any>((COMP as any).companions).map(([k, v]) => [k, v.name]));
const POWER: Record<string, string> = { khorne: "코른", nurgle: "너글", slaanesh: "슬라네시", tzeentch: "진치", any: "혼돈" };
const events = (EVD as any).events as any[];
applyTextEditsById("events", events);
const byId = new Map(events.map(e => [e.id, e]));

// where each record (flag) is set, so a condition can say which earlier event it comes from
const setBy = new Map<string, Set<string>>();
const flagsOf = (fx: any): string[] => !fx?.flag ? [] : typeof fx.flag === "string" ? [fx.flag] : Array.isArray(fx.flag) ? fx.flag : Object.keys(fx.flag);
function eachFx(o: any, f: (fx: any) => void) { if (Array.isArray(o)) o.forEach(x => eachFx(x, f)); else if (o && typeof o === "object") { if (o.fx && typeof o.fx === "object") f(o.fx); for (const v of Object.values(o)) eachFx(v, f); } }
for (const e of events) eachFx(e.choices, fx => { for (const fl of [...flagsOf(fx), ...(fx.flagIf ?? []).map((x: any) => x.flag)]) (setBy.get(fl) ?? setBy.set(fl, new Set()).get(fl)!).add(e.id); });
const evName = (id: string) => byId.get(id) ? `「${byId.get(id).title}」(${id})` : id;

function reqText(r: any): string[] {
  if (r == null) return [];
  if (Array.isArray(r)) return r.flatMap(reqText);
  if (typeof r === "object") return [`다음 중 하나: ${r.any.flatMap(reqText).join(" / ")}`];
  let s = String(r).trim(), neg = s.startsWith("!"); if (neg) s = s.slice(1);
  const m = s.match(/^([a-zA-Z]+)(?::([\w-]+))?\s*(>=|<=|==|!=|=|>|<)?\s*(-?\d+)?$/);
  const [, k, sub, op, n] = m ?? [];
  const not = neg ? " 아님" : "";
  switch (k) {
    case "flag": { const from = [...(setBy.get(sub!) ?? [])].slice(0, 3).map(evName).join(", "); return [`${neg ? "기록 없음" : op ? `기록 ${op} ${n}` : "기록 있음"}: ${sub}${from ? ` — ${from}에서 생김` : ""}`]; }
    case "hero": return [`주인공이 ${SPECIES[sub!] ?? sub}${not}`];
    case "species": return [`${SPECIES[sub!] ?? sub} 단원이 있음${not}`];
    case "gold": return [`골드 ${op} ${n}`];
    case "bond": return [`${CNAME[sub!] ?? sub}의 호감 ${op} ${n}`];
    case "joined": return [`${CNAME[sub!] ?? sub}이(가) 정식 동료${not}`];
    case "with": return [`${CNAME[sub!] ?? sub}이(가) 함께 있음${not}`];
    case "met": return [`${CNAME[sub!] ?? sub}을(를) 만난 적 있음${not}`];
    case "rep": return [`${RACE[sub!] ?? sub} 평판 ${op} ${n}`];
    case "mutant": return [sub === "hero" ? "주인공에게 드러난 변이" : sub === "none" ? "가릴 수 없는 변이" : sub === "hard" ? "가리기 힘든 변이" : `드러난 변이가 있는 단원${not}`];
    case "canbecome": return [`누군가 ${sub} 직업으로 전직할 수 있음`];
    case "main": return [`${REGION[sub!] ?? sub} 본편 진행 ${op} ${n}`];
    case "doomTier": return [`파멸 단계 ${op} ${n}`];
    case "doom": return [`파멸 ${op} ${n}`];
    case "title": return [`작위 ${op} ${n}`];
    case "runesmith": return ["룬스미스가 함께 있음"];
    case "corruption": return [`가장 높은 오염 ${op} ${n}`];
    case "grudge": return [sub ? `${RACE[sub] ?? sub}의 원한을 삼` : "어느 종족의 원한을 삼"];
    case "turn": return [`${n}턴 ${op}`];
    case "year": return [`${n}년 차 ${op === ">=" ? "이상" : op}`];
    case "since": return [`${evName(sub!)} 뒤로 ${n}턴 ${op === ">=" ? "이상" : op} 지남`];
    case "region": return [`지역이 ${REGION[sub!] ?? sub}`];
    case "dragontamer": return ["용을 길들일 드레이크마스터가 있음"];
    case "cursed": return ["저주받은 물건을 지님"];
    default: return [String(r)];
  }
}
function fxText(fx: any): string[] {
  if (!fx) return [];
  const out: string[] = [], sg = (n: number) => (n > 0 ? "+" : "") + n;
  if (fx.xp) out.push(`경험 ${sg(fx.xp)}`);
  if (fx.gold) out.push(`골드 ${sg(fx.gold)}`);
  for (const [r, n] of Object.entries<number>(fx.rep ?? {})) out.push(`${RACE[r] ?? r} 평판 ${sg(n)}`);
  if (fx.doom) out.push(`파멸 ${sg(fx.doom)}`);
  if (fx.fame) out.push(`명성 ${sg(fx.fame)}`);
  for (const b of [fx.bond ?? []].flat()) out.push(`${CNAME[b.id] ?? b.id} 호감 ${sg(b.n)}${b.raw ? " (배율 없이 그대로)" : ""}`);
  for (const c of [fx.companion ?? []].flat().filter((c: any) => c.do !== "leave")) out.push(`${CNAME[c.id] ?? c.id} ${({ meet: "만남", join: "동행", leave: "떠남", accept: "정식 합류", part: "결별", realign: "성향 바뀜", die: "죽음" } as any)[c.do] ?? c.do}`);
  if (fx.fight) out.push(`전투${fx.fight.label ? ` 「${fx.fight.label}」` : ""}${fx.fight.enemies?.length ? `: ${fx.fight.enemies.join(", ")}` : fx.fight.table ? ": 지역 적" : ""}`);
  if (fx.exposure) out.push(`오염 노출 (${({ minor: "가벼움", moderate: "보통", major: "중대" } as any)[fx.exposure.level] ?? fx.exposure.level}, ${POWER[fx.exposure.power] ?? "혼돈"})`);
  if (fx.corruption) out.push("오염 판정");
  if (fx.purify) out.push(`오염 −${fx.purify.n}`);
  if (fx.relic) out.push(`유물: ${fx.relic}`);
  if (fx.magicItem) out.push("마법 물품");
  if (fx.cursedRelic) out.push("저주받은 유물");
  if (fx.cleanse) out.push("저주 정화 (골드)");
  if (fx.careerChange) out.push(`전직: ${fx.careerChange}`);
  if (fx.titleUp || fx.title) out.push("작위");
  if (fx.fate) out.push(`운명점 ${sg(fx.fate)}`);
  if (fx.dragonTame) out.push("용 길들이기");
  if (fx.learnRune) out.push("룬 배우기");
  if (fx.gear) out.push("장비");
  if (fx.next) out.push(`다음 사건 → ${evName(fx.next)}`);
  for (const x of fx.nextBy ?? []) out.push(`다음 사건(조건부) → ${evName(x.id)}`);
  for (const x of fx.nextAll ?? []) out.push(`이어질 수 있음 → ${evName(x.id)}`);
  for (const f of flagsOf(fx)) out.push(`기록: ${f}`);
  return out;
}
function label(path: (string | number)[], hasCheck: boolean): string {
  const p = path.map(String), parts: string[] = [];
  for (let i = 0; i < p.length; i++) {
    const k = p[i], n = Number(p[i + 1]);
    if (k === "title") parts.push("제목");
    else if (k === "text" && i === p.length - 1 && parts.length === 0) parts.push("본문");
    else if (k === "variants") { parts.push(`본문 변형 ${n + 1}`); i++; }
    else if (k === "addenda") { parts.push(`덧붙임 ${n + 1}`); i++; }
    else if (k === "okIf") { parts.push(`결과 변형 ${n + 1}`); i++; }
    else if (k === "choices") { parts.push(`선택지 ${n + 1}`); i++; }
    else if (k === "label") { if (p.includes("fight")) parts.push("전투 이름"); else if (parts.length !== 1) parts.push("이름"); }
    else if (k === "ok") parts.push(hasCheck ? "성공" : "결과");
    else if (k === "fail") parts.push("실패");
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
// story order (user 2026-12-13): each region's main line in order, with every event its steps lead to (next / nextAll /
// nextBy, fight results) right after the step, and the events that lead into a step (an envoy who starts the line) just
// before it; those all count as that region's main line on the editor, wherever they happen. Then each major quest's own
// chain, then the rest as before.
const linksOf = (e: any): string[] => { const out: string[] = []; eachFx(e.choices, fx => { if (fx.next) out.push(fx.next); for (const x of [...(fx.nextAll ?? []), ...(fx.nextBy ?? [])]) out.push(x.id); }); return [...new Set(out)].filter(id => byId.has(id) && id !== e.id); };
const placed = new Set<string>(), seq: string[] = [], line = new Map<string, string>();
const visit = (id: string, region: string) => {
  if (placed.has(id)) return; placed.add(id); seq.push(id); line.set(id, region);
  for (const t of linksOf(byId.get(id))) if (byId.get(t).kind !== "main") visit(t, region);
};
for (const region of Object.keys(REGION).filter(r => r !== "any")) {
  const mains = events.filter(e => e.kind === "main" && e.region === region).sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
  for (const m of mains) {
    for (const e of events) if (!placed.has(e.id) && e.kind !== "main" && linksOf(e).includes(m.id)) visit(e.id, region);   // who leads into this step
    visit(m.id, region);
  }
}
for (let grew = true; grew;) {   // events that lead into the line from outside it (an orphan quest step) go just before their target
  grew = false;
  for (const e of events) {
    if (placed.has(e.id) || e.kind === "main") continue;
    const t = linksOf(e).find(id => line.has(id));
    if (!t) continue;
    placed.add(e.id); line.set(e.id, line.get(t)!); seq.splice(seq.indexOf(t), 0, e.id); grew = true;
  }
}
for (const e of events) if (e.kind === "major" && !placed.has(e.id)) { const start = seq.length; visit(e.id, ""); for (const id of seq.slice(start)) line.delete(id); }
const story = [...seq.map(id => byId.get(id)), ...events.filter(e => !placed.has(e.id))];
const lineAt = new Map<string, number>(); { const n: Record<string, number> = {}; for (const id of seq) { const r = line.get(id); if (r) lineAt.set(id, n[r] = (n[r] ?? 0) + 1); } }
let order = 0;
for (const e of story) {
  const when = [...(e.variants ? [] : []), ...reqText(e.req)];
  if (e.tier) when.unshift(`등장 빈도: ${TIER[e.tier] ?? e.tier}${e.repeat ? ` · ${e.repeat}턴 뒤 다시 나올 수 있음` : " · 한 번만"}`);
  if (e.urgent) when.unshift("조건이 맞으면 다음 차례에 먼저 나옴");
  if (e.kind === "main") when.unshift(`${REGION[e.region] ?? e.region} 본편 ${e.order}번째 — 그 지역에서 앞 본편을 끝내면 나옴 (본편은 ${(CONFIG as any).main.fromYear ?? 1}년 차부터)`);
  if (line.get(e.id)) when.unshift(`${REGION[line.get(e.id)!]} 본편 흐름의 ${lineAt.get(e.id)}번째 사건`);
  if (e.kind === "major") when.unshift("대형 퀘스트 — 조건이 맞으면 지도·일지에 열림");
  if (e.chain) { const from = events.filter(x => JSON.stringify(x.choices).includes(`"${e.id}"`)).slice(0, 4).map(x => evName(x.id)); when.unshift(`다른 사건에서 이어짐${from.length ? `: ${from.join(", ")}` : ""}`); }
  cards[e.id] = {
    c: e.id, g: "사건", t: e.title, order: order++,
    sub: line.get(e.id) && e.kind !== "main" ? `본편 · ${REGION[line.get(e.id)!]} · 이어지는 ${KIND[e.kind] ?? e.kind}` : `${KIND[e.kind] ?? e.kind} · ${REGION[e.region] ?? e.region ?? "어디서나"}${e.order ? ` · ${e.order}번째` : ""}`, when,
    choices: e.choices.map((ch: any) => ({
      check: ch.check ? checkLabel(ch.check) : undefined, req: reqText(ch.req),
      fx: [...fxText(ch.ok?.fx), ...(ch.okIf ?? []).flatMap((o: any, j: number) => [`결과 변형 ${j + 1} 조건: ${reqText(o.req).join(" · ")}`, ...fxText(o.fx).map(x => `  ${x}`)])], fail: fxText(ch.fail?.fx), win: fxText(ch.ok?.fx?.fight?.win?.fx), lose: fxText(ch.ok?.fx?.fight?.lose?.fx),
    })),
  };
  walk(e, [], (p, s) => {
    const ch = p[0] === "choices" ? e.choices[p[1] as number] : null;
    rows.push({ k: `events|${JSON.stringify([e.id, ...p])}`, c: e.id, sec: p[0] === "choices" ? `choice:${p[1]}` : "head", f: label(p, !!ch?.check), s });
  });
}
const endings = (END as any).endings as any[];
applyTextEditsById("endings", endings);
for (const e of endings) {
  cards["end-" + e.id] = { c: "end-" + e.id, g: "결말", t: e.title, sub: e.special ? "특별 결말" : "결말", order: order++, when: reqText(e.req) };
  for (const f of ["title", "text"]) if (e[f]) rows.push({ k: `endings|${JSON.stringify([e.id, f])}`, c: "end-" + e.id, sec: "head", f: f === "title" ? "제목" : "본문", s: e[f] });
}
// the base's lines after the ending text (data/base-epilogue.json, table "epilogue", 2026-12-12)
{
  const L = (EPI as any).lines, BN: Record<string, string> = { hospital: "병원", forge: "대장간", training: "훈련장", tavern: "선술집", workshop: "공방" };
  cards["end-base"] = { c: "end-base", g: "결말", t: "결말 · 본거지", sub: "결말 본문 뒤에 붙는 본거지 문장. 지은 건물마다 마지막 단계 문장 하나", order: order++, when: ["본거지를 얻은 판의 결말"] };
  rows.push({ k: `epilogue|${JSON.stringify(["lines", "none"])}`, c: "end-base", sec: "head", f: "건물을 하나도 짓지 않았을 때", s: L.none });
  for (const id of Object.keys(BN)) (L[id] as string[]).forEach((t, i) => rows.push({ k: `epilogue|${JSON.stringify(["lines", id, i])}`, c: "end-base", sec: "head", f: `${BN[id]} ${i + 1}단계`, s: t }));
}
// the omen shown when Doom reaches a darker tier (data/doom-omens.json, table "omens")
for (const [tier, o] of Object.entries<any>((OMENS as any).omens)) {
  const c = "omen-" + tier, name = ["", "불안 (파멸 30)", "암흑 (파멸 60)", "종말 직전 (파멸 85)"][Number(tier)] ?? tier;
  cards[c] = { c, g: "파멸 예고", t: `파멸 단계가 오를 때 · ${name}`, sub: "화면이 잠깐 어두워지며 가운데에 뜨는 문구", order: order++ };
  rows.push({ k: `omens|${JSON.stringify([tier, "title"])}`, c, sec: "head", f: "큰 글자", s: o.title });
  rows.push({ k: `omens|${JSON.stringify([tier, "text"])}`, c, sec: "head", f: "예고 문구", s: o.text });
}
// lines said after an event, attached to that event's card (storyReplies.ts storyReply, partyDialogue.ts sceneAside)
const D: any = DIALOGUE_TABLES, R: any = REPLY_TABLES, TIERW = ["관계 낮음", "관계 보통", "관계 높음"];
const host = (id: string) => (cards[id] && !byId.get(id)?.noAfterLines ? id :   // a scene whose after-lines stay silent in the game lists none
   (cards["orphan-" + id] ??= { c: "orphan-" + id, g: "사건 뒤 대사", t: `사건 ${id}`, sub: "사건을 찾지 못함", order: order++ }).c);
for (const [id, t] of Object.entries<any>(R.lines)) (t as string[]).forEach((s, j) =>
  rows.push({ k: `lines|${JSON.stringify([id, j])}`, c: host(id), sec: "after", f: j === 0 ? "말하는 이" : `선택지 ${j}로 성공한 뒤`, s, note: j === 0 ? "아래 두 줄을 말하는 인물의 이름" : `선택지 ${j}을(를) 고르고 성공(또는 전투 승리)했을 때 이 인물이 한 말`}));
for (const [id, t] of Object.entries<any>(R.personal)) (t as string[]).forEach((s, j) => {
  const who = id.startsWith("k") ? "엘프 주인공에게 안그룬드의 노병이" : "인간 주인공에게 코티크의 시 가드 연락관이";
  rows.push({ k: `personal|${JSON.stringify([id, j])}`, c: host(id), sec: "after", f: `선택지 1 뒤 · ${TIERW[j]}`, s, note: `${who} 하는 말 (위 「선택지 1로 성공한 뒤」 대신)` });
});
for (const [key, t] of Object.entries<any>(R.claim)) { const [id, stance] = key.split("-"); (t as string[]).forEach((s, j) =>
  rows.push({ k: `claim|${JSON.stringify([key, j])}`, c: host(id), sec: "after", f: `${stance === "elf" ? "엘프" : "드워프"} 편을 든 뒤 · ${TIERW[j]}`, s, note: `엘프 주인공일 때 ${id === "u08" ? "드워프 상단주" : "홀의 측량사"}가 하는 말` })); }
for (const [id, t] of Object.entries<any>(D.asides)) { const [elder, target] = t as string[];
  [2, 3, 4].forEach((j, n) => rows.push({ k: `asides|${JSON.stringify([id, j])}`, c: host(id), sec: "after", f: `동료 곁말 ${n + 1} · ${n === 1 ? SPECIES[target] ?? target : SPECIES[elder] ?? elder}`, s: (t as string[])[j], note: `${SPECIES[elder] ?? elder}와 ${SPECIES[target] ?? target}이(가) 함께 있고 신뢰가 아직 낮을 때, 사건 뒤에 주고받는 말` })); }
for (const [a, row] of Object.entries<any>(D.exchanges)) for (const [b, list] of Object.entries<any>(row)) {
  const c = `talk-${a}-${b}`; cards[c] = { c, g: "동료 대화", t: `${SPECIES[a] ?? a} 주인공 ↔ ${SPECIES[b] ?? b} 동료`, sub: "모험 중 아무 때나 · 신뢰가 오를수록 다음 대화", order: order++ };
  list.forEach((pair: string[], i: number) => pair.forEach((s, j) => rows.push({ k: `exchanges|${JSON.stringify([a, b, i, j])}`, c, sec: "head", f: `대화 ${i + 1} · ${j === 0 ? "주인공" : "동료"}`, s })));
}
// lines of events that no longer exist (retired story steps) are not listed
for (let i = rows.length - 1; i >= 0; i--) if (rows[i].c.startsWith("orphan-")) rows.splice(i, 1);
for (const c of Object.keys(cards)) if (c.startsWith("orphan-")) delete cards[c];
// what the game applies now (src/campaign/data/text-edits.json): the editor shows it in place of older saved edits
const TE = JSON.parse(readFileSync(new URL("../src/campaign/data/text-edits.json", import.meta.url), "utf8"));
const keys = new Set(rows.map(r => r.k));
const applied = Object.fromEntries(Object.entries<string>(TE.edits || {}).filter(([k]) => keys.has(k)));
// who wrote each applied line (text-edits.json userKeys / gptKeys): the editor tags them
const gpt: Record<string, string> = Object.fromEntries((TE.gptKeys || []).filter((k: string) => k in applied).map((k: string) => [k, applied[k]]));
const mine: string[] = (TE.userKeys || Object.keys(applied)).filter((k: string) => k in applied);
const gptCandidates: string[] = [];
// companion sheet for the editor's "동료 정보" tab (user 2026-12-12: careers and alignments, to plan new companions)
const CB = (COMP as any).bond;
const companions = Object.entries<any>((COMP as any).companions).map(([id, d]) => ({
  id, name: d.name, gender: d.gender === "female" ? "여" : "남", species: SPECIES[d.species] ?? d.species, career: careerTitle(String(d.careerId)),
  align: alignLabel({ law: d.align?.law ?? 0, good: d.align?.good ?? 0 } as any, false) + (d.alignLater ? ` → ${alignLabel(d.alignLater, false)} (개인 사건으로 개심)` : ""), law: d.align?.law ?? 0, good: d.align?.good ?? 0,
  grudge: d.species === "Dwarf" ? "엘프 주인공이면 호감 0에서 시작" : /Elf/.test(d.species) ? "드워프 주인공이면 호감 0에서 시작" : "",
}));
const bondRules = [`시작 호감 ${CB.start} (엘프·드워프 앙숙이면 ${CB.startGrudge})`, `개인 사건을 모두 동료 쪽으로 고르면 ${CB.perfect}`, `선택지의 약 85%를 동료 성향 쪽으로 고르면 100 (숨은 결말 조건)`, "로맨스: 이성만 · 호감 70 연인 · 90 부부 · 단계마다 받아들일지 고름 · 한 명만"];
writeFileSync(process.argv[2], JSON.stringify({ companions, bondRules, cards: Object.values(cards).sort((x, y) => x.order - y.order), rows, applied, appliedAt: TE.appliedAt ?? Date.now(), gpt, gptCandidates, mine }));
console.log(rows.length, "texts ·", Object.keys(cards).length, "cards · after-lines on events:", rows.filter(r => r.sec === "after" && !r.c.startsWith("orphan")).length, "· orphans:", Object.keys(cards).filter(c => c.startsWith("orphan")));
