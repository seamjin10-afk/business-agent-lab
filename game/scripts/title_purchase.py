"""Buying a title (user 2026-12-12: "작위를 돈으로 살 수 있게해, 남작과 백작까지는 말이야" — lore: as the counts' coffers
emptied, the wealthy could buy titles and coats of arms from the nobility. Baron 500 gold, count 3,000; only when the event
comes up). Anywhere, so a company working in Karaz or Ulthuan can reach the base too.

  title-buy-1  no title yet, 500 gold at hand   -> titleUp, flag title-1 (it stands in for the reputation step)
  title-buy-2  baron, 3,000 gold at hand        -> titleUp, flag title-2
Turned down, the offer may come again two years later. Texts are placeholders for the text editor. Applied by
build-integrated.py; run alone, it applies to events.json in place."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRICE = {1: 500, 2: 3000}

EVENTS = [
    {
        "id": "title-buy-1", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 2, "repeat": 12,
        "title": "빚진 백작의 특허장",
        "text": "제국 어느 백작가의 집사가 모험단을 찾아왔다. 금고가 비어 가는 주인을 대신해, 남작의 작위와 가문의 문장을 내줄 특허장을 팔러 다닌다고 한다. "
                "황제의 인장이 찍힌 진짜 문서다. 값은 금화 500.",
        "req": ["title<1", "gold>=500", "!flag:title-1"],
        "choices": [
            {"label": "금화 500을 치르고 남작의 특허장을 산다", "ok": {"text": "새 문장이 그려진 양피지를 받았다. 이제 당신은 제국의 남작이다.",
                                                                "fx": {"gold": -500, "titleUp": True, "flag": "title-1", "fame": 1}}},
            {"label": "돈으로 산 이름은 필요 없다고 돌려보낸다", "ok": {"text": "집사는 아쉬운 얼굴로 다음 손님을 찾아 떠났다."}},
        ],
    },
    {
        "id": "title-buy-2", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 2, "repeat": 12,
        "title": "백작가의 마지막 영지",
        "text": "몰락해 가는 백작가가 남은 땅과 함께 백작의 칭호를 넘기겠다고 한다. 중개인은 남작인 당신이라면 다른 귀족들도 반대하지 못할 것이라고 귀띔한다. "
                "값은 금화 3,000.",
        "req": ["title==1", "gold>=3000", "!flag:title-2"],
        "choices": [
            {"label": "금화 3,000을 치르고 백작의 칭호를 산다", "ok": {"text": "백작가의 옛 문장 위에 모험단의 표식이 덧그려졌다. 이제 당신은 백작이다.",
                                                                 "fx": {"gold": -3000, "titleUp": True, "flag": "title-2", "fame": 1}}},
            {"label": "지금은 사지 않는다", "ok": {"text": "중개인은 다음에 다시 들르겠다며 물러났다."}},
        ],
    },
]


def apply(events):
    ids = {e["id"] for e in EVENTS}
    events[:] = [e for e in events if e["id"] not in ids] + json.loads(json.dumps(EVENTS))
    return events


if __name__ == "__main__":
    p = ROOT / "src/campaign/data/events.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    apply(data["events"])
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("title purchase events:", sum(e["id"].startswith("title-buy") for e in data["events"]))
