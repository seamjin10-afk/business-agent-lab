"""Story flow map (user 2026-12-12): the order and links of every event — main lines per region, major quests,
companion arcs, party talk and the lines said after events — for the user and for GPT, who rewrote texts without
knowing the order. Run: python3 scripts/story_flow.py  ->  docs/story/flow/story_flow.json + STORY_FLOW.html"""
import json, re, html, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / "docs/story/flow"
E = json.loads((ROOT / "src/campaign/data/events.json").read_text(encoding="utf-8"))["events"]
EDITS = json.loads((ROOT / "src/campaign/data/text-edits.json").read_text(encoding="utf-8"))["edits"]
COMP = json.loads((ROOT / "src/campaign/data/companions.json").read_text(encoding="utf-8"))
CN = {k: v["name"] for k, v in COMP["companions"].items()}
REG = {"empire": "제국", "karaz": "카라즈 앙코르", "ulthuan": "울쑤안", "any": "어디서나", None: "어디서나"}
RACE = {"human": "인간", "dwarf": "드워프", "elf": "엘프"}
by = {e["id"]: e for e in E}
title = lambda i: EDITS.get(f'events|{json.dumps([i, "title"], ensure_ascii=False)}', by[i]["title"]) if i in by else i
name = lambda i: f"「{title(i)}」({i})" if i in by else i


def fxs(o):
    if isinstance(o, list):
        for x in o: yield from fxs(x)
    elif isinstance(o, dict):
        if isinstance(o.get("fx"), dict): yield o["fx"]
        for v in o.values(): yield from fxs(v)


def flags_set(e):
    out = set()
    for fx in fxs(e["choices"]):
        f = fx.get("flag")
        out |= {f} if isinstance(f, str) else set(f or [])
        out |= {x["flag"] for x in fx.get("flagIf", [])}
    return out


def flags_read(e):
    return set(re.findall(r'flag:([\w-]+)', json.dumps(e, ensure_ascii=False)))


def nexts(e):
    out = []
    for fx in fxs(e["choices"]):
        if fx.get("next"): out.append(("바로 이어짐", fx["next"]))
        out += [("조건부로 이어짐", x["id"]) for x in fx.get("nextBy", [])]
        out += [("함께 이어질 수 있음", x["id"]) for x in fx.get("nextAll", [])]
    return list(dict.fromkeys(out))


SET = {e["id"]: flags_set(e) for e in E}
READ = {e["id"]: flags_read(e) - SET[e["id"]] for e in E}
setters = collections.defaultdict(set)
for i, fs in SET.items():
    for f in fs: setters[f].add(i)
readers = collections.defaultdict(set)
for i, fs in READ.items():
    for f in fs: readers[f].add(i)


def companions_in(e):
    out = []
    for fx in fxs(e["choices"]):
        for c in [fx.get("companion") or []][0] if isinstance(fx.get("companion"), list) else [fx.get("companion")] if fx.get("companion") else []:
            out.append(f'{CN.get(c["id"], c["id"])} {({"meet": "만남", "join": "동행", "leave": "떠남", "accept": "정식 합류", "part": "결별"}).get(c["do"], c["do"])}')
    return list(dict.fromkeys(out))


def bonds_in(e):
    n = collections.Counter()
    for fx in fxs(e["choices"]):
        for b in [fx.get("bond") or []][0] if isinstance(fx.get("bond"), list) else [fx.get("bond")] if fx.get("bond") else []:
            n[CN.get(b["id"], b["id"])] += 1
        if fx.get("bondAlign"): n["성향별 동료 전원"] += 1
    return dict(n)


def node(i):
    e = by[i]
    later = sorted({r for f in SET[i] for r in readers[f] if r != i})
    earlier = sorted({s for f in READ[i] for s in setters[f] if s != i})
    return {"id": i, "title": title(i), "kind": e["kind"], "region": REG.get(e.get("region"), e.get("region")), "order": e.get("order"),
            "bundle": bool(e.get("bundle")), "advanceOnLoss": bool(e.get("advanceOnLoss")), "chain": bool(e.get("chain")), "urgent": bool(e.get("urgent")),
            "req": e.get("req"), "next": [f"{k} → {name(x)}" for k, x in nexts(e)],
            "reads_records_from": [name(x) for x in earlier], "records_read_by": [name(x) for x in later],
            "variants_by": [v["req"] for v in e.get("variants", [])], "addenda_by": [a["req"] for a in e.get("addenda", [])],
            "companions": companions_in(e), "bond_changes": bonds_in(e)}


# lines said after events and party talk (from the editor export: rows attached to each event)
TX = json.loads((Path("/tmp") / "never").read_text()) if False else None
REPLY = re.findall(r'^\s+"?([a-z]\d\d|[a-z]+-[\w-]+)"?: \[\s*$', (ROOT / "src/campaign/storyReplies.ts").read_text(encoding="utf-8"), re.M)
ASIDE = re.findall(r'^\s+([a-z]\d\d): \[', (ROOT / "src/campaign/partyDialogue.ts").read_text(encoding="utf-8"), re.M)
TALK_AFTER = [i for i in by if re.match(r'^[uke](04|08|12|16|20|24)$', i)] + ["major-ep-3"]

