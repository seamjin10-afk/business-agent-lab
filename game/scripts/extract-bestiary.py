"""Extract WFRP stat blocks from the translated campaign sources into engine enemy profiles.

Reads the "#### name" + stat table + 특성/기술/장비 blocks of the Empire sources markdown
and writes game/src/campaign/data/bestiary.json: every block, with the parsed numbers and
the original lines kept for checking. enemies.ts picks the ones the campaign uses.
Usage: python3 scripts/extract-bestiary.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs/warhammer-campaign-inputs/2026-12-08/sources/WFRP_제국_젠취컬트와시나리오_전문.md"
OUT = ROOT / "game/src/campaign/data/bestiary.json"
KEYS = ["M", "WS", "BS", "S", "T", "I", "Ag", "Dex", "Int", "WP", "Fel", "W"]


def num(x):
    x = x.strip().replace("*", "")
    return int(x) if re.fullmatch(r"-?\d+", x) else 0


def parse(text):
    lines = text.split("\n")
    out, seen = [], set()
    for i, l in enumerate(lines):
        if not re.match(r"^\|\s*M\s*\|\s*WS\s*\|", l):
            continue
        j = i - 1
        while j > 0 and not lines[j].strip():
            j -= 1
        name = re.sub(r"^#+\s*|\*\*", "", lines[j]).strip()
        row = [c for c in lines[i + 2].split("|")[1:-1]]
        if len(row) < 12:
            continue
        vals = dict(zip(KEYS, map(num, row)))
        body, k = [], i + 3
        while k < len(lines) and not lines[k].startswith("#") and not re.match(r"^\|\s*M\s*\|", lines[k]) and k < i + 30:
            if lines[k].startswith("**"):
                body.append(lines[k].strip())
            k += 1
        block = " ".join(body)
        traits = re.search(r"\*\*특성:\*\*(.*?)(?=\*\*[^*]+:\*\*|$)", block)
        skills = re.search(r"\*\*기술:\*\*(.*?)(?=\*\*[^*]+:\*\*|$)", block)
        gear = re.search(r"\*\*장비:\*\*(.*?)(?=\*\*[^*]+:\*\*|$)", block)
        tr = traits.group(1) if traits else ""
        weapons = []
        for m in re.finditer(r"([^,(]*?)\(([^)]*)\)\s*/\s*(Weapon|Ranged)\s*\(([^)]*)\)\s*\+(\d+)", tr):
            weapons.append({"ko": m.group(2).strip(), "en": m.group(4).strip(), "ranged": m.group(3) == "Ranged", "damage": int(m.group(5))})
        armour = re.search(r"Armour\s*\+?\s*(\d+)", tr)
        sk = {}
        for m in re.finditer(r"/\s*([A-Z][A-Za-z ]+(?:\([^)]*\))?)\s+(\d+)", skills.group(1) if skills else ""):
            sk[m.group(1).strip()] = int(m.group(2))
        key = name + str(vals)
        if key in seen:
            continue
        seen.add(key)
        out.append({"name": name, "stats": vals, "weapons": weapons, "armour": int(armour.group(1)) if armour else 0,
                    "skills": sk, "traits": tr.strip(), "gear": gear.group(1).strip() if gear else ""})
    return out


blocks = parse(SRC.read_text(encoding="utf-8"))
OUT.write_text(json.dumps({"_note": "번역 자료에서 자동 추출한 스탯 블록 (scripts/extract-bestiary.py). 원문 줄은 traits/gear에 남겨 둠", "source": SRC.name, "blocks": blocks}, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(blocks), "blocks")
for b in blocks:
    if any(w in b["name"] for w in sys.argv[1:]) or not sys.argv[1:]:
        print(f'- {b["name"][:40]:40} WS{b["stats"]["WS"]} T{b["stats"]["T"]} W{b["stats"]["W"]} AP{b["armour"]} {[(w["ko"], w["damage"]) for w in b["weapons"]]}')
