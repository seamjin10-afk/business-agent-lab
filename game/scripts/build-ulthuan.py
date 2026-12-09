"""Builds the Ulthuan main story drafts (docs: ULTHUAN_CAMPAIGN_REWRITE_04, CLAUDE_COMPANION_BRIEF)
into game/src/campaign/data/events.json, replacing the older ul-main samples and major-cult/nkari.

All text is a draft marked [초안] for the user to rewrite. Run: python3 scripts/build-ulthuan.py
"""
import sys
sys.exit("이 스크립트는 2026-12-09 세 지역 통합 시나리오로 대체되었다: python3 scripts/build-integrated.py (느카리 단계 사건은 events.json에 남아 있다)")
import json
from pathlib import Path

P = Path(__file__).resolve().parents[1] / "src/campaign/data/events.json"
T = "[초안] "
R = "ulthuan"


SCEN = [(1, "s1"), (5, "s2"), (8, "s3"), (13, "s4"), (19, "s5"), (24, "s6")]


def ev(order, title, text, choices, bg="event-ulthuan-coast", **kw):
    scen = [s for o, s in SCEN if order >= o][-1]
    return {"id": f"ul-{order:02d}", "kind": "main", "region": R, "order": order, "bg": bg, "scenario": scen,
            "title": title, "text": T + text, "choices": choices, **kw}


def c(label, ok=None, fail=None, **kw):
    out = {"label": label, **kw}
    if ok is not None: out["ok"] = ok
    if fail is not None: out["fail"] = fail
    return out


def r(text="", **fx):
    return {"text": T + text if text else "", "fx": fx}


def fight(enemies, label, win=None, lose=None, bg="battle-coast", ally=None):
    f = {"enemies": enemies, "label": label, "background": bg}
    if ally: f["ally"] = ally
    if win: f["win"] = win
    if lose: f["lose"] = lose
    return f


def bond(id_, n, key, why):
    return {"id": id_, "n": n, "key": key, "why": why}


LEAVE = lambda who: {"id": who, "do": "leave"}
JOIN = lambda who: {"id": who, "do": "join"}