data = {"_note": "사건 순서와 연계 (자동 생성: game/scripts/story_flow.py). 게임 규칙: 지역마다 본편 1→24가 순서대로 나온다. "
         "같은 시나리오의 다음 단계는 1턴 뒤, 시나리오가 끝나면 정비 1턴 + 2~3턴 뒤 다음 시나리오. bundle=true면 다음 본편이 같은 밤에 바로 이어진다. "
         "본편이 아닌 빈 턴에는 그 지역의 일반·이야기 사건이 등급 가중치(자주3·보통1·드묾0.25)로 무작위로 나온다. urgent는 조건이 맞으면 바로 다음 차례에 먼저 나온다.",
        "main": {}, "major": [], "companions": {}, "chains": [], "party_talk": {}, "after_lines": {}}
for reg in ("ulthuan", "karaz", "empire"):
    data["main"][REG[reg]] = [node(e["id"]) for e in sorted((e for e in E if e["kind"] == "main" and e.get("region") == reg), key=lambda e: e["order"])]
data["major"] = [node(e["id"]) for e in E if e["kind"] == "major" or e["id"].startswith("major-")]
for cid, c in COMP["companions"].items():
    meets = [name(e["id"]) for e in E if any(x.startswith(CN[cid] + " 만남") for x in companions_in(e))]
    joins = [name(e["id"]) for e in E if any(x.startswith(CN[cid] + " 동행") for x in companions_in(e))]
    meets = meets or joins[:1]   # most companions are met by travelling with them for the first time
    arc = [node(i) for i in [f"offer-{cid}"] + sorted(i for i in by if i.startswith(f"p-{cid[:2]}")) + [f"cl-{cid}", f"cl-{cid}-final", f"cr-{cid}", f"mr-{cid}", f"ms-{cid}"] if i in by]
    bond_from = sorted({name(e["id"]) for e in E if CN[cid] in bonds_in(e)})
    data["companions"][CN[cid]] = {"id": cid, "species": c["species"], "region": REG.get(c.get("region"), c.get("region")), "about": c.get("about"),
        "met_in": meets, "travels_in": joins, "formal_join": f"offer-{cid}: 호감 35 이상(엘프 주인공 25, 엘프 단원 30)이고 그 지역 종족 평판을 깎은 본편 선택이 1번 이하(2·3)일 때",
        "arc": arc, "bond_changed_by": bond_from}
mainset = {e["id"] for e in E if e["kind"] in ("main", "major") or e["id"].startswith(("major-", "offer-", "p-", "cl-", "cr-", "mr-", "ms-"))}
seen = set()
for e in E:
    i = e["id"]
    if i in mainset or i in seen: continue
    n = node(i)
    if n["next"] or n["records_read_by"] or n["reads_records_from"] or n["chain"]:
        data["chains"].append(n); seen.add(i)
data["party_talk"] = {
    "exchanges": "동료 대화(talk-주인공종족-동료종족): 종족 쌍마다 3단계. 신뢰 45 미만 → 1, 70 미만 → 2, 그 이상 → 3. 본편 4·8·12·16·20·24번째(지역마다)와 major-ep-3을 성공한 뒤의 쉬는 장면에서, 가장 덜 말한 단원과 한 번씩 나온다.",
    "talk_after_events": [name(i) for i in TALK_AFTER if i in by],
    "asides": "사건 곁말(asides): 그 사건을 선택지 1로 성공했을 때, 그 종족 쌍(연장자 종족·상대 종족)이 함께 있고 신뢰가 70 미만이면 세 줄이 오간다.",
    "aside_events": [name(i) for i in ASIDE if i in by]}
data["after_lines"] = {"rule": "사건 뒤 대사(storyReplies): 본편을 성공(또는 전투 승리)한 뒤 선택지 1·2에 따라 그 장면의 인물이 한마디 한다. personal은 선택지 1 뒤 종족별(카라즈=엘프 주인공에게 안그룬드의 노병, 울쑤안=인간 주인공에게 코티크 연락관) 관계 3단계, claim은 u08·k23에서 엘프 주인공이 편든 쪽에 따라.",
    "events": [name(i) for i in dict.fromkeys(REPLY) if i in by]}
