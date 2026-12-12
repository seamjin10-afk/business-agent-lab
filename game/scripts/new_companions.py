"""New companions Nio and Berin (user 2026-12-12: "신규 동료는 드워프 여캐(룬스미스) 질서악, 인간 여캐 중립 악 (엔지니어),
둘다 제국에서 합류, 합류 스토리는 미정" — then: a stand-in meeting the user rewrites in the text editor).

  meet-<id>   Empire, once: meeting them; two choices bring them along for now (temp), one walks away
  offer-<id>  the formal join offer (the engine queues it once bond meets companions.json recruit)
Meeting bonds are not scaled (bond.sceneExclude "^meet-"). Applied by build-integrated.py before romance.py;
run alone, it applies to events.json in place."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def join(cid, n, key, why):
    return {"companion": {"id": cid, "do": "join"}, "bond": {"id": cid, "n": n, "key": key, "why": why}}


EVENTS = [
    {
        "id": "meet-nio", "kind": "scenario", "region": "empire", "bg": "event-empire-town", "weight": 3,
        "title": "(임시) 니오 — 적힌 대로",
        "text": "도시 대장간 골목에서 드워프 여인이 귀족 집사의 멱살을 잡고 있다. 룬스미스 니오라고 했다. "
                "주문받은 룬 칼날을 넘겼는데 대금이 계약서의 절반만 왔다는 것이다. 집사는 경비를 부르겠다고 소리친다. "
                "니오는 당신 쪽을 보지도 않고 말한다. “증인이 필요해. 아니면 비켜.”",
        "req": ["!met:nio"],
        "choices": [
            {"label": "계약서를 읽고 증인이 되어 준다.", "align": "L",
             "ok": {"text": "집사는 나머지 대금을 세어 내놓았다. 니오는 한 푼까지 확인한 뒤에야 고개를 끄덕였다. 다음 일에 같이 가겠다고 한다.",
                    "fx": {**join("nio", 5, "meet-nio-witness", "계약서의 증인이 되어 주었다"), "flag": "meet-nio-done"}}},
            {"label": "집사가 내지 않은 몫만큼 그의 짐을 털어 가게 둔다.", "align": "E",
             "ok": {"text": "니오는 집사의 지갑과 반지까지 셈에 넣었다. “이자야.” 그녀는 당신의 모험단이 마음에 든다고 했다.",
                    "fx": {**join("nio", 8, "meet-nio-collect", "빚을 거둬 가게 두었다"), "rep": {"human": -2}, "flag": "meet-nio-done"}}},
            {"label": "남의 계약에는 끼지 않는다.",
             "ok": {"text": "골목을 빠져나왔다. 뒤에서 경비의 호루라기 소리가 들렸다.", "fx": {"flag": "meet-nio-passed"}}},
        ],
    },
    {
        "id": "meet-berin", "kind": "scenario", "region": "empire", "bg": "event-market", "weight": 3,
        "title": "(임시) 베린 — 시험 사격",
        "text": "장터 끝 공터에 기묘한 연발총이 받침대에 묶여 있다. 기술자 베린이 구경꾼에게 은화를 흔든다. "
                "“방아쇠만 당겨 주면 이 돈을 줘요. 터지면… 뭐, 그건 설계가 틀린 거고.” 아무도 나서지 않자 그녀가 당신을 본다.",
        "req": ["!met:berin"],
        "choices": [
            {"label": "받침대와 화약 양을 먼저 같이 점검하고 쏜다.", "align": "L",
             "ok": {"text": "총은 여섯 발을 내리 뱉었다. 베린은 당신의 꼼꼼함이 쓸모 있다며 다음 의뢰에 따라나서겠다고 했다.",
                    "fx": {**join("berin", 5, "meet-berin-check", "시험 사격을 꼼꼼히 도왔다"), "flag": "meet-berin-done"}}},
            {"label": "구경꾼 하나에게 돈을 쥐여 주고 대신 쏘게 한다.", "align": "E",
             "ok": {"text": "총신이 터지며 그 사람의 소매가 그을렸다. 베린은 기록을 적으며 웃었다. “좋은 자료네요. 당신, 일 잘하겠어.”",
                    "fx": {**join("berin", 8, "meet-berin-proxy", "남을 시험대에 세웠다"), "rep": {"human": -2}, "flag": "meet-berin-done"}}},
            {"label": "위험한 장난에는 끼지 않는다.",
             "ok": {"text": "공터를 떠났다. 잠시 뒤 등 뒤에서 둔한 폭음이 울렸다.", "fx": {"flag": "meet-berin-passed"}}},
        ],
    },
]


def offer(cid, name, josa_i, josa_eun):
    return {
        "id": f"offer-{cid}", "kind": "scenario", "region": "any", "chain": True, "bg": "event-road",
        "title": f"(임시) {name}의 다음 길",
        "text": f"{name}{josa_i} 짐을 정리하다 모험단을 바라본다. 이번 일만이 아니라 앞으로도 함께할지 묻는다.",
        "choices": [
            {"label": f"{name}에게 정식으로 함께하자고 한다", "ok": {"text": "손이 맞잡혔다.", "fx": {"companion": {"id": cid, "do": "accept"}}}},
            {"label": "각자의 길을 존중한다", "ok": {"text": f"{name}{josa_eun} 자기 일로 돌아갔다.", "fx": {"companion": {"id": cid, "do": "part"}}}},
        ],
    }


def apply(events):
    new = EVENTS + [offer("nio", "니오", "가", "는"), offer("berin", "베린", "이", "은")]
    ids = {e["id"] for e in new}
    events[:] = [e for e in events if e["id"] not in ids] + new
    return events


if __name__ == "__main__":
    p = ROOT / "src/campaign/data/events.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    apply(data["events"])
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("new companion scenes:", len(ids := [e for e in data["events"] if e["id"] in ("meet-nio", "meet-berin", "offer-nio", "offer-berin")]))
