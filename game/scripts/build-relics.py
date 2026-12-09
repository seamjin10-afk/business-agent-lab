"""Builds the ancient relic events (docs/story/OWC_GOLD_AND_RELIC_EVENTS_COMPLETE.ko.md part 2, GPT 2026-12-09)
into game/src/campaign/data/events.json as "relic-*" events.

- 12 discoveries (제국 E1-E4, 울수안 U1-U4, 카라즈 앙코르 K1-K4): scenario events the player decides, tier "high"
- the Anvil of Doom: relic-anvil (A1, rarer still) → relic-anvil-2 (A2) → relic-anvil-3 (A3), once per campaign
- "유물 1점 지급" becomes fx.relic (engine giveRelic: rune count 1-3, exactly 1% four; elven gear keeps its base)
Run: python3 scripts/build-relics.py   (rerunning replaces every relic-* event)
"""
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
spec = importlib.util.spec_from_file_location("bi", HERE / "build-integrated.py")
bi = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bi)
from ko_terms import normalize  # noqa: E402

DOC = HERE.parents[1] / "docs/story/OWC_GOLD_AND_RELIC_EVENTS_COMPLETE.ko.md"
EVP = HERE.parent / "src/campaign/data/events.json"

REGION = {"제국": "empire", "울수안": "ulthuan", "울쑤안": "ulthuan", "카라즈 앙코르": "karaz"}
BG = {"empire": "event-empire-forest", "ulthuan": "event-ulthuan-coast", "karaz": "event-karaz-hall"}
KIND = {"도끼": "axe", "망치": "hammer", "창": "spear", "검": "sword"}
# event conditions written in prose → the game's records
EVENT_REQ = {"민간인 구출 성공": [{"any": ["flag:e-civilian-muster", "flag:e-count-saved"]}]}
CHOICE_REQ = {"드워프 측 연락 경로가 있음": "rep:dwarf>=20"}
bi.STATS.update({"S", "Dex", "Int"})


def reward_id(head):
    m = re.search(r"보상: `([\w-]+)`(?: — (.+))?", head)
    rid, what = m.group(1), (m.group(2) or "")
    if rid in ("dwarf-runic-weapon", "asur-magic-weapon"):
        kind = next((v for k, v in KIND.items() if what.strip().endswith(k) or f" {k}" in what), None)
        return f"{rid}:{kind}"
    return rid


def choices_of(body, relic):
    lines = body.split("선택지:", 1)[1].splitlines()
    lines = [ln for ln in lines if not re.match(r"^(소유권|비용 해석|이 단계는)", ln)]
    out = bi.parse_choices(lines)
    raw = [ln for ln in lines if re.match(r"\s*\d+\.\s", ln)]
    for ch, head in zip(out, raw):
        cond = re.search(r"\[조건: (.*?)\]", head)
        if cond:
            c = cond.group(1)
            if c in CHOICE_REQ: ch["req"] = CHOICE_REQ[c]
            f = re.search(r"「(.*?)」 있음", c)
            if f: ch["req"] = f"flag:{f.group(1)}"
    # effects the generic parser does not know
    res = [ln for ln in lines if re.match(r"\s*-\s*(결과|성공|실패)", ln)]
    idx = -1
    for ln in lines:
        if re.match(r"\s*\d+\.\s", ln): idx += 1; continue
        st = ln.strip()
        if not re.match(r"-\s*(결과|성공|실패)", st) or idx < 0: continue
        part = "fail" if st.startswith("- 실패") else "ok"
        fx = out[idx][part]["fx"]
        if "유물 1점 지급" in st and relic: fx["relic"] = relic
        if "anvil-of-doom-recovered" in st: fx["relic"] = "anvil-of-doom"
        if re.search(r"(최초 지원|모루 지원) 1회", st): fx["anvilSupport"] = 1
        if re.search(r"A2 진행", st): fx["next"] = "relic-anvil-2"
        if re.search(r"A3 진행", st): fx["next"] = "relic-anvil-3"
    for ch in out:   # the prose after "→ 효과:" (예: "장비 미지급.") is for the builder, not the reader
        for part in ("ok", "fail"):
            if part in ch: ch[part]["text"] = re.sub(r"\s*A[23] 진행\.?", "", ch[part]["text"]).strip()
    return out


def build():
    text = DOC.read_text(encoding="utf-8")
    part2 = text[text.index("# Old World Company — 고대 유물 발견과 기연 이벤트"):]
    out = []
    for m in re.finditer(r"^### 유물 발견 (\w+)\. (.+?)\n(.*?)(?=^### |^## |\Z)", part2, re.S | re.M):
        code, title, body = m.group(1), m.group(2).strip(), m.group(3)
        head = re.search(r"^지역: (.+)$", body, re.M).group(1)
        region = REGION[head.split(" · ")[0].strip()]
        situ = re.search(r"^상황: (.+)$", body, re.M).group(1)
        req = []
        cond = re.search(r"^발생 조건: (.+)$", body, re.M)
        if cond:
            for k, v in EVENT_REQ.items():
                if k in cond.group(1): req += v
        ev = {"id": f"relic-{code.lower()}", "kind": "scenario", "tier": "high", "region": region, "bg": BG[region],
              "title": title, "text": bi.esc_text(situ), "choices": choices_of(body, reward_id(head))}
        if req: ev["req"] = req
        out.append(ev)
    # the Anvil of Doom, three steps
    anvil = part2[part2.index("## 10. 특별 발견"):part2.index("### 모루의 실제 효과")]
    steps = re.findall(r"^### 단계 (A\d)\. (.+?)\n(.*?)(?=^### |\Z)", anvil, re.S | re.M)
    for code, title, body in steps:
        n = int(code[1])
        situ = re.search(r"^상황: (.+)$", body, re.M).group(1)
        ev = {"id": "relic-anvil" + ("" if n == 1 else f"-{n}"), "kind": "scenario", "region": "karaz", "bg": "event-karaz-gate",
              "title": f"울리지 않은 파멸의 모루 · {title}", "text": bi.esc_text(situ), "choices": choices_of(body, None)}
        if n == 1:
            ev.update({"tier": "high", "weight": 0.4})
            ev["choices"][0]["fail"]["fx"]["next"] = "relic-anvil-2"        # A2 still comes, but only the expert's safe way
        else: ev["chain"] = True
        if n == 2:
            ev["choices"][0]["req"] = [ev["choices"][0]["req"], "!flag:relic-anvil-needs-help"]
            ev["choices"][1]["ok"]["fx"]["next"] = "relic-anvil-3b"
        if n == 3:   # one confirmation screen per contract made in A2 (document: "유효한 선택이 하나라면 확인 화면 하나로")
            owned, allied = ev["choices"]
            owned.pop("req", None); allied.pop("req", None)
            ev["choices"] = [owned]
            out.append(ev)
            ev = {**ev, "id": "relic-anvil-3b", "choices": [allied]}
        out.append(ev)
    return out


def main():
    events = build()
    data = json.loads(EVP.read_text(encoding="utf-8"))
    data["events"] = [e for e in data["events"] if not e["id"].startswith("relic-")] + events
    EVP.write_text(normalize(json.dumps(data, ensure_ascii=False, indent=2)) + "\n", encoding="utf-8")
    print(len(events), "relic events:", ", ".join(e["id"] for e in events))


if __name__ == "__main__":
    main()
