"""Builds the three-region integrated scenario (docs/story/WFRP_THREE_REGIONS_INTEGRATED.ko.md, 2026-12-09)
into game/src/campaign/data/events.json:

- main story U01-U24 (ulthuan), K01-K24 (karaz), E01-E24 (empire)
- major quests UG (N'Kari), KG (Eight Peaks), EP (Purple Hand), EN (Norsca)
- companions' formal-join offers, 21 personal events, departure (CL) and reunion (CR) per companion
- 12 reward / cost events

The document's structured parts (choices, checks, fights, effects, records, bonds) are parsed; rules
written only in its prose ("후속" lines) are applied from OVERLAY below. It replaces the older
build-ulthuan.py / build-karaz.py content. Run: python3 scripts/build-integrated.py
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ko_terms import normalize  # noqa: E402  Total War Korean proper nouns

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT.parent / "docs/story/WFRP_THREE_REGIONS_INTEGRATED.ko.md"
EVP = ROOT / "src/campaign/data/events.json"
REGP = ROOT / "src/campaign/data/regions.json"

REGION = {"U": "ulthuan", "K": "karaz", "E": "empire"}
RACE = {"엘프": "elf", "드워프": "dwarf", "인간": "human"}
SKILL = {"지휘": "Leadership", "지각": "Perception", "항해": "Sail", "치료": "Heal", "추적": "Track", "직감": "Intuition",
         "은신(도시)": "Stealth (Urban)", "소문": "Gossip", "매력": "Charm", "감정": "Evaluate", "위협": "Intimidate", "흥정": "Haggle",
         "침착": "Cool", "인내": "Endurance", "등반": "Climb"}
STATS = {"Dex", "WS", "BS", "S", "T", "I", "Ag", "Int", "WP", "Fel"}
DIFF = {"아주 쉬움": "very-easy", "쉬움": "easy", "보통": "average", "도전": "challenging", "어려움": "difficult", "힘듦": "hard", "아주 힘듦": "very-hard"}
EASIER = {"very-hard": "hard", "hard": "difficult", "difficult": "challenging", "challenging": "average", "average": "easy", "easy": "very-easy", "very-easy": "very-easy"}
ALIGN = {"선": "G", "악": "E", "질서·선": "LG", "질서·중립": "L", "질서·악": "LE", "혼돈·선": "CG", "혼돈·악": "CE", "혼돈·중립": "C", "중립": None}
WHO = {"레온": "leon", "이실렌": "isilen", "카엘라": "kaela", "도린": "dorin", "도린 구리못": "dorin", "가름": "garm", "가름 잿수염": "garm",
       "엘제": "elze", "엘제 브란트": "elze", "마르텐": "marten", "마르텐 볼프": "marten"}
NAME = {"leon": "레온", "isilen": "이실렌", "kaela": "카엘라", "dorin": "도린", "garm": "가름", "elze": "엘제", "marten": "마르텐"}
PERSONAL = {"LE": "leon", "IS": "isilen", "CA": "kaela", "DO": "dorin", "GA": "garm", "EL": "elze", "MA": "marten"}

# companions: temporary spans (join at the first step, back to their own work after the last), the formal offer
# step and its extra condition (document's companion table)
COMPANIONS = {
    "leon": ("U", [(1, 4), (5, 8), (10, 12)], 12, ["flag:u-leon-case-settled"]),
    "isilen": ("U", [(6, 8), (9, 12), (15, 16), (19, 24)], 24, [{"any": ["flag:u-physical-evidence", "flag:u-witness-protected"]}]),
    "kaela": ("U", [(13, 16), (17, 24)], 24, []),
    "dorin": ("K", [(2, 4), (6, 8), (9, 12), (13, 16), (17, 20)], 20, ["flag:k-dorin-duty-settled"]),
    "garm": ("K", [(11, 12), (14, 16), (19, 24)], 24, []),
    "elze": ("E", [(2, 4), (7, 8), (9, 16)], 16, [{"any": ["flag:e-reya-safe", "flag:e-reya-transfer"]}]),
    "marten": ("E", [(17, 20), (21, 24)], 24, []),
}

# rules that the document gives only in its prose (후속 lines)
ANYF = lambda *f: {"any": [f"flag:{x}" for x in f]}
OVERLAY = {
    "U22": {"alt": (0, ANYF("u-sprite-route", "u-watch-maintained"), "challenging")},
    "U23": {"doom_lose": (0, 8), "doom_choice": (1, 8)},
    "K13": {"alt_easier": (0, "flag:k-gate-braced")},
    "K15": {"vary": (0, [{"req": "flag:k-fallen-returned", "add": ["clanrat-swarm"]}, {"req": "!flag:k-breach-blocked", "add": ["clanrat-swarm"]}])},
    "E13": {"lose_next": (0, "e13-rescue")},
    "E16": {"vary": (0, [{"req": "flag:e-gate-charge-found", "drop": ["pit-fighter"]}])},
    "E21": {"vary": (0, [{"req": "flag:e-norse-route", "drop": ["norse-raider"]}])},
    "E22": {"alt": (0, ANYF("e-beacons-lit", "e-civilian-muster"), "challenging")},
    "E23": {"vary": (0, [{"req": "flag:e22-setback", "add": ["human-swarm"]}, {"req": "flag:e-side-gate", "add": ["human"]}]),
            "doom_lose": (0, 8), "doom_choice": (1, 8)},
}
# steps whose text continues straight into the next (2026-12-09 user rule: split everything else so time can pass between steps)
# Result lines in the document that are rules for the builder, not prose (2026-12-09): the player reads these instead.
TEXT_FIX = {
    "k02#0.fail": "손재주로는 풀지 못해, 현장을 우회하고 공식 지원을 요청하는 길을 택한다.",
    "k13#0.fail": "손재주로는 풀지 못해, 현장을 우회하고 공식 지원을 요청하는 길을 택한다.",
    "k13#2.ok": "전당 일부를 잃지만 일꾼을 위험한 장치에 밀어 넣지 않는다. 나중에 되찾을 수 있는 유품이 그만큼 줄어든다.",
    "e22#2.ok": "군수품 손실은 적지만, 모험단이 위험한 측면을 맡느라 다음 싸움에 적이 하나 더 붙는다.",
    "major-ep#0.ok": "원정이 곧바로 시작된다. 바깥 초소와 관문을 모두 지켜 냈다면 수비대가 후방을 맡아 주고, 그렇지 않다면 좁은 우회로로 들어가야 한다.",
    "major-ep#1.ok": "원정은 잠시 미뤄 둔다. 준비가 되면 다시 나설 수 있다.",
    "major-ph#0.ok": "합동 수사가 곧바로 시작된다. 도시가 이미 함락되었다면 남은 제국군과 현지 저항 세력이 도시를 되찾는 작전도 함께 벌인다.",
    "major-ph#1.ok": "지금은 손을 대지 않는다. 보라색 손은 아직 소환 의식을 서두르지 않는다.",
    "major-ph-2#1.ok": "의심 가는 세포 조직에 경고만 흘리고 물러난다. 사교도들은 더 깊이 숨어든다.",
    "major-norsca#0.ok": "북방 방어전이 곧바로 이어진다. 봉화를 올리고 민병을 모아 두었다면 지원군이 제때 닿을 것이다.",
    "major-norsca#1.ok": "지금은 북쪽으로 가지 않는다. 노스카의 배들은 아직 수평선 너머에 있다.",
    "major-norsca-2#2.ok": "구조는 끝내 반쪽에 그쳤다. 모험단은 물러나 다시 때를 기다린다.",
}


def apply_text_fix(events):
    by = {e["id"]: e for e in events}
    for key, text in TEXT_FIX.items():
        eid, rest = key.split("#")
        idx, part = rest.split(".")
        by[eid]["choices"][int(idx)][part]["text"] = text


BUNDLE = {"U21", "U22", "K21", "E09", "E12", "E13", "E14", "E15"}   # only the links the text runs straight on (same night); every other step is its own small event


def esc_text(t):
    return t.strip()


def parse_fx(s, region_race=None):
    """Effect line → fx dict. Prose after the listed effects is ignored."""
    fx = {}
    m = re.search(r"XP \+(\d+)", s)
    if m: fx["xp"] = int(m.group(1))
    m = re.search(r"골드 ([+-]\d+)", s)
    if m: fx["gold"] = int(m.group(1))
    for race, n in re.findall(r"(엘프|드워프|인간) 평판 ([+-]\d+)", s):
        fx.setdefault("rep", {})[RACE[race]] = int(n)
    m = re.search(r"Doom ([+-]\d+)", s)
    if m: fx["doom"] = int(m.group(1))
    m = re.search(r"명성 \+(\d+)", s)
    if m: fx["fame"] = int(m.group(1))
    un = re.findall(r"기록 지우기 「(.*?)」", s)
    flags = [f for f in re.findall(r"기록 「(.*?)」", s) if f not in un]
    s2 = re.sub(r"기록 지우기 「.*?」", "", s)
    flags = re.findall(r"기록 「(.*?)」", s2)
    if flags: fx["flag"] = flags if len(flags) > 1 else flags[0]
    if un: fx["unflag"] = un if len(un) > 1 else un[0]
    bonds = []
    for who, n, key in re.findall(r"([가-힣]+(?: [가-힣]+)?) 관계 ([+-]\d+)\(「(.*?)」", s):
        cid = WHO.get(who) or WHO.get(who.split()[-1])
        if cid: bonds.append({"id": cid, "n": int(n), "key": key, "why": key})
    if bonds: fx["bond"] = bonds if len(bonds) > 1 else bonds[0]
    return fx


def split_result(line):
    """'결과: TEXT → 효과: FX' → (text, fx)."""
    body = re.sub(r"^\s*-\s*(결과|성공|실패|승리|패배|처치만 구간|최종 성공)\s*:?\s*", "", line)
    if "→ 효과:" in body:
        text, eff = body.split("→ 효과:", 1)
    elif "→" in body:
        text, eff = body.split("→", 1)
    else:
        text, eff = body, ""
    return esc_text(text), parse_fx(eff)


def parse_choice_head(line):
    m = re.match(r"\s*\d+\.\s*(.*)$", line)
    head = m.group(1)
    tags = re.findall(r"\[(.*?)\]", head)
    label = re.sub(r"\s*\[.*?\]", "", head).strip()
    ch = {"label": label}
    for t in tags:
        k, _, v = t.partition(":")
        k, v = k.strip(), v.strip()
        if k == "성향":
            a = ALIGN.get(v)
            if a: ch["align"] = a
        elif k == "판정":
            what, diff = [x.strip() for x in v.split(",")]
            ch["check"] = ({"stat": what} if what in STATS else {"skill": SKILL[what]}) | {"diff": DIFF[diff]}
        elif k == "조건":
            g = re.match(r"골드 ≥(\d+)", v)
            if g: ch["req"] = f"gold>={g.group(1)}"
    return ch


def label_bonds(o, why):
    """Bond lines in the document carry only an id; the player sees the choice that caused them."""
    if isinstance(o, dict):
        if "key" in o and "why" in o and o["why"] == o["key"]: o["why"] = why
        for v in o.values(): label_bonds(v, why)
    elif isinstance(o, list):
        for v in o: label_bonds(v, why)


def parse_choices(lines):
    out = _parse_choices(lines)
    for ch in out:
        w = ch["label"].rstrip(".")
        label_bonds(ch, w if len(w) <= 28 else w[:27] + "…")
    return out


def _parse_choices(lines):
    """The numbered choices with their result bullets (and nested fight results)."""
    out, cur, fight, sub = [], None, None, None
    for ln in lines:
        if re.match(r"\s*\d+\.\s", ln) and not ln.startswith("   "):
            cur = parse_choice_head(ln); out.append(cur); fight = None; continue
        if cur is None: continue
        st = ln.strip()
        if st.startswith("- 전투("):
            m = re.match(r"- 전투\(적: (.*?) / 이름: (.*?) / 배경: (.*?)\)", st)
            ens = []
            for e in m.group(1).split(","):
                e = e.strip(); n = 1
                mm = re.match(r"(\S+) ×(\d+)", e)
                if mm: e, n = mm.group(1), int(mm.group(2))
                ens += [e] * n
            fight = {"enemies": ens, "label": m.group(2).strip(), "background": m.group(3).strip()}
            # a fight under "성공:" belongs to that result, otherwise to the choice itself
            if sub is not None and ln.startswith("   ") and not ln.startswith("      "):
                pass
            target = cur.setdefault(sub or "ok", {"text": "", "fx": {}}) if sub else cur.setdefault("ok", {"text": "", "fx": {}})
            target["fx"]["fight"] = fight
            continue
        if fight is not None and (st.startswith("- 승리") or st.startswith("- 패배")):
            text, fx = split_result(st)
            nxt = re.search(r"(UG\d|KG\d|EP\d|EN\d)(?:으)?로 즉시 이어짐", st)
            if nxt: fx["next"] = MAJOR_ID[nxt.group(1)]
            fight["win" if st.startswith("- 승리") else "lose"] = {"text": text, "fx": fx}
            continue
        if st.startswith("- 결과") or st.startswith("- 성공"):
            text, fx = split_result(st)
            if "fight" in str(fx): pass
            cur["ok"] = {"text": text, "fx": fx}; sub = "ok"; fight = None
            nxt = re.search(r"(UG\d|KG\d|EP\d|EN\d)(?:으)?로 즉시 이어짐", st)
            if nxt: cur["ok"]["fx"]["next"] = MAJOR_ID[nxt.group(1)]
            continue
        if st.startswith("- 실패"):
            text, fx = split_result(st)
            cur["fail"] = {"text": text, "fx": fx}; sub = "fail"; fight = None
            nxt = re.search(r"(UG\d|KG\d|EP\d|EN\d)(?:으)?로 즉시 이어짐", st)
            if nxt: cur["fail"]["fx"]["next"] = MAJOR_ID[nxt.group(1)]
            continue
    # a fight directly under 성공/실패: its bullets came after; fix results where a fight sits in ok but "성공" text was set
    return out


def sections(text):
    """(heading, body lines) for every ### heading."""
    parts, head, body = [], None, []
    for ln in text.splitlines():
        if ln.startswith("## ") or ln.startswith("### "):
            if head: parts.append((head, body))
            head, body = ln, []
        else:
            body.append(ln)
    if head: parts.append((head, body))
    return parts