events = [
    # ------------------------------------------------ 시나리오 1 — 돌아갈 배삯
    ev(1, "지급되지 않은 보수",
       "호송 일을 마치고 로세른 항구에 닿았다. 창고주는 화물이 모자란다며 보수 지급을 미룬다. 운반을 중개한 인간 레온도 수수료를 받지 못했다며 얼굴을 찌푸린다. 그가 같은 피해자인지 한패인지는 알 수 없다. 항구 담당자는 실종된 운반꾼부터 데려오라고 한다.",
       [c("레온에게 책임을 묻는다", r("레온은 어깨를 으쓱했다. '좋아, 그럼 각자 알아서 하지.' 그래도 운반꾼이 사라진 폐허 위치는 알려 주었다.",
                                 companion={"id": "leon", "do": "meet"}, bond=bond("leon", -10, "s1-blame", "책임을 떠넘김"))),
        c("계약서와 지급 내역을 대조해 본다", check={"skill": "Evaluate", "diff": "average"},
          ok=r("숫자가 맞지 않는다. 누군가 화물을 빼돌렸다. 레온이 장부를 들여다보더니 이번 회수 일에 한해 함께하겠다고 한다.", xp=20,
               flag="s1-ledger", companion=JOIN("leon"), bond=bond("leon", 5, "s1-together", "함께 원인을 찾음")),
          fail=r("장부는 너무 복잡하다. 레온이 한숨을 쉬며 일단 운반꾼부터 찾자고 한다.", companion=JOIN("leon"))),
        c("레온과 손잡고 운반꾼을 찾는다", r("레온은 계산이 빠르다. '네 몫과 내 몫, 둘 다 받아 내자.'",
                                     companion=JOIN("leon"), bond=bond("leon", 5, "s1-together", "함께 원인을 찾음")))]),
    ev(2, "폐허의 운반꾼",
       "해안 폐허에서 운반꾼이 장부를 끌어안고 숨어 있다. 그린스킨 잔당이 그를 찾아 돌무더기를 뒤지고 있다.",
       [c("운반꾼과 장부부터 빼낸다", align="G",
          ok=r(fight=fight(["goblin-swarm", "goblin"], "그린스킨 잔당",
                           win=r("운반꾼은 살았다. 회수품 일부는 바다에 떨어졌다.", rep={"elf": 3}, flag="s1-porter",
                                 bond=bond("leon", 5, "s1-people", "사람을 먼저 구함")),
                           lose=r("그린스킨은 흩어졌지만 운반꾼은 크게 다쳤다."), bg="battle-forest"))),
        c("회수품을 먼저 챙긴다", align="E",
          ok=r(fight=fight(["goblin-swarm", "goblin"], "그린스킨 잔당",
                           win=r("회수품은 건졌다. 운반꾼은 다리를 절며 혼자 빠져나왔다.", gold=25, rep={"elf": -3}),
                           bg="battle-forest")))]),
    ev(3, "드워프 장인의 표식",
       "건진 회수품에 드워프 장인의 소유 표식이 새겨져 있다. 그때 재건 사업 기록을 찾던 아리안 여공후의 사람이 다가와, 기록을 넘기면 통행과 체류를 돕겠다고 한다.",
       [c("드워프 장인을 찾아 돌려준다", align="LG",
          ok=r("장인은 말없이 물건을 받았다. 그의 이름이 당신의 수첩에 남았다.", rep={"dwarf": 6}, flag="returned-dwarf-goods")),
        c("팔아서 장비 값에 보탠다", align="E", ok=r("값은 좋았다.", gold=40, rep={"dwarf": -4})),
        c("아리안 여공후의 후원을 받는다", align="L",
          ok=r("통행증을 받았다. 부탁할 일이 생기면 연락하겠다는 말과 함께.", gold=10, flag="arian-patron"))]),
    ev(4, "정산",
       "실제 손실과 횡령 책임이 드러났다. 이제 보수를 받아 낼 차례다. 남은 운반꾼들도 몫을 받지 못했다.",
       [c("내 몫만 받고 물러난다", ok=r("자기 몫을 챙겼다. 레온도 제 몫을 받아 본업으로 돌아갔다.", gold=20, companion=LEAVE("leon"))),
        c("운반꾼들의 몫까지 받아 낸다", align="G", check={"skill": "Intimidate", "diff": "challenging"},
          ok=r("창고주는 이를 갈며 전부 내놓았다. 레온이 웃었다. '다음에도 같이 하지.'", gold=15, rep={"elf": 4}, flag="porters-paid",
               bond=bond("leon", 8, "s1-fair", "모두의 몫을 받아 냄"), companion=LEAVE("leon")),
          fail=r(fight=fight(["thug", "thug"], "창고주의 일꾼들", bg="battle-town",
                             win=r("일꾼들을 물리치자 창고주가 돈을 내놓았다.", gold=15, rep={"elf": 4}, flag="porters-paid",
                                   bond=bond("leon", 8, "s1-fair", "모두의 몫을 받아 냄"), companion=LEAVE("leon")),
                             lose=r("돈은 받지 못했다. 레온은 씁쓸하게 떠났다.", companion=LEAVE("leon"))))),
        c("레온의 몫까지 운반꾼들에게 넘긴다", ok=r("운반꾼들은 고마워했다. 레온은 한참 당신을 바라보다 말없이 떠났다.",
                                          rep={"elf": 3}, bond=bond("leon", -8, "s1-forfeit", "허락 없이 내 몫을 포기함"), companion=LEAVE("leon")))]),

    # ------------------------------------------------ 시나리오 2 — 회색 참나무의 밤
    ev(5, "회색 참나무 주점",
       "공연 주점 '회색 참나무'. 정산을 마무리하러 들렀는데 레온이 다른 거래 때문에 와 있다. 악사의 노래, 낯익은 종업원, 단골들의 잡담. 오랜만에 평범한 밤이다.",
       [c("레온과 한잔 나눈다", ok=r("레온은 요즘 거래가 꼬였다고 투덜댔다.", companion=JOIN("leon"),
                                    bond=bond("leon", 3, "s2-drink", "다시 만나 반가워함"))),
        c("공연을 즐긴다", ok=r("음악이 좋았다.", xp=10, companion=JOIN("leon")))], bg="event-empire-inn"),
    ev(6, "잔을 던진 귀족",
       "값비싼 와인을 마신 귀족이 갑자기 잔을 던지고 칼을 뽑는다. 눈동자가 보랏빛으로 물들었다. 무대 뒤에는 공연자들과 종업원이 갇혀 있다.",
       [c("함께 귀족을 제압한다",
          ok=r(fight=fight(["cult-noble", "bandit"], "광란의 귀족과 호위", bg="battle-town", ally="elf",
                           win=r("귀족은 쓰러졌다. 무대 뒤 사람들은 겁에 질린 채 남아 있다.", rep={"elf": 3}, xp=30)))),
        c("레온에게 사람들을 대피시키게 하고 싸운다", align="G",
          ok=r(fight=fight(["cult-noble"], "광란의 귀족", bg="battle-town", ally="elf",
                           win=r("모두 무사히 빠져나왔다. 레온이 숨을 고르며 웃었다. '역할 분담 좋았어.'", rep={"elf": 6}, xp=30,
                                 flag="patrons-saved", bond=bond("leon", 5, "s2-roles", "역할을 믿고 맡김")))))], bg="event-empire-inn"),
    ev(7, "조사관 이실렌",
       "수비대 조사관 이실렌이 도착한다. 그가 받은 사전 보고와 눈앞의 현장은 다르다. 그는 조사에 협조하라고 요구한다. 곧 귀족 가문의 사람이 찾아와 치료비와 합의금을 내민다. 조건은 한 목격자에게 책임을 돌리는 것이다.",
       [c("물증과 목격자를 지킨다", align="L",
          ok=r("이실렌이 처음으로 당신을 똑바로 보았다.", rep={"elf": 2}, flag="evidence-kept",
               companion=JOIN("isilen"), bond=bond("isilen", 8, "s2-evidence", "물증을 지킴"))),
        c("합의금을 받고 목격자에게 책임을 돌린다", align="CE",
          ok=r("돈은 두둑했다. 이실렌은 아무 말 없이 기록을 덮었다.", gold=50, rep={"elf": -8}, flag="scapegoat",
               companion=JOIN("isilen"), bond=bond("isilen", -15, "s2-scapegoat", "무고한 사람에게 죄를 씌움"))),
        c("레온을 범인으로 몰아 빠져나온다", align="E", req="with:leon",
          ok=r("레온의 얼굴이 하얗게 질렸다. 그는 그날 밤 사라졌다.", flag="leon-betrayed", companion=JOIN("isilen"),
               bond=[bond("leon", -30, "s2-betray", "나를 팔아넘김"), bond("isilen", -5, "s2-betray-seen", "동료를 희생시킴")]))],
       bg="event-empire-inn"),

    # ------------------------------------------------ 시나리오 3 — 누구의 증인인가
    ev(8, "두 후원자",
       "도움을 주겠다는 귀족들이 각기 다른 원본과 증언을 요구한다. 아리안 여공후는 보호를 약속하지만 그녀에게 불리한 사실은 감춰 달라고 한다. 경쟁 가문은 더 많은 돈을 제시한다.",
       [c("아리안의 보호를 받는다", ok=r("보호는 확실하다. 대가도 확실하다.", gold=20, rep={"elf": 2}, flag="arian-patron")),
        c("경쟁 가문의 돈을 받는다", align="E", ok=r("돈은 받았다. 아리안은 당신을 차갑게 대할 것이다.", gold=35, flag="rival-patron")),
        c("어느 쪽에도 매이지 않는다", align="L",
          ok=r("이실렌이 고개를 끄덕였다.", bond=bond("isilen", 3, "s3-independent", "어느 편에도 서지 않음")))],
       bg="event-ulthuan-court"),
    ev(9, "사라진 종업원",
       "주점의 종업원 하나가 사라졌다. 그녀가 그날 밤 판매자의 얼굴을 보았다는 소문이 돈다.",
       [c("소문을 따라 행방을 쫓는다", check={"skill": "Gossip", "diff": "average"},
          ok=r("협박당해 숨어 있던 그녀를 찾았다.", xp=30, flag="witness-found"),
          fail=r(fight=fight(["human", "human"], "회유된 경비", bg="battle-town",
                             win=r("경비들을 물리치고 그녀를 찾았다.", flag="witness-found", xp=20)))),
        c("이실렌에게 수비대 기록을 요청한다", req="with:isilen",
          ok=r("이실렌이 절차를 밟아 그녀의 숨은 곳을 찾아냈다.", xp=20, flag="witness-found",
               bond=bond("isilen", 4, "s3-procedure", "그의 절차를 믿음")))], bg="event-empire-town"),
    ev(10, "레온의 숨긴 거래",
       "레온이 떠날 짐을 싸고 있다. 그가 자신만 처벌받는 거래가 오가고 있다는 것을 알게 된 것이다. 그도 무언가를 숨겨 왔다.",
       [c("숨긴 일을 털어놓게 한다", req="!flag:leon-betrayed", check={"skill": "Charm", "diff": "easy"},
          ok=r("레온은 오래 망설이다 말했다. 와인 상자를 중개한 것이 자기였다고. 알고 한 일은 아니었다고.", flag="leon-cleared",
               bond=bond("leon", 10, "s3-truth", "내 잘못을 감당하게 도움"), companion=JOIN("leon")),
          fail=r("그는 끝내 입을 열지 않았지만, 떠나지는 않았다.", bond=bond("leon", 3, "s3-tried", "이야기를 들어 줌"), companion=JOIN("leon"))),
        c("그의 증언을 비싼 값에 판다", align="E",
          ok=r("값은 좋았다. 레온은 당신을 다시 찾지 않을 것이다.", gold=60, flag="leon-sold", bond=bond("leon", -30, "s3-sold", "내 증언을 팖")))],
       bg="event-empire-town"),
    ev(11, "공개 심리",
       "공개 심리 날이다. 손에 든 원본과 증언을 어떻게 쓸지 정해야 한다.",
       [c("원본을 모두 제출한다", align="L", req={"any": ["flag:evidence-kept", "flag:witness-found"]},
          ok=r("심리는 판매자를 지목했다. 모험단은 정식으로 화물 조사를 맡을 근거를 얻었다.", rep={"elf": 8}, fame=1,
               bond=bond("isilen", 8, "s3-original", "원본을 감추지 않음"))),
        c("일부만 넘기고 나머지는 거래한다", ok=r("이득은 챙겼다. 진실의 절반은 금고 속에 남았다.", gold=30, rep={"elf": -2})),
        c("증거가 부족한 채 증언한다", ok=r("심리는 흐지부지 끝났지만, 조사를 이어 갈 길은 남았다.", xp=10))],
       bg="event-ulthuan-court"),
    ev(12, "각자의 자리",
       "심리가 끝났다. 이실렌은 부대로 복귀하라는 명령을 받았다. 레온은 짐을 들고 당신 앞에 섰다.",
       [c("레온에게 함께 일하자고 한다", req=["recruit:leon", "flag:leon-cleared", "with:leon"],
          ok=r("'남의 계약 말고, 우리 일을 해 보자.' 레온이 손을 내밀었다.", companion={"id": "leon", "do": "accept"},
               **{"flag": "leon-joined"})),
        c("다음에 또 보자며 헤어진다", ok=r("레온은 손을 흔들고 항구로 사라졌다. 이실렌도 경례하고 떠났다.",
                                    companion=LEAVE("leon")))], bg="event-ulthuan-coast"),

    # ------------------------------------------------ 시나리오 4 — 빈 선창의 화물
    ev(13, "너무 깔끔한 장부",
       "의심스러운 작은 배는 비어 있고, 정식 선박의 적재 기록은 지나치게 깔끔하다. 합법적인 운송에 무언가 섞여 있다.",
       [c("하역 흔적과 운반꾼 증언을 맞춰 본다", check={"skill": "Perception", "diff": "average"},
          ok=r("밤에만 내려지는 '정상 화물'이 있었다.", xp=30, flag="cargo-clue"),
          fail=r("단서를 놓쳤다. 다른 길을 찾아야 한다.", xp=10)),
        c("이실렌에게 근거를 보여 주고 함께 조사한다", req="met:isilen",
          ok=r("이실렌은 상부 명령의 빈틈을 짚어 냈고, 임무 범위 안에서 동행하기로 했다.", xp=30, flag="cargo-clue",
               companion=JOIN("isilen"), bond=bond("isilen", 5, "s4-proof", "근거로 설득함")))]),
    ev(14, "후원자의 약속",
       "조사 내용이 새어 나가 증인들이 사라졌다. 지하 시설에 무장한 자들이 있다. 후원자에게 지원을 청하자, 맹약 때문에 드래곤 프린스 카엘라가 광산 작전을 저지할 때까지만 함께하기로 한다.",
       [c("카엘라에게 사정을 모두 털어놓는다", align="L",
          ok=r("카엘라는 짧게 고개를 끄덕였다. '약속은 함부로 하지 마라. 나도 그러지 않는다.'",
               companion=JOIN("kaela"), bond=bond("kaela", 5, "s4-honest", "사정을 숨기지 않음"))),
        c("그녀를 미끼로 쓸 생각은 말하지 않는다", align="E",
          ok=r("카엘라는 아무것도 모른 채 앞장섰다.", flag="kaela-bait", companion=JOIN("kaela")))], bg="event-ulthuan-court"),
    ev(15, "광산의 드루키",
       "버려진 광산 깊은 곳, 검은 갑옷의 드루키가 상자를 지키고 있다. 대치, 우회, 감시 역할을 나눠야 한다.",
       [c("역할을 나눠 들이친다",
          ok=r(fight=fight(["druchii-corsair", "druchii-corsair", "cult-acolyte"], "광산의 드루키", bg="battle-hall", ally="elf",
                           win=r("드루키들이 쓰러졌다. 하나가 살아서 숨을 몰아쉰다.", xp=50, fame=1),
                           lose=r("광산에서 물러났다. 그들은 더 깊이 숨었다.")))),
        c("카엘라를 앞세워 시선을 끈다", req="flag:kaela-bait",
          ok=r(fight=fight(["druchii-corsair", "druchii-corsair", "cult-acolyte"], "광산의 드루키", bg="battle-hall",
                           win=r("이겼다. 그러나 카엘라는 자신이 미끼였다는 것을 알아챘다.", xp=50,
                                 bond=bond("kaela", -15, "s4-bait", "나를 미끼로 씀")))))], bg="event-karaz-hall"),
    ev(16, "포로",
       "살아남은 드루키가 피를 흘리며 웃는다. 카엘라가 검을 든다. '이런 자는 살려 둘 가치가 없다.'",
       [c("카엘라의 뜻대로 처단한다", align="C",
          ok=r("검이 내려갔다. 그가 무엇을 알았는지는 이제 알 수 없다.", flag="prisoner-dead",
               bond=bond("kaela", 3, "s4-execute", "내 판단을 존중함"))),
        c("정보가 필요하다고 설명하고 생포한다", align="L", check={"skill": "Leadership", "diff": "average"},
          ok=r("카엘라는 이를 악물었지만 검을 거뒀다. '네 판단을 믿어 보지.'", flag="prisoner-alive",
               bond=bond("kaela", 8, "s4-capture", "이유를 설명하고 합의함")),
          fail=r("카엘라는 불만스러워했지만 결국 포로를 넘겼다.", flag="prisoner-alive",
                 bond=bond("kaela", -3, "s4-capture-forced", "설명 없이 밀어붙임")))], bg="event-karaz-hall"),
    ev(17, "오염 시설",
       "광산 아래 숨겨진 방. 분홍빛 연기 속에서 컬트 신도들이 하급 악마를 불러내고 있다.",
       [c("시설을 파괴한다", align="G",
          ok=r(fight=fight(["daemonette", "cult-acolyte", "cult-acolyte"], "오염 시설", bg="battle-temple", ally="elf",
                           win=r("시설은 무너졌다. 압수품 상자가 남았다.", rep={"elf": 6}, xp=50),
                           lose=r("악마는 사라졌지만 시설은 남았다. 오염이 퍼진다.", doom=5))))], bg="event-karaz-hall"),
    ev(18, "압수품",
       "시설에서 나온 값비싼 물건들이 쌓여 있다. 증거로 남겨야 할 것과 팔면 큰돈이 될 것이 뒤섞여 있다.",
       [c("증거로 온전히 넘긴다", align="L",
          ok=r("이실렌이 목록을 꼼꼼히 적었다. 카엘라는 계약대로 떠날 채비를 한다.", rep={"elf": 4},
               bond=bond("isilen", 5, "s4-evidence", "증거를 온전히 남김"), companion=LEAVE("kaela"))),
        c("일부를 빼돌린다", align="E",
          ok=r("주머니가 무거워졌다. 조사 지원은 줄어들 것이다.", gold=60, rep={"elf": -4}, flag="loot-taken",
               bond=bond("isilen", -8, "s4-loot", "압수품을 빼돌림"), companion=LEAVE("kaela")))]),

    # ------------------------------------------------ 시나리오 5 — 강이 바다에 닿기 전에
    ev(19, "수원 독살 계획",
       "광산에서 건진 기록이 도시 수원 독살 계획을 가리킨다. 귀족들은 가족부터 피신시키고, 경비는 서로 다른 명령을 기다린다.",
       [c("포로의 증언으로 운반책을 추적한다", req="flag:prisoner-alive",
          ok=r("포로가 입을 열었다. 운반책의 배와 시각까지.", xp=30, flag="route-exact")),
        c("버려진 짐과 선원 증언을 뒤진다",
          ok=r("돈과 시간이 들었지만 운반책의 흔적을 찾았다.", gold=-10, xp=20))]),
    ev(20, "운반책",
       "운반책을 붙잡았다. 그는 협박을 받았다고 울먹이지만, 독을 실은 것은 그의 손이다.",
       [c("보호 구금하고 증언을 받는다", align="L", ok=r("그는 모든 것을 털어놓았다.", rep={"elf": 3}, flag="courier-held")),
        c("처형한다", align="C", ok=r("본보기가 되었다. 증언은 사라졌다.", rep={"elf": -2})),
        c("풀어 준다", align="G", ok=r("그는 도망쳤다. 고마워했는지는 모르겠다.", flag="courier-free"))]),
    ev(21, "카엘라와 재회",
       "투입조를 막으려면 전력이 더 필요하다. 카엘라가 다시 나타났다.",
       [c("임무 범위를 다시 합의한다", align="L",
          ok=r("'이번엔 처음부터 같이 정하자.' 카엘라가 말했다.", companion=JOIN("kaela"),
               bond=bond("kaela", 5, "s5-agree", "약속을 다시 정함"))),
        c("공적인 지원 요청으로 부른다",
          ok=r("카엘라는 명령이라면 따르겠다고 했다. 표정은 굳어 있었다.", companion=JOIN("kaela")))]),
    ev(22, "취수장 차단",
       "취수장으로 독을 실은 배가 다가온다. 이실렌은 봉쇄와 현장 투입 사이에서 결정을 내려야 한다.",
       [c("투입조를 막는다", align="G",
          ok=r(fight=fight(["druchii-corsair", "druchii-corsair", "cult-acolyte"], "투입조 차단", bg="battle-coast", ally="elf",
                           win=r("독은 물에 닿지 못했다.", rep={"elf": 6}, fame=1, xp=60, flag="water-saved"),
                           lose=r("독이 수원에 퍼졌다. 도시에 병이 돈다.", doom=8, rep={"elf": -6}))))]),
    ev(23, "추격인가 구조인가",
       "투입조의 지휘자가 작은 배로 달아난다. 취수장에는 다친 인부들과 동료들이 남아 있다.",
       [c("지휘자를 쫓는다",
          ok=r(fight=fight(["druchii-assassin"], "달아나는 지휘자", bg="battle-coast",
                           win=r("지휘자를 쓰러뜨렸다. 돌아오니 인부 몇이 이미 숨을 거뒀다.", gold=30, fame=1,
                                 bond=bond("kaela", -5, "s5-chase", "전과를 좇아 사람을 두고 감"), companion=LEAVE("kaela"))))),
        c("남은 사람들을 구한다", align="G",
          ok=r("지휘자는 놓쳤다. 대신 모두 살아서 돌아왔다. 카엘라가 먼저 칼을 거두고 인부를 업었다.", rep={"elf": 6},
               bond=bond("kaela", 8, "s5-rescue", "함께 살아 돌아옴"), companion=LEAVE("kaela")))]),

    # ------------------------------------------------ 시나리오 6 — 살아남은 자의 몫
    ev(24, "칭송받지 못한 이름",
       "공식 발표는 수비대와 귀족의 신속한 판단을 칭송한다. 모험단의 이름은 빠졌고 보수도 지연된다. 후원자는 장비와 골드, 그리고 침묵을 제안한다.",
       [c("침묵의 대가를 받는다", ok=r("두둑한 보상을 받았다.", gold=80, rep={"elf": -5})),
        c("동료들의 몫까지 요구한다", check={"skill": "Haggle", "diff": "challenging"},
          ok=r("모두의 몫을 받아 냈다.", gold=40, bond=bond("leon", 5, "s6-share", "모두의 몫을 챙김")),
          fail=r("절반만 받았다.", gold=20)),
        c("피해자 배상을 요구한다", align="G", ok=r("피해자들이 치료를 받았다. 사람들이 당신의 이름을 기억한다.", gold=10, rep={"elf": 10}, fame=1))],
       bg="event-ulthuan-court"),
    ev(25, "이실렌의 결정",
       "이실렌이 마지막 보고서를 들고 왔다. 증거가 있으면 책임자가 책임을 지게 할 수 있다. 그는 외부 조사 임무를 요청할지 고민한다.",
       [c("이실렌에게 함께 가자고 한다", req=["recruit:isilen", "flag:evidence-kept"],
          ok=r("'적법한 외부 조사 임무로 하겠다. 그게 내 방식이다.' 이실렌이 웃었다.", rep={"elf": 4},
               companion={"id": "isilen", "do": "accept"})),
        c("그가 현지에 남는 것을 존중한다",
          ok=r("이실렌은 도시를 지키겠다고 했다. 다음에 오면 꼭 찾으라고.", companion=LEAVE("isilen")))],
       bg="event-ulthuan-court"),
    ev(26, "용의 알",
       "후원자가 카엘라에게 용의 알이라며 낡은 상자를 내민다. 약속을 덮으려는 위험한 기념품일지도 모른다.",
       [c("함께 확인해 본다", check={"skill": "Evaluate", "diff": "average"},
          ok=r("가짜였다. 카엘라는 오래 말이 없다가, 당신에게 고맙다고 했다.", bond=bond("kaela", 8, "s6-egg", "속임수를 함께 밝힘")),
          fail=r("진짜인지 알 수 없었다. 카엘라는 상자를 돌려보냈다.")),
        c("카엘라가 알아서 판단하게 둔다", ok=r("카엘라는 상자를 받아 들고 아무 말 없이 돌아섰다."))]),
    ev(27, "출항",
       "부두에 배가 기다린다. 코티크에서 얻은 것과 잃은 것을 셈해 본다. 카엘라가 말고삐를 쥔 채 부두 끝에 서 있다.",
       [c("카엘라에게 함께 떠나자고 한다", req="recruit:kaela",
          ok=r("'안전하진 않겠지. 그래도 정직한 길이다.' 카엘라가 말 위에 올랐다.", fame=1, move="random",
               companion={"id": "kaela", "do": "accept"})),
        c("코티크를 떠난다", ok=r("배가 항구를 벗어났다. 카엘라는 끝까지 부두에 서 있었다.", fame=1, move="random",
                                companion={"id": "kaela", "do": "part"})),
        c("한동안 이 섬에 머문다", ok=r("남아서 다음 일을 기다리기로 했다.", xp=20, companion={"id": "kaela", "do": "part"}))]),
]

