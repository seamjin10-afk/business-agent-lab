"""GPT "OWC_Mutation_Rules" (2026-12-11): corruption exposure on Chaos events. Each row of mutation/exposure.json puts
fx.exposure {level, test, power} on one event's choice result: "ok" / "fail" (the choice's result) or "win" / "lose" (the
fight that choice starts). The choice is matched by index and checked against its label. build-integrated.py calls apply()
after the other story layers; run alone, it applies to events.json in place."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def apply(events):
    rows = json.loads((HERE / "mutation" / "exposure.json").read_text(encoding="utf-8"))
    by = {e["id"]: e for e in events}
    for r in rows:
        e = by[r["event"]]
        c = e["choices"][r["choice"]]
        if r.get("choice_label") and not c["label"].startswith(r["choice_label"][:12]):
            raise SystemExit(f'{r["event"]}#{r["choice"]}: label changed ({c["label"][:30]} / {r["choice_label"][:30]})')
        res = c.setdefault("ok" if r["when"] in ("ok", "win", "lose") else "fail", {})
        fx = res.setdefault("fx", {})
        if r["when"] in ("win", "lose"):
            fx = fx["fight"].setdefault(r["when"], {}).setdefault("fx", {})
        fx["exposure"] = {"level": r["exposure"], "test": r["test"], "power": r["power"]}
    # reactions to visible mutations (mutation/reactions.json): detection by region, companions' reactions. Replaced whole.
    react = json.loads((HERE / "mutation" / "reactions.json").read_text(encoding="utf-8"))["events"]
    react += json.loads((HERE / "mutation" / "curses.json").read_text(encoding="utf-8"))["events"]   # cursed relics and temple cleansing
    ids = {e["id"] for e in react}
    events[:] = [e for e in events if e["id"] not in ids] + [{k: v for k, v in e.items() if k != "draft"} for e in react]
    return events


if __name__ == "__main__":
    evp = ROOT / "src/campaign/data/events.json"
    data = json.loads(evp.read_text(encoding="utf-8"))
    apply(data["events"])
    evp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("exposure applied")