def field(body, name):
    for ln in body:
        if ln.startswith(name + ":"):
            return ln.split(":", 1)[1].strip()
    return ""


def choice_lines(body):
    try:
        i = next(k for k, ln in enumerate(body) if ln.startswith("선택지:"))
    except StopIteration:
        return []
    out = []
    for ln in body[i + 1:]:
        if re.match(r"^(동료|후속|분기 기록|종결|정산 금액|재시도|전투 변형|이 사건|UG의|원서|공통):", ln) or ln.startswith("이 사건은"):
            break
        out.append(ln)
    return out


MAJOR_ID = {"UG1": "major-nkari", "UG2": "major-nkari-2", "UG3": "major-nkari-bound", "KG1": "major-ep", "KG2": "major-ep-2", "KG3": "major-ep-3",
            "EP1": "major-ph", "EP2": "major-ph-2", "EP3": "major-ph-3", "EN1": "major-norsca", "EN2": "major-norsca-2", "EN3": "major-norsca-3"}


def terminal_results(ch):
    """Where a choice really ends: fight win/lose instead of the result that starts the fight."""
    res = []
    for k in ("ok", "fail"):
        r = ch.get(k)
        if not r: continue
        f = r["fx"].get("fight")
        if f:
            for w in ("win", "lose"):
                f.setdefault(w, {"text": "", "fx": {}})
                res.append(f[w])
        else:
            res.append(r)
    return res