# hidden N'Kari (not shown until eligible)
# hidden N'Kari, bound by the Chains of Malerion: how free it is depends on Doom (config.json "nkari")
NK = json.loads((P.parent / "config.json").read_text(encoding="utf-8"))["nkari"]
WON = dict(doom=-20, fame=8, rep={"elf": 15}, flag="done-nkari")
LOST = "그것은 다시 봉인석 아래로 스며들었다. 기반이 남아 있는 한 다시 나타날 것이다."

RETREAT = c("물러선다 — 사슬이 풀린 채로 두고 떠난다", align={"law": 0, "good": -1},
            ok=r("당신은 봉인석에서 등을 돌렸다.", next="major-nkari-massacre"))


def nk(stage, title, text, *choices):
    return {"id": f"major-nkari-{stage}", "kind": "major", "region": "any", "chain": True, "bg": "major-nkari",
            "title": title, "text": T + text, "choices": list(choices)}


hidden = [
    {"id": "major-nkari", "kind": "major", "region": R, "hidden": True, "bg": "major-nkari",
     "req": ["main:ulthuan>=27", "rep:elf>=80", "!flag:done-nkari", "!flag:nkari-gone"], "repeat": 6,   # failed: it comes back 6 turns later
     "title": "공개되지 않은 이름",
     "text": T + "분리 보관된 기록이 당신에게 맡겨졌다. 남은 증인들, 구속 체계의 잔존 기반, 그리고 봉인석 아래의 이름. 말레리온의 사슬이 아직 그것을 붙들고 있다.",
     "choices": [c("엘프 마법사들과 봉인석으로 간다",
                   ok=r("소환 기반을 갈라 냈다. 이제 봉인석 아래의 것과 마주할 차례다.", xp=100,
                        nextBy=[{"req": f"doom<{NK['unrest']}", "id": "major-nkari-bound"},
                                {"req": f"doom<{NK['dark']}", "id": "major-nkari-stir"},
                                {"req": f"doom<{NK['doom']}", "id": "major-nkari-half"},
                                {"req": "doom>=0", "id": "major-nkari-free"}]))]},
    nk("bound", "사슬에 묶인 것",
       "말레리온의 사슬이 그것을 완전히 붙들고 있다. 움직이지도, 말하지도 못한다. 지금이라면 끝낼 수 있다.",
       c("사슬째로 베어 낸다", ok=r("봉인석 아래의 것은 저항조차 하지 못했다. 그 이름은 다시 불리지 않을 것이다.", fate=1, **WON))),
    nk("stir", "속삭이는 사슬",
       "사슬은 버티고 있지만 틈 사이로 달콤한 속삭임이 새어 나온다. 귀를 막아도 들린다.",
       c("속삭임을 버티며 끝낸다", ok=r("속삭임이 잦아들었다. 그것은 끝났다. 누군가의 마음에는 무언가가 남았을지도 모른다.",
                                      fate=1, corruption={"skill": "Cool", "diff": "average"}, **WON))),
    nk("half", "반쯤 풀린 사슬",
       "사슬 몇 줄이 끊어졌다. 반쯤 풀려난 대악마가 봉인석 위로 몸을 일으킨다. 아직 온전한 힘은 아니다.",
       c("맞선다 (룬이나 마법 무기 없이는 승산이 거의 없다)", ok=r(fight=fight(["nkari-bound"], "사슬에 묶인 느카리", bg="battle-temple", ally="elf",
                                   win=r("현현체는 사슬 속으로 끌려 들어가 부서졌다.", **WON),
                                   lose=r("막지 못했다. " + LOST, doom=10)))), RETREAT),
    nk("free", "풀려난 이름",
       "세상이 너무 어두워졌다. 사슬은 끊어졌고, 쾌락의 대악마가 온전한 모습으로 봉인석 위에 섰다.",
       c("맞선다 (룬이나 마법 무기 없이는 승산이 거의 없다)", ok=r(fight=fight(["nkari", "daemonette-swarm"], "느카리", bg="battle-temple", ally="elf",
                                   win=r("믿을 수 없는 일이 일어났다. 현현체는 쫓겨났다.", **WON),
                                   lose=r("막지 못했다. " + LOST, doom=10)))), RETREAT),
    nk("massacre", "코티크의 피",
       "사슬을 끊고 나온 그것은 곧장 코티크로 향했다. 아에나리온의 피를 이은 가문들이 하룻밤 사이에 사라졌다. 저택마다 웃음소리가 들렸다고 한다. 그리고 그것은 바다 너머로 떠났다. 울쑤안은 그날 밤을 잊지 않을 것이다.",
       c("…", ok=r("느카리는 울쑤안을 떠났다. 어디로 갔는지는 아무도 모른다.", doom=25, rep={"elf": -20}, flag="nkari-gone"))),
]

data = json.loads(P.read_text(encoding="utf-8"))
drop = {e["id"] for e in data["events"] if e["id"].startswith("ul-main-") or e["id"].startswith("ul-")} | {"major-cult", "major-nkari", "major-nkari-2"} | {e["id"] for e in data["events"] if e["id"].startswith("major-nkari-")}
data["events"] = events + hidden + [e for e in data["events"] if e["id"] not in drop]
P.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(events), "ulthuan main events,", len(hidden), "hidden")
