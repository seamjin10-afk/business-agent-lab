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


# Runic jewellery discoveries (user 2026-12-09: relic events also give talisman-rune jewellery — ring, amulet, necklace).
# Written by Claude in the same shape as the document's events; rewards dwarf-runic-talisman:<kind>.
def trinket(code, region, title, text, check, look, pay, leave, kind, take, fail, paid, left):
    rid, flag = f"relic-{code}", f"relic-{code}-resolved"
    return {"id": rid, "kind": "scenario", "tier": "high", "region": region, "bg": BG[region], "title": title, "text": text, "choices": [
        {"label": look, "check": check, "ok": {"text": take, "fx": {"flag": flag, "relic": f"dwarf-runic-talisman:{kind}"}}, "fail": {"text": fail, "fx": {"flag": flag}}},
        {"label": pay[0], "req": f"gold>={pay[1]}", "align": "L", "ok": {"text": paid, "fx": {"gold": -pay[1], "flag": flag, "relic": f"dwarf-runic-talisman:{kind}"}}},
        {"label": leave, "ok": {"text": left, "fx": {"flag": flag}}}]}


TRINKETS = [
    trinket("t1", "empire", "대장간 바닥의 반지함",
            "불탄 마을 대장간의 바닥돌 아래에서 작은 철함이 나온다. 뚜껑에는 드워프 문자로 맡긴 사람의 이름이 새겨져 있다. 피난 길에 들렀던 드워프 장인이 수리비 대신 남기고 끝내 찾으러 오지 않은 물건이라고, 마을 노인이 기억해 낸다.",
            {"skill": "Perception", "diff": "average"}, "녹슨 잠금 장치의 홈을 살펴 함을 연다", ("마을 자물쇠장이에게 여는 일을 맡긴다", 20), "함을 노인에게 맡기고 떠난다", "ring",
            "잠금이 풀리자 천에 싸인 반지 하나가 나온다. 안쪽에 룬이 새겨져 있다.", "장치가 걸려 함이 더 열리지 않는다. 억지로 부수면 안의 물건도 상할 것이다.",
            "자물쇠장이가 장치를 풀어 반지를 건넨다. 안쪽에 룬이 새겨져 있다.", "노인은 함을 집 안 선반에 올려 두었다."),
    trinket("t2", "ulthuan", "전리품 목록의 마지막 줄",
            "오래된 창고의 목록에는 수염전쟁 때 올드 월드에서 실려 온 드워프 물건이 몇 줄 적혀 있다. 대부분은 오래전에 돌려보냈지만, 마지막 줄의 작은 부적 하나는 상자째 남아 있다. 창고지기는 처분해 달라며 손을 젓는다.",
            {"stat": "Int", "diff": "average"}, "목록과 상자의 표식을 대조해 부적을 찾는다", ("기록관에게 상자를 찾아 달라고 한다", 25), "상자를 그대로 두고 나온다", "amulet",
            "먼지 쌓인 상자 바닥에서 룬이 새겨진 부적을 찾는다.", "표식이 닳아 어느 상자인지 끝내 가려내지 못한다.",
            "기록관이 상자를 찾아 부적을 꺼내 준다.", "창고 문이 다시 닫혔다."),
    trinket("t3", "karaz", "막힌 갱도의 목걸이",
            "무너진 옛 갱도 끝에서 광부 한 명의 유골이 발견된다. 목에 걸린 목걸이의 펜던트에 룬이 희미하게 빛난다. 갱도를 맡은 씨족은 이미 오래전에 끊겼고, 현지 광부들은 목걸이를 꺼내 오면 가져가도 좋다고 한다.",
            {"stat": "S", "diff": "average"}, "무너진 받침목을 들어 올리고 목걸이를 꺼낸다", ("광부들에게 갱도 정리를 맡긴다", 25), "유골을 그대로 두고 갱도를 나온다", "necklace",
            "받침목을 받쳐 놓고 조심스럽게 목걸이를 풀어 낸다. 룬이 손안에서 따뜻하다.", "흙이 다시 흘러내려 더 들어갈 수 없다.",
            "광부들이 갱도를 받친 뒤 목걸이를 꺼내 건넨다.", "갱도 입구에 작은 돌무더기를 쌓아 두었다."),
]


def main():
    events = build() + TRINKETS
    data = json.loads(EVP.read_text(encoding="utf-8"))
    data["events"] = [e for e in data["events"] if not e["id"].startswith("relic-")] + events
    EVP.write_text(normalize(json.dumps(data, ensure_ascii=False, indent=2)) + "\n", encoding="utf-8")
    print(len(events), "relic events:", ", ".join(e["id"] for e in events))


if __name__ == "__main__":
    main()