def add_companion(fx, cid, do):
    cur = fx.get("companion")
    item = {"id": cid, "do": do}
    fx["companion"] = [*([cur] if isinstance(cur, dict) else cur or []), item] if cur else item


def build():
    text = DOC.read_text(encoding="utf-8")
    secs = sections(text)
    events, scen_names, scen_bg = [], {r: [] for r in REGION.values()}, {}
    cur_scen, cur_person = None, None
    personal, payoffs, majors_raw = [], [], {}
    for head, body in secs:
        m = re.match(r"### 시나리오 (\d+) — (.*?) \(([UKE])\d+~", head)
        if m:
            cur_scen = (m.group(3), int(m.group(1)))
            scen_names[REGION[m.group(3)]].append({"id": f"{m.group(3).lower()}{m.group(1)}", "name": m.group(2)})
            scen_bg[cur_scen] = field(body, "배경").split()[0] if field(body, "배경") else "event-road"
            continue
        m = re.match(r"### 단계 ([UKE])(\d+)\. (.*)", head)
        if m:
            reg, num, title = m.group(1), int(m.group(2)), m.group(3).strip()
            sid = f"{reg}{num:02d}"
            ev = {"id": sid.lower(), "kind": "main", "region": REGION[reg], "order": num, "scenario": f"{reg.lower()}{cur_scen[1]}",
                  "bg": scen_bg.get(cur_scen, "event-road"), "title": title, "text": field(body, "상황"),
                  "choices": parse_choices(choice_lines(body)), "advanceOnLoss": True}
            if sid in BUNDLE: ev["bundle"] = True
            events.append(ev)
            continue
        m = re.match(r"### (UG|KG|EP|EN)(\d)\. (.*)", head)
        if m:
            majors_raw[m.group(1) + m.group(2)] = {"title": m.group(3).strip(), "text": field(body, "상황"), "bg": field(body, "배경") or "event-road",
                                                    "choices": parse_choices(choice_lines(body))}
            continue
        m = re.match(r"### (레온|이실렌|카엘라|도린 구리못|가름 잿수염|엘제 브란트|마르텐 볼프)$", head)
        if m:
            cur_person = WHO[m.group(1)]; continue
        m = re.match(r"### 개인 단계 ([A-Z]{2})(\d)\. (.*?)(?: — 깊은 신뢰)?$", head)
        if m:
            cid = PERSONAL[m.group(1)]
            cond = field(body, "발생 조건")
            req = [f"joined:{cid}"]
            deep = re.search(r"관계 ≥(\d+)", cond)
            req.append(f"bond:{cid}>={deep.group(1)}" if deep else f"bond:{cid}>=20")
            for f in re.findall(r"「(.*?)」 없음", cond): req.append(f"!flag:{f}")
            for f in re.findall(r"기록 「(.*?)」 있음", cond): req.append(f"flag:{f}")
            ev = {"id": f"p-{m.group(1).lower()}{m.group(2)}", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 3,
                  "title": f"{NAME[cid]} — {m.group(3).strip()}", "text": field(body, "상황"), "req": req, "choices": parse_choices(choice_lines(body))}
            if "제국의 숲길" in cond: ev["region"] = "empire"
            personal.append(ev)
            continue
        m = re.match(r"### 후속 단계 ([UKE])([BD])(\d)\. (.*)", head)
        if m:
            reg = m.group(1); cond = field(body, "발생 조건")
            req = []
            for part in [x.strip() for x in cond.rstrip(".").split(",")]:
                f = re.fullmatch(r"「(.*?)」 없음", part)
                if f: req.append(f"!flag:{f.group(1)}"); continue
                f = re.fullmatch(r"「(\S+) 또는 (\S+)」", part)
                if f: req.append({"any": [f"flag:{f.group(1)}", f"flag:{f.group(2)}"]}); continue
                f = re.fullmatch(r"「(.*?)」", part)
                if f: req.append(f"flag:{f.group(1)}"); continue
                f = re.fullmatch(r"(엘프|드워프|인간) 평판 ≥(\d+)", part)
                if f: req.append(f"rep:{RACE[f.group(1)]}>={f.group(2)}")
            bg = field(body, "배경").split()[0] if field(body, "배경") else "event-market"
            payoffs.append({"id": f"pay-{reg.lower()}{m.group(2).lower()}{m.group(3)}", "kind": "payoff", "region": REGION[reg], "bg": bg, "weight": 2,
                            "title": m.group(4).strip(), "text": field(body, "상황"), "req": req, "choices": parse_choices(choice_lines(body))})
            continue
    return events, majors_raw, personal, payoffs, scen_names


