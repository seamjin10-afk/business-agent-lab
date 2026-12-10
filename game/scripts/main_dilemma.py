"""GPT "OWC_Main_Dilemma" (user 2026-12-10: redesign all 72 main-story choices as dilemmas; the numbers settled with GPT,
docs/story/gpt_dilemma/numbers.md). Each patched event gets its choices replaced whole, and its addenda / text where the
patch gives them (variants, region, order, req and bg stay). The story replies after the first two choices live in
src/campaign/storyReplies.ts and are rewritten from the patch too.

  python3 scripts/main_dilemma.py      apply to events.json and storyReplies.ts in place (build-integrated.py calls apply()
                                       last, after the other story layers, since these choices replace whole arrays)
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FILES = ["patch_ulthuan.json", "patch_karaz.json", "patch_empire.json"]


def patches():
    out = {}
    for f in FILES:
        out.update(json.loads((HERE / "main_dilemma" / f).read_text(encoding="utf-8")))
    return out


def apply(events):
    by = {e["id"]: e for e in events}
    for eid, p in patches().items():
        e = by[eid]
        e["choices"] = p["choices"]
        for k in ("addenda", "text"):
            if k in p:
                e[k] = p[k]
    return events


def apply_replies(ts_path=ROOT / "src/campaign/storyReplies.ts"):
    """Rewrites the `lines` table ([speaker, after choice 0, after choice 1]) for every patched event that brings replies."""
    src = ts_path.read_text(encoding="utf-8")
    head = "const lines: Record<string, string[]> = "
    i = src.index(head) + len(head)
    depth = 0
    for j in range(i, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                break
    lines = json.loads(src[i:j + 1])
    for eid, p in patches().items():
        if p.get("story_replies"):
            lines[eid] = p["story_replies"]
    ts_path.write_text(src[:i] + json.dumps(lines, ensure_ascii=False, indent=2) + src[j + 1:], encoding="utf-8")


if __name__ == "__main__":
    evp = ROOT / "src/campaign/data/events.json"
    data = json.loads(evp.read_text(encoding="utf-8"))
    apply(data["events"])
    evp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    apply_replies()
    print("main dilemma applied:", len(patches()), "events")
