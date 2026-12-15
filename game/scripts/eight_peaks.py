"""GPT's Eight Peaks restructure (OWC_전면개작_검수, 2026-12-12; the user: "적용시켜"). Karaz main becomes four steps
(k01 scouting → k02 night raid → k03 the outpost → k24 the promised room) with k04 Garm's stand, ep-rally, the siege
(major-ep / -3), ep-sendoff and ep-local-envoy; k05–k23 retire. Applied last by build-integrated.py, after user_rules;
run alone, it applies to events.json in place."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def apply(events):
    P = json.loads((HERE / "eight_peaks" / "patch.json").read_text(encoding="utf-8"))
    retired = set(P["retiredEvents"])
    new = {e["id"]: e for e in P["events"]}
    out, seen = [], set()
    for e in events:
        if e["id"] in retired:
            continue
        if e["id"] in new:
            e = new[e["id"]]
        out.append(e); seen.add(e["id"])
    out += [e for i, e in new.items() if i not in seen]          # ep-rally, ep-sendoff, ep-local-envoy
    by = {e["id"]: e for e in out}
    for i in P.get("disabledNarration", []):
        if i in by:
            by[i]["noAfterLines"] = True
    for i, req in P.get("requirements", {}).items():             # career-hammerer / career-thane wait on the new records
        r = by[i].get("req") or []
        r = [r] if isinstance(r, str) else r
        by[i]["req"] = [x for x in r if not (isinstance(x, str) and x.startswith("main:karaz"))] + [req]
    for i, text in P.get("textOverrides", {}).items():
        by[i]["text"] = text
    events[:] = out
    return events


if __name__ == "__main__":
    evp = ROOT / "src/campaign/data/events.json"
    data = json.loads(evp.read_text(encoding="utf-8"))
    apply(data["events"])
    evp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("eight peaks applied")