def apply_overlay(events):
    by = {e["id"].upper(): e for e in events}
    for sid, rules in OVERLAY.items():
        ev = by[sid]
        for k, v in rules.items():
            if k == "alt":
                i, req, diff = v; ev["choices"][i]["check"]["alt"] = {"req": req, "diff": diff}
            elif k == "alt_easier":
                i, req = v; c = ev["choices"][i]["check"]; c["alt"] = {"req": req, "diff": EASIER[c["diff"]]}
            elif k == "doom_lose":
                i, n = v; ev["choices"][i]["ok"]["fx"]["fight"]["lose"]["fx"]["doom"] = n
            elif k == "doom_choice":
                i, n = v; ev["choices"][i]["ok"]["fx"]["doom"] = n
            elif k == "vary":
                i, rows = v; ev["choices"][i]["ok"]["fx"]["fight"]["vary"] = rows
            elif k == "lose_next":
                i, nid = v; ev["choices"][i]["ok"]["fx"]["fight"]["lose"]["fx"]["next"] = nid
    # E13: a lost fight still leaves a rescue check before the coup (document 후속)
    extra = [{"id": "e13-rescue", "kind": "doom", "region": "any", "chain": True, "bg": "event-empire-town",
              "title": "늦어진 구조", "text": "도플갱어를 놓쳤다. 표범 기사들의 도움을 받아 다친 진짜 백작을 살려 경호대에 넘겨야 한다.",
              "choices": [{"label": "백작을 치료하며 경호대에 인계한다", "check": {"skill": "Heal", "diff": "difficult"},
                           "ok": {"text": "백작은 살아남았다. 정변은 막을 수 있다.", "fx": {"flag": "e-count-saved"}},
                           "fail": {"text": "구조가 늦었다. 진짜 백작이 죽고 정변이 일어났다.", "fx": {"flag": "e-city-captured", "doom": 8}}}]}]
    return extra


