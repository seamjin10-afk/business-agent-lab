"""Elite-career events (user design 2026-12-08), built into game/src/campaign/data/events.json.
Elite careers (config.json careers.elite) can only be taken through these events; every other career
is open to the "career change" endeavour.

- Ironbreaker: a dwarf in the company, Karaz Ankor, modest dwarf reputation (30).
- Swordmaster: outside Ulthuan, a forgotten sword form from Aenarion's war against Chaos, before the
  White Tower kept the sword dances; so a wandering High Elf may learn it.
Texts are [초안] drafts. Run: python3 scripts/build-careers.py
"""
import json
from pathlib import Path

P = Path(__file__).resolve().parents[1] / "src/campaign/data/events.json"
T = "[초안] "
DRAGON = json.loads((P.parent / "config.json").read_text(encoding="utf-8"))["careers"]["dragon"]


def c(label, ok=None, fail=None, **kw):
    out = {"label": label, **kw}
    if ok is not None: out["ok"] = ok
    if fail is not None: out["fail"] = fail
    return out


def r(text="", **fx):
    return {"text": T + text if text else "", "fx": fx}


def elite(id_, career, region, bg, title, text, accept, accepted, req, decline="지금은 사양한다", declined="제안은 거둬졌다. 언젠가 다시 올지도 모른다.", **kw):
    """One elite-career offer: the named member may accept (career change) or decline (it may come back)."""
    return {"id": id_, "kind": "scenario", "region": region, "bg": bg, "weight": 2, "repeat": 12,
            "req": [f"canbecome:{career}"] + req, "title": title, "text": T + text,
            "choices": [c(accept, ok=r(accepted, careerChange=career, **kw)), c(decline, ok=r(declined))]}


# a dishonourable choice in the Karaz main story (integrated scenario 2026-12-09: every k-NN-taken record)
SHAME = [f"flag:k-{i:02d}-taken" for i in range(1, 25)]

