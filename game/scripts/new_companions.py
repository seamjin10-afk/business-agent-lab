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
        "title": "니오 — 적힌 대로",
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
        "title": "베린 — 시험 사격",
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
        "title": f"{name}의 다음 길",
        "text": f"{name}{josa_i} 짐을 정리하다 모험단을 바라본다. 이번 일만이 아니라 앞으로도 함께할지 묻는다.",
        "choices": [
            {"label": f"{name}에게 정식으로 함께하자고 한다", "ok": {"text": "손이 맞잡혔다.", "fx": {"companion": {"id": cid, "do": "accept"}}}},
            {"label": "각자의 길을 존중한다", "ok": {"text": f"{name}{josa_eun} 자기 일로 돌아갔다.", "fx": {"companion": {"id": cid, "do": "part"}}}},
        ],
    }


def bond(cid, n, key, why):
    return {"id": cid, "n": n, "key": key, "why": why}


# Nio's personal line (user 2026-12-13): she starts lawful evil and, through her personal scenes, can turn lawful
# neutral. The user wrote the scenes in the text editor (their lines are the raw text here too). Acts 1 and 2 each have a
# choice that pushes her toward mercy (records nio-turn-1 / nio-turn-2; act 2's gives no bond, act 1's costs dwarf
# standing). Act 3 (bond 70): the Hrungil hunters catch up with her — fighting beside her (ten dwarfs: three ranger bands
# and a Runelord, bond +20 exactly) leads straight to 「살아가는 방식」 (p-ni4), where sparing the wounded turns her only
# when both pushes were made; otherwise, and when they are finished off, the dwarfs' grudge grows (-15).
NIO_STORY = [
    {
        "id": "p-ni1", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 3,
        "title": "침묵의 형제단",
        "text": "\"나랑 오래 엮여서 좋을 게 없을걸, 이래 봬도 분노한 난쟁이 수백에게 쫓기는 몸이거든.\"\n"
                "곧이어 그녀는 자신과 같은 정식 도제 과정을 밟지 않고 무단으로 룬을 새기는 드워프를 침묵의 형제단이라 부른다 설명했다.\n"
                "\"저번에는 거의 아슬아슬했지, 흐룽길 결사단 놈들이 내 뒤통수에 총알을 갈겨댔으니까. 두고 보라고 언젠가 그놈들 모두 밟아 줄 테니까.\"",
        "req": ["joined:nio", "bond:nio>=20", "!flag:p-ni1-done"],
        "choices": [
            {"label": "제국 땅에서 카라즈 앙코르의 규칙은 안 통한다.", "align": "G",
             "ok": {"text": "니오는 그 말에 비웃는 듯한 미소를 지었지만\n굳이 대꾸하진 않았다.",
                    "fx": {"flag": ["p-ni1-done", "nio-turn-1"], "rep": {"dwarf": -5},
                           "bond": bond("nio", 5, "p-ni1-mercy", "배짱을 보여주었다.")}}},
            {"label": "문제가 생기면 그때 헤어지면 된다.", "align": "L",
             "ok": {"text": "\"맞는 말이네.\"\n그 말을 끝으로 한동안 침묵이 이어졌다.",
                    "fx": {"flag": "p-ni1-done"}}},
        ],
    },
    {
        "id": "p-ni2", "kind": "scenario", "region": "any", "bg": "event-karaz-hall", "weight": 3,
        "title": "계산서",
        "text": "그린스킨 무리로부터 상단을 구해냈다.\n니오는 살려준 대가로 지나친 값을 받아 내려 한다.\n그 값을 치를 수 없는 사람이 있다.",
        "req": ["joined:nio", "bond:nio>=20", "flag:p-ni1-done", "!flag:p-ni2-done"],
        "choices": [
            {"label": "이번만은 값을 깎아 주자고 니오에게 청한다.", "align": "G",
             "ok": {"text": "니오는 처음으로 돈을 받지 않고 이타적인 행위를 했다.",
                    "fx": {"flag": ["p-ni2-done", "nio-turn-2"]}}},
            {"label": "정한 값은 받아야 한다며 니오 편에 선다", "align": "L",
             "ok": {"text": "니오는 값을 끝까지 받아 냈다.",
                    "fx": {"flag": "p-ni2-done", "bond": bond("nio", 8, "p-ni2-price", "정한 값을 받게 했다")}}},
        ],
    },
    {
        "id": "p-ni3", "kind": "scenario", "region": "any", "bg": "event-karaz-hall", "weight": 3,
        "title": "피로 쓰는 맹세",
        "text": "니오를 추적하는 흐룽길 결사단이 마침내 그녀를 따라잡았다.\n룬의 비밀은 입이 무거운 드워프 사회에서도 가장 귀중한 비밀.\n타협의 여지는 없다.",
        "req": ["joined:nio", "bond:nio>=70", "flag:p-ni2-done", "!flag:p-ni3-done"],
        "choices": [
            {"label": "니오와 함께 싸운다.", "align": "L",
             "ok": {"text": "니오는 놀란 표정을 짓는다.\n내가 그녀를 팔아치우거나, 혹은 버리고 도망갈 거라 예상했던 듯하다.\n\"오늘은 그룽니께 참으로 슬픈 날이 될 거요.\"",
                    "fx": {"fight": {
                        "enemies": ["hrungil-ranger-swarm", "hrungil-ranger-swarm", "hrungil-ranger-swarm", "dwarf-runelord"],
                        "label": "흐룽길 결사단", "background": "battle-forest",
                        "win": {"text": "", "fx": {"flag": ["p-ni3-done", "p-ni3-fought"], "next": "p-ni4",
                                                   "bond": {**bond("nio", 20, "p-ni3-oath", "이제 서로는 단순한 친구를 넘어 가족처럼 가까운 전우이자 맹세로 맺어진 동료다."), "raw": True}}},
                        "lose": {"text": "결사단의 쇠뇌가 빗발치자 더는 버틸 수 없었다. 니오를 부축해 간신히 몸을 뺐지만, 그들은 다시 찾아올 것이다.",
                                 "fx": {}}}}}},
            {"label": "니오를 두고 도망친다.", "align": "L",
             "ok": {"text": "니오 역시도 품속에서 뭔가를 터트리더니\n당신의 뒤를 금방 쫓아왔다.",
                    "fx": {"flag": ["p-ni3-done", "nio-unchanged"]}}},
            {"label": "니오를 붙잡아 흐룽길 결사단에 넘긴다.", "align": "E",
             "ok": {"text": "니오는 여태껏 살아오며 벌인 일들의 값을 치렀다.\n드워프들은 원한의 서에서 당신의 이름을 지웠다.\n여전히 경멸하는 표정이긴 하다만.",
                    "fx": {"flag": ["p-ni3-done", "nio-betrayed"], "companion": {"id": "nio", "do": "die"}}}},   # user 2026-12-13: handed over, she dies
        ],
    },
    {
        "id": "p-ni4", "kind": "scenario", "region": "any", "chain": True, "bg": "event-karaz-hall",
        "title": "살아가는 방식",
        "text": "당신에게 덤벼든 거의 모든 드워프는 죽거나 죽어가고 있다.\n개중 아직 치료받으면 목숨을 건질 수 있는 자들이 눈에 밟힌다.\n\n"
                "물론 살려준다고 해서 그들이 당신에게 고마워할 일은 없을 것이다.\n오히려 죽이려 들면 들었지.",
        "choices": [
            {"label": "살려준다.", "align": "G",
             "ok": {"text": "드워프들은 원수에게 치료받느니 얼굴에 침을 뱉고 차라리 죽기를 택했다.",
                    "fx": {"flag": "p-ni4-done", "rep": {"dwarf": -15}}},
             # every choice of her line taken toward mercy (acts 1 and 2; act 3's fight is how this scene is reached)
             "okIf": [{"req": ["flag:nio-turn-1", "flag:nio-turn-2"],
                       "text": "모든 드워프들은 놀랍게도 숨이 붙어있었다.\n당신과 다니며 여러 심경의 변화가 있었던 니오가 손속에 자비를 두었던 듯하다.\n"
                               "\"이쯤 하자고, 영감님들도 나처럼 70살도 안 된 영비어드한테 처맞은 게 소문나긴 싫을 거 아니야.\"\n"
                               "\"그러지.... 니오라는 드워프는 여기서 죽은 거야.\"",
                       "fx": {"flag": ["p-ni4-done", "nio-redeemed"],
                              "companion": {"id": "nio", "do": "realign", "align": {"law": 1, "good": 0}}}}]},
            {"label": "처리한다.", "align": "E",
             "ok": {"text": "당장은 추격자들을 처리했지만\n앞으로 평생을 드워프 습격자들에게 시달리며 살아야 한다.",
                    "fx": {"flag": "p-ni4-done", "rep": {"dwarf": -15}}}},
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