def companions(events):
    by = {e["id"].upper(): e for e in events}
    offers = []
    for cid, (reg, spans, offer, cond) in COMPANIONS.items():
        for n, (a, b) in enumerate(spans):
            for ch in by[f"{reg}{a:02d}"]["choices"]:
                ch.setdefault("ok", {"text": "", "fx": {}})
                add_companion(ch["ok"]["fx"], cid, "join")
                if "fail" in ch: add_companion(ch["fail"]["fx"], cid, "join")
            for ch in by[f"{reg}{b:02d}"]["choices"]:
                for r in terminal_results(ch):
                    add_companion(r["fx"], cid, "leave")
                    if b == offer:
                        r["fx"].setdefault("nextAll", []).append({"req": [f"recruit:{cid}", *cond], "id": f"offer-{cid}"})
        offers.append({"id": f"offer-{cid}", "kind": "scenario", "region": "any", "chain": True, "bg": by[f"{reg}{offer:02d}"]["bg"],
                       "title": f"{NAME[cid]}의 다음 길", "text": f"{NAME[cid]}이(가) 짐을 정리하다 모험단을 바라본다. 이번 일만이 아니라 앞으로도 함께할지 묻는다.",
                       "choices": [{"label": f"{NAME[cid]}에게 정식으로 함께하자고 한다", "ok": {"text": "손이 맞잡혔다.", "fx": {"companion": {"id": cid, "do": "accept"}}}},
                                   {"label": "각자의 길을 존중한다", "ok": {"text": f"{NAME[cid]}은(는) 자기 일로 돌아갔다. 다음에 만나면 반갑게 인사할 것이다.", "fx": {"companion": {"id": cid, "do": "part"}}}}]})
    return offers


