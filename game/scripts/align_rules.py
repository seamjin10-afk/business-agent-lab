"""Alignment of every morally telling choice (user 2026-12-12: "어떤 선택이 어떤 성향에 속하는지 분류하고 증감하는 시스템").
Choices that already carry an align tag keep it; these fill the ones that had none. Practical choices (declining a career
offer, how to dig out a relic, "next time") stay neutral on purpose. L law · C chaos · G good · E evil.
Applied last by build-integrated.py (after eight_peaks); run alone, it applies to events.json in place."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ALIGN = {
    "major-nkari-bound": {0: "G"}, "major-nkari-stir": {0: "G"}, "major-nkari-half": {0: "G"}, "major-nkari-free": {0: "G"},
    "co-bounty": {0: "L"}, "co-elf-patrol": {0: "G"},
    "dm-rift": {0: "G"}, "dm-greater": {0: "G"}, "dm-nkari": {0: "G", 1: "CE"}, "dm-unclean": {0: "G"}, "dm-change": {0: "G", 1: "CE"},
    "gromril-03": {0: "L"}, "title-4": {0: "C"},
    "sp-dw4": {1: "L"}, "sp-we6": {1: "L"}, "sp-we7": {1: "L"}, "sp-ha2": {1: "L"},
    "relic-e4": {1: "G"}, "relic-u4": {2: "L"}, "relic-t1": {2: "G"}, "relic-t3": {2: "G"},
    "u06": {1: "L"}, "u07": {1: "G"}, "u10": {0: "L"}, "u11": {1: "G"}, "u14": {1: "L"}, "u16": {0: "L"}, "u19": {0: "G"},
    "u22": {1: "CG"}, "u24": {0: "L"},
    "k03": {1: "L"}, "k04": {1: "G"},
    "e01": {0: "L"}, "e05": {0: "G"}, "e06": {0: "G"}, "e07": {1: "L"}, "e10": {1: "L"}, "e13": {1: "G"}, "e16": {0: "G"},
    "e18": {1: "E"}, "e19": {0: "L"}, "e21": {0: "G"}, "e22": {1: "G"}, "e13-rescue": {0: "G"},
    "major-nkari": {0: "G"}, "major-ph": {0: "L"}, "major-ph-2": {0: "L", 1: "G"}, "major-ph-3": {0: "L", 1: "G"},
    "major-norsca-2": {0: "G"},
    "pay-ub1": {1: "G"}, "pay-ub2": {1: "G"}, "pay-ud1": {0: "G", 1: "G"}, "pay-ud2": {0: "G", 1: "L"}, "pay-kb2": {1: "G"},
    "pay-kd1": {0: "G", 1: "L"}, "pay-kd2": {0: "G"}, "pay-eb1": {1: "G"}, "pay-ed1": {0: "G", 1: "L"}, "pay-ed2": {0: "L", 1: "G"},
    "mut-priest": {0: "C"}, "mut-witchhunter": {0: "C"}, "mut-ranger": {0: "C", 1: "L"}, "mut-hoeth": {0: "C"}, "mut-swordmaster": {0: "C"},
}
for cid in ("leon", "isilen", "kaela", "dorin", "garm", "elze", "marten"):
    ALIGN[f"cl-{cid}"] = {1: "L"}          # owning up to what drove them away
    ALIGN[f"mr-{cid}"] = {1: "C"}          # waving off a comrade's mutation
    ALIGN[f"ms-{cid}"] = {2: "E"}          # shunning the comrade who changed


def apply(events):
    by = {e["id"]: e for e in events}
    for eid, picks in ALIGN.items():
        e = by.get(eid)
        if not e: continue
        for i, a in picks.items():
            if i < len(e["choices"]) and not e["choices"][i].get("align"):
                e["choices"][i]["align"] = a
    return events


if __name__ == "__main__":
    evp = ROOT / "src/campaign/data/events.json"
    data = json.loads(evp.read_text(encoding="utf-8"))
    apply(data["events"])
    evp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("alignments applied")
