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


def bond(cid, n, key, why):
    return {"id": cid, "n": n, "key": key, "why": why}


# Nio's personal line (user 2026-12-13): she starts lawful evil and, through her personal scenes, can turn lawful
# neutral. Only the frame is here — the user writes the scenes. Acts 1 and 2 each offer a "push her toward mercy"
# choice (record nio-turn-1 / nio-turn-2) or a "take her way" choice; act 3 (bond 70) opens the turn only when both
# pushes were made. Both choices of an act give the same bond, so either road reaches act 3.
NIO_STORY = [
    {
        "id": "p-ni1", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 3,
        "title": "(틀) 니오 — 1막: 계약서 밖의 사람",
        "text": "(사용자가 채울 자리) 니오가 계약서에 이름이 없는 사람을 외면하는 일이 벌어진다. "
                "당신은 그녀를 말려 볼 수도, 그녀의 방식대로 두게 할 수도 있다.",
        "req": ["joined:nio", "bond:nio>=20", "!flag:p-ni1-done"],
        "choices": [
            {"label": "(틀) 계약서 밖의 사람도 사람이라고 니오를 설득한다", "align": "G",
             "ok": {"text": "(틀) 니오는 대꾸하지 않았지만 손을 멈췄다.",
                    "fx": {"flag": ["p-ni1-done", "nio-turn-1"], "bond": bond("nio", 5, "p-ni1-mercy", "계약서 밖의 사람을 감쌌다")}}},
            {"label": "(틀) 계약은 계약이라며 니오의 방식을 따른다", "align": "L",
             "ok": {"text": "(틀) 니오는 당신을 쓸 만한 사람이라고 여긴다.",
                    "fx": {"flag": "p-ni1-done", "bond": bond("nio", 5, "p-ni1-contract", "그녀의 방식을 따랐다")}}},
        ],
    },
    {
        "id": "p-ni2", "kind": "scenario", "region": "any", "bg": "event-karaz-hall", "weight": 3,
        "title": "(틀) 니오 — 2막: 룬에 새긴 값",
        "text": "(사용자가 채울 자리) 니오가 룬을 새겨 준 대가로 지나친 값을 받아 내려 한다. 그 값을 치를 수 없는 사람이 있다.",
        "req": ["joined:nio", "bond:nio>=20", "flag:p-ni1-done", "!flag:p-ni2-done"],
        "choices": [
            {"label": "(틀) 이번만은 값을 깎아 주자고 니오에게 청한다", "align": "G",
             "ok": {"text": "(틀) 니오는 처음으로 장부에 적지 않은 일을 했다.",
                    "fx": {"flag": ["p-ni2-done", "nio-turn-2"], "bond": bond("nio", 8, "p-ni2-mercy", "값을 깎아 주자고 청했다")}}},
            {"label": "(틀) 정한 값은 받아야 한다며 니오 편에 선다", "align": "L",
             "ok": {"text": "(틀) 니오는 값을 끝까지 받아 냈다.",
                    "fx": {"flag": "p-ni2-done", "bond": bond("nio", 8, "p-ni2-price", "정한 값을 받게 했다")}}},
        ],
    },
    {
        "id": "p-ni3", "kind": "scenario", "region": "any", "bg": "event-karaz-hall", "weight": 3,
        "title": "(틀) 니오 — 3막: 새로 쓰는 맹세",
        "text": "(사용자가 채울 자리) 니오가 오래 지켜 온 맹세 앞에 선다. 지금까지 당신이 보여 준 길이 그녀의 선택을 가른다.",
        "req": ["joined:nio", "bond:nio>=70", "flag:p-ni2-done", "!flag:p-ni3-done"],
        "choices": [
            {"label": "(틀) 니오가 계약 밖의 사람들까지 지키겠다고 새로 맹세하게 돕는다", "align": "L",
             "req": ["flag:nio-turn-1", "flag:nio-turn-2"],
             "ok": {"text": "(틀) 니오는 낡은 맹세 위에 새 룬을 새겼다. 그녀는 더 이상 장부만 보지 않는다.",
                    "fx": {"flag": ["p-ni3-done", "nio-redeemed"], "bond": bond("nio", 10, "p-ni3-oath", "새 맹세를 함께 새겼다"),
                           "companion": {"id": "nio", "do": "realign", "align": {"law": 1, "good": 0}}}}},
            {"label": "(틀) 니오의 맹세는 그대로 두고 그 무게를 함께 진다", "align": "L",
             "ok": {"text": "(틀) 니오는 변하지 않았다. 그래도 당신을 계약서 첫 줄에 적었다.",
                    "fx": {"flag": ["p-ni3-done", "nio-unchanged"], "bond": bond("nio", 10, "p-ni3-keep", "그녀의 맹세를 존중했다")}}},
            {"label": "(틀) 맹세를 깬 대가를 니오에게서 받아 낸다", "align": "E",
             "ok": {"text": "(틀) 니오는 값을 치렀다. 그리고 당신의 이름을 장부에서 지웠다.",
                    "fx": {"flag": ["p-ni3-done", "nio-betrayed"], "bond": bond("nio", -12, "p-ni3-betray", "그녀의 약점을 이용했다")}}},
        ],
    },
]


def apply(events):
    new = EVENTS + NIO_STORY + [offer("nio", "니오", "가", "는"), offer("berin", "베린", "이", "은")]
    ids = {e["id"] for e in new}
    events[:] = [e for e in events if e["id"] not in ids] + new
    return events


if __name__ == "__main__":
    p = ROOT / "src/campaign/data/events.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    apply(data["events"])
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("new companion scenes:", len(ids := [e for e in data["events"] if e["id"] in ("meet-nio", "meet-berin", "offer-nio", "offer-berin")]))
