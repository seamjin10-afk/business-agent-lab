"""Romance (user 2026-12-12: "로맨스는 이성간에만 가능하도록 만들어, 로맨스 단계는 연인과 부부 2단계로만 나눠 연인은 호감도 70,
부부는 호감도 90이상일때 선택 여부로 인연을 맺을지 말지 결정하게해").

Per companion two urgent scenes, generated from companions.json:
  rom-lover-<id>   bond >= 70, hero of the other gender (req romance:<id>), no partner yet  -> accept: lover-<id>, has-partner
  rom-spouse-<id>  lover-<id>, bond >= 90                                                  -> accept: spouse-<id>
Each is asked once; turning it down is final for that stage. One partner at a time (has-partner).
The texts are placeholders for the user to rewrite in the text editor. Applied last by build-integrated.py; run alone,
it applies to events.json in place."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def josa(name, a, b):
    """Korean particle after a name: a after a final consonant (이/은/을/과), b otherwise (가/는/를/와)."""
    c = name.strip()[-1]
    return name + (a if "가" <= c <= "힣" and (ord(c) - 0xAC00) % 28 else b)


def events_for(cid, d):
    n = d["name"].split()[0]
    lover = {
        "id": f"rom-lover-{cid}", "kind": "scenario", "region": "any", "bg": "event-empire-inn", "urgent": True,
        "title": f"{n} — 불가의 고백",
        "text": f"야영지의 불이 잦아들 무렵, {josa(n, '이', '가')} 당신 곁에 남는다. 한참을 말없이 불씨만 뒤적이다가, "
                f"이제는 동료 이상의 무언가로 당신 곁에 있고 싶다고 털어놓는다. 대답을 재촉하지는 않는다.",
        "req": [f"joined:{cid}", f"bond:{cid}>=70", f"romance:{cid}", "!flag:has-partner", f"!flag:rom-lover-{cid}-asked"],
        "noAfterLines": True,
        "choices": [
            {"label": f"{josa(n, '의', '의')} 손을 잡는다.",
             "ok": {"text": "두 사람은 연인이 된다", "fx": {"flag": [f"lover-{cid}", "has-partner", f"rom-lover-{cid}-asked"]}}},
            {"label": "지금처럼 믿을 수 있는 동료로 남자고 말한다.",
             "ok": {"text": "마음은 받아 두되 선을 긋는다", "fx": {"flag": [f"rom-lover-{cid}-asked"]}}},
        ],
    }
    spouse = {
        "id": f"rom-spouse-{cid}", "kind": "scenario", "region": "any", "bg": "event-empire-inn", "urgent": True,
        "title": f"{n} — 함께 늙어 갈 약속",
        "text": f"{josa(n, '은', '는')} 오래 품어 온 것을 꺼내 보인다. 이 길이 어디서 끝나든 그 끝까지 당신의 반려로 함께하고 싶다고, "
                f"신들과 동료들 앞에서 맹세하자고 청한다.",
        "req": [f"joined:{cid}", f"flag:lover-{cid}", f"bond:{cid}>=90", f"!flag:rom-spouse-{cid}-asked"],
        "noAfterLines": True,
        "choices": [
            {"label": "맹세를 받아들인다.",
             "ok": {"text": "두 사람은 부부가 된다", "fx": {"flag": [f"spouse-{cid}", f"rom-spouse-{cid}-asked"]}}},
            {"label": "지금의 관계로 충분하다고 답한다.",
             "ok": {"text": "연인으로 남는다", "fx": {"flag": [f"rom-spouse-{cid}-asked"]}}},
        ],
    }
    return [lover, spouse]


def apply(events):
    comp = json.loads((ROOT / "src/campaign/data/companions.json").read_text(encoding="utf-8"))["companions"]
    new = [e for cid, d in comp.items() for e in events_for(cid, d)]
    ids = {e["id"] for e in new}
    events[:] = [e for e in events if e["id"] not in ids] + new
    return events


if __name__ == "__main__":
    p = ROOT / "src/campaign/data/events.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    apply(data["events"])
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("romance scenes:", sum(e["id"].startswith("rom-") for e in data["events"]))
