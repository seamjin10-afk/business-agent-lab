"""Builds the hero-species small events (docs/story/OWC_SPECIES_SMALL_EVENTS_60.ko.md, GPT 2026-12-09)
into game/src/campaign/data/events.json as "sp-*" common events.

- 12 per species (인간·드워프·하이 엘프·우드 엘프·하플링); only the hero's species sees them (req hero:<Species>)
- common = settled by the hero's alignment without stopping the game (G.autoPick)
- tier "low" (everyday); the few that hand out fame are "mid"
Run: python3 scripts/build-species.py   (rerunning replaces every sp-* event)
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

DOC = HERE.parents[1] / "docs/story/OWC_SPECIES_SMALL_EVENTS_60.ko.md"
EVP = HERE.parent / "src/campaign/data/events.json"

SPECIES = {"인간": "Human", "드워프": "Dwarf", "하이 엘프": "High Elf", "우드 엘프": "Wood Elf", "하플링": "Halfling"}
REGION = {"어디서나": "any", "울수안": "ulthuan", "울쑤안": "ulthuan", "카라즈 앙코르": "karaz", "제국": "empire"}
BG = {"any": "event-road", "empire": "event-empire-town", "ulthuan": "event-ulthuan-coast", "karaz": "event-karaz-hall"}
bi.ALIGN.update({"질서": "L", "혼돈": "C"})
bi.SKILL.update({"지능": None})


def head_check(ch):
    """'지능' is a characteristic in this document (the integrated scenario never used it)."""
    c = ch.get("check")
    if c and c.get("skill") is None and "stat" not in c:
        ch["check"] = {"stat": "Int", "diff": c["diff"]}


def build():
    text = DOC.read_text(encoding="utf-8")
    out = []
    for m in re.finditer(r"^### 종족 사건 (\w+)\. (.+?)\n(.*?)(?=^### |^## |\Z)", text, re.S | re.M):
        code, title, body = m.group(1), m.group(2).strip(), m.group(3)
        field = lambda k: (re.search(rf"^{k}: (.+)$", body, re.M) or [None, ""])[1].strip()
        species, region, cond, situ = SPECIES[field("종족")], REGION[field("지역")], field("발생 조건"), field("상황")
        lines = body.split("선택지:", 1)[1].splitlines()
        choices = bi.parse_choices(lines)
        for ch in choices: head_check(ch)
        req = [f"hero:{species}"]
        f = re.search(r"기록 「(.*?)」 있음", cond)
        if f: req.append(f"flag:{f.group(1)}")
        r = re.search(r"(엘프|드워프|인간) 평판 ≥(\d+)", cond)
        if r: req.append(f"rep:{bi.RACE[r.group(1)]}>={r.group(2)}")
        fame = "fame" in json.dumps(choices)
        out.append({"id": f"sp-{code.lower()}", "kind": "common", "tier": "mid" if fame else "low", "region": region,
                    "bg": BG[region], "req": req, "title": title, "text": bi.esc_text(situ), "choices": choices})
    return out


def main():
    events = build()
    data = json.loads(EVP.read_text(encoding="utf-8"))
    data["events"] = [e for e in data["events"] if not e["id"].startswith("sp-")] + events
    EVP.write_text(normalize(json.dumps(data, ensure_ascii=False, indent=2)) + "\n", encoding="utf-8")
    by = {}
    for e in events: by[e["req"][0]] = by.get(e["req"][0], 0) + 1
    print(len(events), "species events", by)


if __name__ == "__main__":
    main()