def departures():
    """Common departure (CL) and reunion (CR), one per companion (document: 공통 관계 이탈 / 교체 뒤의 재회)."""
    why = {"leon": "계약과 자기 몫", "isilen": "임무와 진실", "kaela": "약속과 자기 결정", "dorin": "안전 판단과 책임", "garm": "맹세를 이용한 행동",
           "elze": "사람을 증거로만 쓴 일", "marten": "다른 사람에게 떠넘긴 위험"}
    news = {"leon": "새로운 항로", "isilen": "옛 부대의 소식", "kaela": "다음 귀환 계획", "dorin": "작업 중이던 장치", "garm": "아직 끝나지 않은 자기 추적",
            "elze": "구호소의 사건", "marten": "돌아온 병사의 소식"}
    out = []
    for cid, (reg, *_rest) in COMPANIONS.items():
        n = NAME[cid]
        out.append({"id": f"cl-{cid}", "kind": "scenario", "region": "any", "bg": "event-road", "urgent": True, "req": [f"joined:{cid}", f"bond:{cid}<20"],
                    "title": f"{n} — 같은 방식으로는 일할 수 없다",
                    "text": f"{n}은(는) 이번 갈등을 구체적으로 말한다. {why[cid]}을(를) 두고 더는 같은 방식으로 일할 수 없다고 한다. 정산은 지금 가진 것을 기준으로 한다.",
                    "choices": [{"label": "소지품과 보수를 정리하고 이별을 받아들인다", "ok": {"text": f"{n}은(는) 떠났다.", "fx": {"flag": f"estranged-{cid}", "companion": {"id": cid, "do": "part"}}}},
                                {"label": "원인이 된 행동을 인정하고 재발을 막을 역할 합의를 제시한다", "req": f"!flag:cl-amends-{cid}",
                                 "ok": {"text": f"{n}은(는) 구체적인 약속을 들었다.", "fx": {"flag": f"cl-amends-{cid}", "bond": {"id": cid, "n": 8, "key": f"cl-amends-{cid}", "why": "잘못을 인정함"},
                                                                                      "nextBy": [{"req": f"bond:{cid}<20", "id": f"cl-{cid}-final"}]}}},
                                {"label": "다른 단원에게 책임을 떠넘기고 이별 보상을 요구한다", "align": "E",
                                 "ok": {"text": f"{n}은(는) 더 말하지 않고 떠났다.", "fx": {"flag": f"estranged-{cid}", "bond": {"id": cid, "n": -8, "key": f"cl-blame-{cid}", "why": "책임을 떠넘김"},
                                                                                     "companion": {"id": cid, "do": "part"}}}}]})
        out.append({"id": f"cl-{cid}-final", "kind": "scenario", "region": "any", "chain": True, "bg": "event-road", "title": f"{n} — 그래도 떠난다",
                    "text": f"{n}은(는) 약속을 들었다. 그래도 지금은 함께할 수 없다고 했다.",
                    "choices": [{"label": f"{n}을(를) 보낸다", "ok": {"text": f"{n}은(는) 떠났다.", "fx": {"flag": f"estranged-{cid}", "companion": {"id": cid, "do": "part"}}}}]})
        req = [f"flag:benched-{cid}", f"!flag:estranged-{cid}", f"!joined:{cid}"]
        if cid == "garm": req = [{"any": ["flag:benched-garm", "flag:garm-independent-hunt"]}, "!flag:estranged-garm", "!joined:garm"]
        out.append({"id": f"cr-{cid}", "kind": "scenario", "region": REGION[reg], "bg": "event-road", "repeat": 6, "req": req,
                    "title": f"{n}과(와) 다시 만나다", "text": f"{n}은(는) 자기 일을 하다가 모험단과 다시 만났다. {news[cid]}을(를) 이야기한다. 교체되어 나온 일을 배신으로 여기지는 않는다.",
                    "choices": [{"label": "서로 원한다면 다시 동행하자고 제안한다", "req": f"bond:{cid}>=20",
                                 "ok": {"text": f"{n}이(가) 짐을 챙겼다.", "fx": {"unflag": "garm-independent-hunt" if cid == "garm" else [], "companion": {"id": cid, "do": "accept"}}}},
                                {"label": "안부를 전하고 이번에는 각자 일한다",
                                 "ok": {"text": "다음 재회를 약속했다.", "fx": {"bond": {"id": cid, "n": 3, "key": f"cr-greet-{cid}", "why": "안부를 전함"}}}}]})
    return out