(OUT / "story_flow.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

# HTML view
esc = html.escape
def card(n, show_order=True):
    rows = []
    def li(label, xs):
        if xs: rows.append(f"<div class='r'><b>{esc(label)}</b><ul>{''.join(f'<li>{esc(str(x))}</li>' for x in xs)}</ul></div>")
    flags = []
    if n["bundle"]: flags.append("같은 밤 바로 다음 본편")
    if n["advanceOnLoss"]: flags.append("져도 이야기 진행")
    if n["urgent"]: flags.append("조건이 맞으면 먼저")
    if n["chain"]: flags.append("다른 사건에서만 이어짐")
    li("이어지는 사건", n["next"]); li("이 사건의 기록을 읽는 뒤 사건", n["records_read_by"]); li("앞 사건의 기록이 필요하거나 문장이 갈림", n["reads_records_from"])
    li("동료", n["companions"]); li("호감 변화", [f"{k} ({v}곳)" for k, v in n["bond_changes"].items()])
    if n["variants_by"] or n["addenda_by"]: li("본문이 갈리는 조건", [json.dumps(x, ensure_ascii=False) for x in n["variants_by"] + n["addenda_by"]])
    head = f"{n['order']}. " if show_order and n.get("order") else ""
    return f"<section class='n'><h3>{head}{esc(n['title'])} <small>{esc(n['id'])}</small>{''.join(f'<span class=tag>{esc(t)}</span>' for t in flags)}</h3>{''.join(rows)}</section>"
parts = [f"<h2>지역 본편</h2><p class=lead>{esc(data['_note'])}</p>"]
for reg, ns in data["main"].items():
    parts.append(f"<details open><summary>{esc(reg)} 본편 ({len(ns)})</summary>{''.join(card(n) for n in ns)}</details>")
parts.append(f"<h2>대형 퀘스트</h2><details><summary>{len(data['major'])}개</summary>{''.join(card(n, False) for n in data['major'])}</details>")
parts.append("<h2>동료</h2>")
for nm, c in data["companions"].items():
    parts.append(f"<details><summary>{esc(nm)} · {esc(c['species'])} · {esc(str(c['region']))}</summary><p>{esc(c['about'] or '')}</p>"
                 f"<div class='r'><b>처음 만나는 곳</b><ul>{''.join(f'<li>{esc(x)}</li>' for x in c['met_in'])}</ul></div>"
                 f"<div class='r'><b>함께 다니는 사건</b><ul>{''.join(f'<li>{esc(x)}</li>' for x in c['travels_in'][:30])}</ul></div>"
                 f"<p><b>정식 합류</b> {esc(c['formal_join'])}</p>{''.join(card(n, False) for n in c['arc'])}"
                 f"<div class='r'><b>호감이 바뀌는 사건 ({len(c['bond_changed_by'])})</b><ul>{''.join(f'<li>{esc(x)}</li>' for x in c['bond_changed_by'])}</ul></div></details>")
pt = data["party_talk"]
parts.append(f"<h2>동료끼리의 대화</h2><p>{esc(pt['exchanges'])}</p><div class='r'><b>쉬는 장면이 오는 사건</b><ul>{''.join(f'<li>{esc(x)}</li>' for x in pt['talk_after_events'])}</ul></div>"
             f"<p>{esc(pt['asides'])}</p><div class='r'><b>곁말이 붙은 사건</b><ul>{''.join(f'<li>{esc(x)}</li>' for x in pt['aside_events'])}</ul></div>")
al = data["after_lines"]
parts.append(f"<h2>사건 뒤 대사</h2><p>{esc(al['rule'])}</p><details><summary>대사가 붙은 사건 {len(al['events'])}개</summary><ul>{''.join(f'<li>{esc(x)}</li>' for x in al['events'])}</ul></details>")
parts.append(f"<h2>그 밖의 연쇄 (본편 아닌 사건끼리 이어지는 것)</h2><details><summary>{len(data['chains'])}개</summary>{''.join(card(n, False) for n in data['chains'])}</details>")
page = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>사건 흐름도</title><style>
:root{{color-scheme:light dark;--bg:light-dark(#f6f2ea,#17130f);--p:light-dark(#fffdf8,#221c17);--ink:light-dark(#231a12,#efe6d6);--soft:light-dark(#6d6052,#b3a693);--line:light-dark(#ddd3c2,#3a3027);--brass:light-dark(#8a5a12,#d9a54a)}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}}.w{{max-width:1100px;margin:auto;padding:20px max(4vw,16px) 60px}}
h1{{font-size:clamp(26px,4vw,36px);margin:0}}h2{{margin:28px 0 8px;color:var(--brass)}}.lead{{color:var(--soft)}}details{{background:var(--p);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:8px 0}}summary{{cursor:pointer;font-weight:700}}
.n{{border-top:1px solid var(--line);padding:8px 0}}.n h3{{font-size:16px;margin:4px 0}}.n small{{color:var(--soft);font-weight:400}}.tag{{font-size:11px;border:1px solid var(--line);border-radius:4px;padding:0 6px;margin-left:6px;font-weight:400}}
.r{{display:grid;grid-template-columns:200px 1fr;gap:8px;font-size:13px}}.r b{{color:var(--soft);font-weight:600}}.r ul{{margin:0;padding-left:18px}}@media(max-width:700px){{.r{{grid-template-columns:1fr}}}}
</style></head><body><div class=w><h1>사건 흐름도</h1><p class=lead>사건이 나오는 순서와 서로 이어지는 방식입니다. 「기록」은 앞 사건의 선택이 남기는 표시로, 뒤 사건이 그 기록이 있어야 나오거나 본문이 달라집니다.</p>{''.join(parts)}</div></body></html>"""
(OUT / "STORY_FLOW.html").write_text(page, encoding="utf-8")
print("main", {k: len(v) for k, v in data["main"].items()}, "major", len(data["major"]), "chains", len(data["chains"]), "after", len(al["events"]), "asides", len(pt["aside_events"]))