events = [
    # ------------------------------------------------ 드워프
    elite("career-ironbreaker", "dwarf-ironbreaker", "karaz", "event-karaz-hall", "지하 길의 수호자들",
          "그롬릴 갑옷을 입은 드워프들이 관문 아래 지하 길에서 올라온다. 아이언 브레이커 대장이 {who:dwarf-ironbreaker}을(를) 한참 바라본다. '네 이름을 들었다. 쥐와 고블린이 드나드는 어둠 속에서 등을 맡길 수 있는 자라면, 우리와 같은 맹세를 해도 된다.'",
          "{who:dwarf-ironbreaker}이(가) 아이언 브레이커의 맹세를 받아들인다",
          "맹세는 짧았다. 그날부터 그는 방패 벽의 일원이다. 모험단을 떠나지는 않는다. 지하 길이 부를 때 돌아올 뿐이다.",
          ["rep:dwarf>=30"], decline="지금은 모험단의 길이 먼저라며 사양한다", declined="대장은 고개를 끄덕였다. '지하 길은 기다린다. 늘 그래 왔다.'", rep={"dwarf": 3}),
    elite("career-hammerer", "dwarf-hammerer", "karaz", "event-karaz-hall", "왕의 망치",
          "벨레가르 왕의 근위대 해머러들이 원정 보고를 들으러 왔다. 근위대장은 {who:dwarf-hammerer}의 이름을 장부에서 찾아 짚는다. '왕 곁에 설 자는 피로 증명한 자뿐이다. 너는 증명했다. 맹세하겠느냐?'",
          "{who:dwarf-hammerer}이(가) 왕의 근위 맹세를 한다",
          "대망치가 손에 쥐어졌다. 왕의 이름 앞에서 맹세한 자는 왕이 부를 때 반드시 간다.",
          ["rep:dwarf>=60", "main:karaz>=23"], rep={"dwarf": 3}),
    elite("career-runesmith", "dwarf-runesmith", "karaz", "event-karaz-hall", "룬 대장간의 문",
          "늙은 룬로드가 대장간 문 앞에서 {who:dwarf-runesmith}을(를) 불러 세운다. '주인 있는 물건을 주인에게 돌려준 자라고 들었다. 룬은 정직한 손에만 머문다. 내 도제가 되겠느냐? 비밀을 지키는 것도 일이다.'",
          "{who:dwarf-runesmith}이(가) 룬로드의 도제가 된다",
          "모루 앞에서 첫 맹세를 했다. 룬의 이름 하나를 배우는 데도 몇 해가 걸린다고 한다. 그래도 시작이다.",
          ["rep:dwarf>=50", {"any": ["flag:returned-gromril", "flag:k-heirloom-returned", "flag:returned-dwarf-goods"]}]),
    elite("career-thane", "dwarf-thane", "karaz", "event-karaz-gate", "가문의 이름",
          "카라크 여덟 봉우리와 관문을 지킨 공으로 원로회가 {who:dwarf-thane}에게 가문의 영지와 이름을 내리겠다고 한다. 테인이 된다는 것은 가문의 원한과 맹세까지 짊어진다는 뜻이다.",
          "{who:dwarf-thane}이(가) 테인의 이름을 받는다",
          "원로들이 가문의 반지를 건넸다. 이제 그의 결정은 가문의 결정이 된다.",
          ["rep:dwarf>=70", "main:karaz>=24"], rep={"dwarf": 5}),
    elite("career-slayer", "94", "karaz", "event-karaz-gate", "치욕의 맹세",
          "{who:94}은(는) 관문에서 있었던 일을 잊지 못한다. 버려두고 온 사람들, 팔아넘긴 것들. 밤새 수염을 쥐어뜯던 그가 이발사를 찾는다. 슬레이어의 맹세는 죽음으로만 끝난다.",
          "{who:94}이(가) 머리를 깎고 슬레이어의 맹세를 한다",
          "주황빛으로 세운 머리, 새로 새긴 문신. 그는 더 이상 수치를 숨기지 않는다. 명예로운 죽음을 찾을 뿐이다.",
          [{"any": SHAME}], decline="수치를 안고 살아간다", declined="그는 이발사의 가게 앞에서 발길을 돌렸다."),

    # ------------------------------------------------ 하이엘프
    {"id": "career-sword-1", "kind": "scenario", "region": "any", "bg": "event-road", "weight": 2, "repeat": 6,
     "req": ["canbecome:elf-swordmaster", "!region:ulthuan", "!flag:sword-form-learned", "!flag:sword-form-sold", "!flag:sword-form-returned"],
     "title": "잊혀진 검식",
     "text": T + "무너진 감시탑 지하에서 엘프 글자가 새겨진 석판이 나온다. 아에나리온이 카오스의 대군과 싸우던 시절, 아직 백색탑이 검무를 맡기 전에 떠돌던 검사가 남긴 검식이다. 울수안에서는 잊힌 형태이고, 이것을 익히는 데 백색탑의 허락은 필요 없다. {who:elf-swordmaster}이(가) 석판 앞에 오래 서 있다.",
     "choices": [
         c("석판의 동작을 하나하나 해독한다", check={"stat": "Int", "diff": "challenging"},
           ok=r("흐릿한 그림과 글귀가 하나의 흐름으로 이어졌다. 이것은 검을 휘두르는 법이 아니라 숨 쉬는 법에 가깝다.", next="career-sword-2"),
           fail=r("동작의 순서를 다 읽어 내지 못했다. 석판의 탁본을 떠 두었다. 언젠가 다시 볼 수 있을 것이다.", flag="sword-form-partial")),
         c("석판을 수집가에게 판다", align="E",
           ok=r("수집가는 값을 후하게 쳤다. 석판은 어느 귀족의 응접실 장식이 되었다.", gold=60, rep={"elf": -5}, flag="sword-form-sold")),
         c("그대로 묻어 두고 떠난다", ok=r("석판은 다시 흙에 덮였다."))]},
    {"id": "career-sword-2", "kind": "scenario", "region": "any", "chain": True, "bg": "event-road",
     "title": "백색탑 밖의 검무",
     "text": T + "검식은 몸에 익으려 한다. 한편 이 석판은 백색탑이 오래 찾아 온 기록일지도 모른다. {who:elf-swordmaster}은(는) 스스로 익힐 것인가, 탑에 돌려보낼 것인가.",
     "choices": [
         c("{who:elf-swordmaster}이(가) 검식을 몸에 새긴다 (소드마스터로 전직)",
           ok=r("며칠 밤을 새운 끝에 검이 몸의 일부가 되었다. 백색탑의 이름은 없지만, 검은 검마스터의 것이다.",
                careerChange="elf-swordmaster", xp=50, flag="sword-form-learned")),
         c("석판을 호에스의 백색탑에 보낸다", align="LG",
           ok=r("탑에서 짧은 감사의 편지가 왔다. 잊힌 검식은 다시 탑의 서고로 돌아갔다.", rep={"elf": 10}, flag="sword-form-returned"))]},
    elite("career-loremaster", "elf-loremaster-of-hoeth", "ulthuan", "event-ulthuan-court", "호에스의 부름",
          "백색탑의 사자가 {who:elf-loremaster-of-hoeth}을(를) 찾아왔다. 검과 지식을 함께 다루는 자, 로어마스터의 길을 걸을 자격이 있는지 탑이 시험하겠다고 한다. 잊힌 기록을 탑에 돌려준 일도 탑은 기억한다.",
          "{who:elf-loremaster-of-hoeth}이(가) 백색탑의 시험을 받아들인다",
          "탑의 서고에서 긴 밤이 이어졌다. 이제 그는 칼과 책 사이에 선 로어마스터의 길을 걷는다.",
          ["rep:elf>=50", {"any": ["flag:sword-form-returned", "main:ulthuan>=12"]}]),
    elite("career-mage", "elf-mage", "ulthuan", "event-ulthuan-court", "사피에리의 탑",
          "{who:elf-mage}의 손끝에 마법의 바람이 맺히는 것을 본 탑의 마법사가 말을 건다. '배우지 않은 재능은 너와 주변을 함께 태운다. 탑으로 오겠느냐?'",
          "{who:elf-mage}이(가) 백색탑의 학생 마법사가 된다",
          "바람의 이름을 하나씩 배우기 시작했다. 탑의 규율은 엄격하지만 문은 열렸다.",
          ["rep:elf>=40"]),
    elite("career-shadow-warrior", "elf-shadow-warrior", "ulthuan", "event-ulthuan-coast", "나가리스의 그림자",
          "광산에서 드루키와 싸운 소식을 들은 회색 망토의 엘프가 {who:elf-shadow-warrior}에게 다가온다. 나가리스의 쉐도우 워리어다. '그들은 우리의 형제였다. 그래서 우리가 그들을 사냥한다. 함께하겠느냐?'",
          "{who:elf-shadow-warrior}이(가) 쉐도우 워리어의 길을 받아들인다",
          "그림자 속에서 활과 칼을 다루는 법, 소리 없이 움직이는 법을 배우기 시작했다.",
          ["rep:elf>=30", "main:ulthuan>=14"]),
    elite("career-silver-helm", "elf-silver-helm", "ulthuan", "event-ulthuan-court", "실버 헬름",
          "귀족 기사단의 사절이 {who:elf-silver-helm}에게 실버 헬름의 자리를 권한다. 다만 말과 갑주는 스스로 마련해야 한다.",
          "{who:elf-silver-helm}이(가) 말과 갑주를 마련해 실버 헬름이 된다 (골드 50)",
          "은빛 투구가 햇빛에 빛났다. 기사단의 이름이 그의 이름 뒤에 붙었다.",
          ["rep:elf>=40"], gold=-50),
    elite("career-dragon-prince", "elf-dragon-prince", "ulthuan", "event-ulthuan-coast", "칼레도르의 불꽃",
          "카엘라의 추천장이 칼레도르의 드래곤 프린스들에게 닿았다. 코티크를 구한 자라면 칼레도르의 기사단에 설 자격이 있다는 답이 왔다. {who:elf-dragon-prince}에게 용의 비늘 갑주를 입을 길이 열렸다.",
          "{who:elf-dragon-prince}이(가) 드래곤 프린스의 서약을 한다",
          "칼레도르의 불꽃 문장이 망토에 새겨졌다. 화염을 막는 드래곤 아머 한 벌이 함께 내려졌다. 잠든 용들이 깨어나는 날, 그는 그 곁에 설 것이다.",
          ["rep:elf>=70", "main:ulthuan>=24", "bond:kaela>=45"], rep={"elf": 5}),

    # 지거나 사양하면 2년(12턴) 뒤에 다시 용의 산에 오를 기회가 온다 (사용자 2026-12-09)
    {"id": "career-dragon-tame", "kind": "scenario", "region": "ulthuan", "bg": "event-ulthuan-coast", "weight": 3, "repeat": 12,
     "req": ["dragontamer"],
     "title": "용의 산",
     "text": T + "칼레도르의 화산 봉우리 깊은 곳에 용들이 잠들어 있다. 드레이크마스터 {tamer}이(가) 용의 노래를 부르자 바위 같은 비늘이 움직인다. 잠에서 깬 용은 노래하는 자가 등에 오를 자격이 있는지 힘으로 시험하려 한다. 드래곤 아머가 불길을 막아 줄 것이다.",
     "choices": [
         c("{tamer}이(가) 용의 시험에 응한다", align="L",
           ok=r(fight={"enemies": ["dragon"], "label": "잠에서 깬 용", "background": "battle-coast", "ally": "elf",
                       "win": r("용이 고개를 숙였다. 노래가 닿았다. 이제 그 등에 오를 수 있다.", dragonTame=True, xp=100, fame=2),
                       # 가끔은 정예 용이 깨어난다 (사용자 2026-12-09): 더 강하고, 길들이면 그 수치가 탈것에도 남는다
                       "rare": {"chance": DRAGON["eliteChance"], "enemies": ["dragon-elite"], "label": "잠에서 깬 " + DRAGON["eliteName"].replace("칼레도르의 ", ""),
                                "note": "비늘에 오래된 흉터가 가득한 늙은 용이 깨어났다. 보통 용보다 훨씬 강한 정예 용이다.",
                                "win": r("늙은 용이 마침내 고개를 숙였다. 이런 용을 길들인 드래곤 프린스는 칼레도르의 노래에 이름을 남긴다.", dragonTame="elite", xp=150, fame=4)},
                       "lose": r("용은 꼬리를 한 번 휘두르고 다시 잠들었다. 노래가 아직 부족했다. 몇 해가 지나 노래가 깊어지면 다시 오를 수 있을 것이다.")})),
         c("아직 때가 아니다 (도전하지 않는다)", ok=r("산을 내려왔다. 용들은 기다린다. 늘 그래 왔다. 몇 해 뒤에 다시 부름이 올 것이다."))]},

    # ------------------------------------------------ 우드엘프
    elite("career-ghost-strider", "wood-ghost-strider", "empire", "event-empire-forest", "숲의 유령",
          "제국의 깊은 숲에서 기척 없는 궁수가 {who:wood-ghost-strider}의 앞에 나타난다. 아셀 로렌을 떠나 숲을 지키는 고스트 스트라이더다. '숲이 너를 기억한다. 우리처럼 걸어 보겠느냐?'",
          "{who:wood-ghost-strider}이(가) 고스트 스트라이더의 길을 걷는다",
          "발자국을 남기지 않는 걸음을 배우기 시작했다. 숲은 그를 받아들였다.",
          ["rep:elf>=40"]),
]

data = json.loads(P.read_text(encoding="utf-8"))
data["events"] = [e for e in data["events"] if not e["id"].startswith("career-")] + events
P.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(events), "career events")