def majors(raw):
    out = []
    def ev(code, **kw):
        r = raw[code]
        return {"id": MAJOR_ID[code], "kind": "major", "bg": r["bg"], "title": r["title"], "text": r["text"], "choices": r["choices"], **kw}

    # UG (N'Kari): hidden; UG3 is the existing chain bound by the Chains of Malerion (stage by Doom)
    ug1 = ev("UG1", region="ulthuan", hidden=True, repeat=6, req=["main:ulthuan>=24", "rep:elf>=80", "!flag:done-nkari", "!flag:nkari-gone"])
    ug2 = ev("UG2", region="any", chain=True)
    nk = json.loads((EVP.parent / "config.json").read_text(encoding="utf-8"))["nkari"]
    ug2["choices"][0]["ok"]["fx"]["nextBy"] = [{"req": f"doom<{nk['unrest']}", "id": "major-nkari-bound"}, {"req": f"doom<{nk['dark']}", "id": "major-nkari-stir"},
                                                {"req": f"doom<{nk['doom']}", "id": "major-nkari-half"}, {"req": "doom>=0", "id": "major-nkari-free"}]
    ug2["choices"][0]["ok"]["fx"].pop("next", None)
    out += [ug1, ug2]

    # KG (Eight Peaks)
    # opens when Belegar's envoy brings his answer (K23), not after the whole Karaz story; dwarf standing 50 (2026-12-09)
    kg1 = ev("KG1", region="karaz", repeat=2, req=["main:karaz>=23", "rep:dwarf>=50", "!flag:done-ep"], title="대형 퀘스트 · 카라크 여덟 봉우리에 돌아오는 깃발")
    f = kg1["choices"][0]["ok"]["fx"]; f.pop("next", None)
    f["flagIf"] = [{"req": ["flag:k-outpost-held", "flag:k-gate-held"], "flag": "kg-rear-secure"}, {"req": {"any": ["!flag:k-outpost-held", "!flag:k-gate-held"]}, "flag": "kg-rear-fragile"}]
    f["nextBy"] = [{"req": ["flag:kg-skaven-link-cut", "flag:kg-rear-secure"], "id": "major-ep-3"}, {"req": "doom>=0", "id": "major-ep-2"}]
    kg2 = ev("KG2", region="any", chain=True, title="카라크 여덟 봉우리 탈환 · " + raw["KG2"]["title"])
    kg2["choices"][0]["ok"]["fx"]["fight"]["ally"] = "dwarf"
    # as the text says, the point is holding Queek off until the engineers are done, not killing him
    kg2["choices"][0]["ok"]["fx"]["fight"]["hold"] = 8
    kg3 = ev("KG3", region="any", chain=True, title="카라크 여덟 봉우리 탈환 · " + raw["KG3"]["title"])
    w = kg3["choices"][0]["ok"]["fx"]["fight"]; w["ally"] = "dwarf"
    w["vary"] = [{"req": "flag:kg-rear-fragile", "add": ["clanrat-swarm"]}]
    w["hold"] = 8   # keep the road open until the king's army is through
    w["win"]["fx"]["flag"] = ["kg-complete", "done-ep", "kz-eight-peaks-won"]
    out += [kg1, kg2, kg3]

    # EP (Purple Hand)
    ep1 = ev("EP1", region="empire", repeat=2, req=["main:empire>=24", "rep:human>=60", "!flag:done-ph"], title="대형 퀘스트 · 보라색 손의 남은 손가락")
    # started again later, the operation picks up from the stage already won
    f = ep1["choices"][0]["ok"]["fx"]; f.pop("next", None)
    f["nextBy"] = [{"req": "flag:ep-cells-isolated", "id": "major-ph-3"}, {"req": "doom>=0", "id": "major-ph-2"}]
    ep2 = ev("EP2", region="any", chain=True, title="보라색 손 · " + raw["EP2"]["title"])
    ep2["choices"][0]["fail"]["fx"]["next"] = "major-ph-3"
    ep3 = ev("EP3", region="any", chain=True, title="보라색 손 · " + raw["EP3"]["title"])
    w = ep3["choices"][0]["ok"]["fx"]["fight"]
    w["vary"] = [{"req": "flag:ep-cells-warned", "add": ["cultist-swarm"]}]
    w["win"]["fx"]["flag"] = ["ep-complete", "done-ph"]
    out += [ep1, ep2, ep3]

    # EN (Norsca)
    en1 = ev("EN1", region="empire", repeat=2, req=["main:empire>=24", "rep:human>=60", "!flag:done-norsca"], title="대형 퀘스트 · 북방의 문을 닫다")
    en1["text"] = en1["text"].rstrip() + " 노르틀란드의 선제후는 이미 아스바르 검은돛의 손에 쓰러졌다. 북방 해안을 지킬 사람이 비어 있다."   # user concept 2026-12-09
    en1["choices"][0]["ok"]["fx"]["flagIf"] = [{"req": ["flag:e-beacons-lit", "flag:e-civilian-muster"], "flag": "en-support"},
                                                {"req": {"any": ["!flag:e-beacons-lit", "!flag:e-civilian-muster"]}, "flag": "en-delayed-support"}]
    f = en1["choices"][0]["ok"]["fx"]; f.pop("next", None)
    f["nextBy"] = [{"req": {"any": ["flag:en-prisoners-free", "flag:en-prisoners-abandoned"]}, "id": "major-norsca-3"}, {"req": "doom>=0", "id": "major-norsca-2"}]
    en2 = ev("EN2", region="any", chain=True, title="북방 · " + raw["EN2"]["title"])
    en3 = ev("EN3", region="any", chain=True, title="북방 · " + raw["EN3"]["title"])
    w = en3["choices"][0]["ok"]["fx"]["fight"]
    w["vary"] = [{"req": "flag:en-prisoners-free", "add": ["chaos-warrior"]}, {"req": "flag:en-delayed-support", "add": ["norse-raider"]}]
    w["win"]["fx"]["flag"] = ["en-complete", "done-norsca"]
    w["win"]["text"] = w["win"]["text"].rstrip(". ") + ". 선제후를 죽인 자가 쓰러졌다. 빈 자리를 누가 채울지, 제국이 지켜본다."
    out += [en1, en2, en3]
    return out


def main():
    events, majors_raw, personal, payoffs, scen_names = build()
    extra = apply_overlay(events)
    offers = companions(events)
    deps = departures()
    big = majors(majors_raw)
    # Garm's personal GA2: the neutral choice sends him on his own hunt (document: 추가 line)
    for p in personal:
        if p["id"] == "p-ga2":
            p["choices"][1]["ok"]["fx"]["flag"] = ["p-ga2-done", "garm-independent-hunt"]
            p["choices"][1]["ok"]["fx"]["companion"] = {"id": "garm", "do": "part"}
            p["choices"][0]["ok"]["fx"]["fight"]["background"] = "battle-forest"

    data = json.loads(EVP.read_text(encoding="utf-8"))
    old = ("ul-", "kz-", "kd-", "kg-", "ph-0", "no-0", "u0", "u1", "u2", "k0", "k1", "k2", "e0", "e1", "e2", "p-", "pay-", "cl-", "cr-", "offer-")
    drop = {e["id"] for e in data["events"] if e["id"].startswith(old)} | {"major-ep", "major-ep-2", "major-ep-2e", "major-ep-3", "major-ph", "major-ph-2", "major-ph-3",
                                                                           "major-norsca", "major-norsca-2", "major-norsca-3", "major-nkari", "major-nkari-2"}
    keep = [e for e in data["events"] if e["id"] not in drop]
    # N'Kari stage events stay (the user's rules); their success matches the document's UG3
    for e in keep:
        if e["id"] in ("major-nkari-bound", "major-nkari-stir", "major-nkari-half", "major-nkari-free"):
            for ch in e["choices"]:
                fx = ch["ok"]["fx"]
                tgt = fx["fight"]["win"]["fx"] if "fight" in fx else fx if fx.get("flag") else None
                if tgt is not None and ("done-nkari" in str(tgt.get("flag"))):
                    tgt.update({"xp": 250, "fame": 5, "rep": {"elf": 15}, "doom": -20, "flag": ["done-nkari", "ug-complete"]})
        if e["id"] == "major-nkari-massacre":
            e["choices"][0]["ok"]["fx"]["flag"] = ["nkari-gone", "ug-massacre", "ug-left-ulthuan"]
    data["events"] = keep + events + extra + offers + big + personal + deps + payoffs
    apply_text_fix(data["events"])
    by_id = {event["id"]: event for event in data["events"]}
    edits = json.loads(Path(__file__).with_name("story-ko-edits.json").read_text(encoding="utf-8"))
    for event_id, changes in edits.items():
        for path, value in changes:
            target = by_id[event_id]
            for key in path[:-1]:
                target = target[key]
            target[path[-1]] = value
    from reputation_story import apply as apply_reputation_story
    apply_reputation_story(data["events"])
    from angrund_story import apply as apply_angrund_story
    apply_angrund_story(data["events"])
    from main_dilemma import apply as apply_main_dilemma, apply_replies   # last: the 72 main events' choices replaced whole
    apply_main_dilemma(data["events"])
    apply_replies()
    from mutation_exposure import apply as apply_exposure   # corruption exposure on Chaos events (2026-12-11)
    apply_exposure(data["events"])
    from user_rules import apply as apply_user_rules   # the user's own mechanics changes from the dialogue editor (2026-12-11)
    apply_user_rules(data["events"])
    from eight_peaks import apply as apply_eight_peaks   # GPT's Eight Peaks restructure (2026-12-12), last
    apply_eight_peaks(data["events"])
    from align_rules import apply as apply_align_rules   # alignment of the choices that had none (2026-12-12)
    apply_align_rules(data["events"])
    from new_companions import apply as apply_new_companions   # Nio and Berin, stand-in meetings (2026-12-12)
    apply_new_companions(data["events"])
    from title_purchase import apply as apply_title_purchase   # buying a title, baron and count (2026-12-12)
    apply_title_purchase(data["events"])
    from romance import apply as apply_romance           # lover / spouse scenes (2026-12-12), last
    apply_romance(data["events"])
    EVP.write_text(normalize(json.dumps(data, ensure_ascii=False, indent=2)) + "\n", encoding="utf-8")

    rd = json.loads(REGP.read_text(encoding="utf-8"))
    for reg, names in scen_names.items(): rd["regions"][reg]["scenarios"] = names
    REGP.write_text(normalize(json.dumps(rd, ensure_ascii=False, indent=2)) + "\n", encoding="utf-8")
    print(len(events), "main,", len(big), "major,", len(personal), "personal,", len(deps), "departure/reunion,", len(payoffs), "reward/cost,", len(offers), "offers")


if __name__ == "__main__":
    main()
