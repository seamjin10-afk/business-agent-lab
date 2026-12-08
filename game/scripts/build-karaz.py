"""Builds the Karaz Ankor main story (GPT doc KARAZ_SCENARIO_01: 6 scenarios / 24 steps) and the
Eight Peaks major quest (3 steps) into game/src/campaign/data/events.json, replacing ep-01..03 and the
older major-ep samples. Companions: Dorin (engineer), Garm (Troll Slayer) — data/companions.json.

All text is a draft marked [초안] for the user to rewrite. Run: python3 scripts/build-karaz.py
Alignment tags are not in the source doc; selfish choices (gold for dwarf reputation) are tagged E and
their conscientious counterparts G so companion trust and the 3x3 alignment still react.
"""
import json
from pathlib import Path

P = Path(__file__).resolve().parents[1] / "src/campaign/data/events.json"
T = "[초안] "
R = "karaz"
SCEN = [(1, "k1", "event-karaz-gate"), (5, "k2", "event-karaz-hall"), (9, "k3", "event-karaz-gate"),
        (13, "k4", "event-karaz-hall"), (17, "k5", "event-karaz-gate"), (21, "k6", "event-karaz-hall")]


def ev(order, title, text, choices, **kw):
    _, scen, bg = [x for x in SCEN if order >= x[0]][-1]
    return {"id": f"kz-{order:02d}", "kind": "main", "region": R, "order": order, "bg": bg, "scenario": scen,
            "title": title, "text": T + text, "choices": choices, **kw}


def c(label, ok=None, fail=None, **kw):
    out = {"label": label, **kw}
    if ok is not None: out["ok"] = ok
    if fail is not None: out["fail"] = fail
    return out


def r(text="", **fx):
    return {"text": T + text if text else "", "fx": fx}


def fight(enemies, label, win=None, lose=None, bg="battle-hall", ally="dwarf"):
    f = {"enemies": enemies, "label": label, "background": bg, "ally": ally}
    if win: f["win"] = win
    if lose: f["lose"] = lose
    return f


def bond(id_, n, key, why):
    return {"id": id_, "n": n, "key": key, "why": why}


def co(who, do):
    return {"id": who, "do": do}


CHK = lambda skill, diff: {"skill": skill, "diff": diff}

events = [
    # ------------------------------------------------ 시나리오 1 — 닫힌 관문의 품삯 (1~4)
    ev(1, "닫힌 관문",
       "산길의 드워프 관문이 화물 도착 직전에 닫힌다. 수비대는 수송품 부족을 이유로 검문하지만, 길에서 만난 운반꾼들은 이미 통행료를 냈다고 항의한다. 모험단도 정산과 통과를 위해 사라진 수송대를 확인해야 한다.",
       [c("수레 흔적과 통행 기록을 대조한다", check=CHK("Perception", "average"),
          ok=r("같은 수레가 두 번 기록된 것을 찾았다.", xp=20, flag="kz-ledger-copy"),
          fail=r("장부는 열람하지 못했지만 운반꾼에게 실종 위치를 들었다.", flag="kz-caravan-witness")),
        c("거친 짐꾼 일을 도우며 운반꾼의 이야기를 듣는다",
          ok=r("등짐을 나르는 동안 운반꾼들이 사라진 수송대 이야기를 털어놓았다.", xp=20, flag="kz-caravan-witness"))]),
    ev(2, "부러진 제동장치",
       "기술자 도린은 사라진 수송대의 제동장치를 직접 검사하러 나왔다. 그의 수리 결함이라는 소문 때문에 정식 지원도 받지 못하고 있다. 모험단과 목적이 일치한 그는 이번 회수 작업에 한해서 동행하겠다고 한다.",
       [c("도린에게 현장을 함께 확인하고 책임도 증거로 가리자고 제안한다", align="L",
          ok=r("도린이 짧게 고개를 끄덕였다. '증거라면 받아들이지.'", xp=20, flag="kz-dorin-fair-hearing",
               companion=co("dorin", "join"), bond=bond("dorin", 8, "kz02-hearing", "증거로 가리자고 함"))),
        c("그의 설명을 기록하되 현장 판단은 모험단이 맡는다",
          ok=r("도린은 불만스러운 얼굴로 공구 가방을 멨다.", xp=20, flag="kz-dorin-met", companion=co("dorin", "join")))]),
    ev(3, "길 아래의 신음",
       "넘어진 수레 아래에서 운반꾼의 목소리가 들린다. 고블린들이 짐을 뜯고 있어 화물부터 회수하면 생존자를 놓칠 수 있다. 도린은 제동장치가 부서진 방향이 단순한 고장과 다르다고 말한다.",
       [c("고블린을 몰아내고 운반꾼부터 빼낸다", align="G",
          ok=r(fight=fight(["goblin", "goblin", "goblin-swarm"], "수레를 점거한 고블린",
                           win=r("생존자와 수레를 확보했다.", xp=30, rep={"dwarf": 3}, flag="kz-porters-saved"),
                           lose=r("도린의 견인 줄로 모험단은 물러났다. 다른 수색조가 일부 생존자를 회수했다.", flag="kz-caravan-scattered")))),
        c("흩어진 귀중품을 먼저 챙기고 구조는 뒤따르는 수색조에 맡긴다", align="E",
          ok=r("주머니는 무거워졌다. 도린은 말없이 수레 아래를 들여다보았다.", gold=35, rep={"dwarf": -5}, flag="kz-cargo-first",
               bond=bond("dorin", -10, "kz03-cargo-first", "사람보다 화물을 먼저 챙김")))]),
    ev(4, "주인 있는 철",
       "회수품에서 가문 표식이 찍힌 갑옷 조각과 공구가 나온다. 도린은 그것을 팔면 고인과 생존자의 몫을 함께 파는 셈이라고 지적한다. 관문에서는 회수품을 기다리는 가족들과 수비대가 서로 다른 주장을 한다.",
       [c("소유 표식과 장부를 함께 넘겨 정당한 주인을 찾게 한다", align="LG",
          ok=r("가족들이 표식을 알아보았다. 도린은 장치 파손 원인을 다시 조사하겠다며 남았다.", xp=30, rep={"dwarf": 5},
               flag=["kz-heirloom-returned", "kz-gate-work-finished"],
               bond=bond("dorin", 5, "kz04-return", "가문의 물건을 돌려줌"), companion=co("dorin", "leave"))),
        c("회수 대금으로 처리하고 개인 보수를 크게 받는다", align="E",
          ok=r("보수는 두둑했다. 도린은 장치 조사를 핑계로 일찍 자리를 떴다.", gold=40, rep={"dwarf": -5},
               flag=["kz-heirloom-sold", "kz-gate-work-finished"],
               bond=bond("dorin", -8, "kz04-sale", "고인의 몫을 팜"), companion=co("dorin", "leave")))]),

    # ------------------------------------------------ 시나리오 2 — 도장 아래의 거짓말 (5~8)
    ev(5, "두 번 지급된 임금",
       "관문 안에서 이전 수송대의 생존자와 재회한다. 배상금이 이미 지급됐다는 문서가 있지만 가족들은 받은 돈이 없다고 한다. 장부를 본 관리가 누군가 기록을 고쳐 쓰고 있다고 도움을 청한다.",
       [c("실제 지급자와 수령인의 서명을 비교한다", check=CHK("Evaluate", "average"),
          ok=r("돈을 빼돌린 중간 운송업자를 찾았다.", xp=25, flag="kz-payroll-proof"),
          fail=r("원본은 빼앗겼지만 송금 행선지를 들었다.", flag="kz-payroll-lead")),
        c("가족들의 증언을 모아 공식 조사를 요청한다", align="L",
          ok=r("관리가 조사를 약속했다.", xp=20, rep={"dwarf": 2}, flag="kz-payroll-lead"))]),
    ev(6, "누구의 잘못인가",
       "도린이 추가 조사를 위해 다시 불려온다. 운송업자는 기술자의 결함이라고 서명해 주면 모험단에게 큰 합의금을 주겠다고 한다. 도린은 자기 체면보다 사고 원인을 먼저 확인해 달라고 부탁한다.",
       [c("합의금을 거절하고 장치와 장부를 함께 조사한다", align="LG",
          ok=r("도린이 다시 공구 가방을 멨다. '이번엔 끝까지 보자.'", xp=25, rep={"dwarf": 5}, flag="kz-sabotage-investigated",
               companion=co("dorin", "join"), bond=bond("dorin", 8, "kz06-investigate", "체면보다 원인을 함께 확인함"))),
        c("도린의 과실이라는 문서에 서명하고 합의금을 받는다", align="E",
          ok=r("돈은 받았다. 도린은 서명을 한참 바라보다 아무 말 없이 떠났다.", gold=45, rep={"dwarf": -8}, flag="kz-dorin-scapegoated",
               bond=bond("dorin", -15, "kz06-scapegoat", "누명을 씌움")))]),
    ev(7, "화물의 마지막 주소",
       "운송업자의 마지막 창고로 향하자 문지기들이 출입을 막는다. 사건은 누군가 짐을 빼돌리고 기술자의 잘못으로 덮으려 했다는 방향으로 좁혀진다. 모험단이 이전에 합의했더라도 문지기는 남은 증거를 없애려 한다.",
       [c("창고 안의 장부와 갇힌 증인을 확보한다",
          ok=r(fight=fight(["thug", "thug", "bandit"], "창고의 입막음꾼",
                           win=r("원본과 증인을 확보했다.", xp=35, flag="kz-warehouse-proof"),
                           lose=r("증인은 다른 출구로 빠져나갔지만 장부는 불탔다.", flag="kz-warehouse-witness")))),
        c("포위하지 않겠다고 약속하고 증인을 밖으로 불러낸다", check=CHK("Charm", "challenging"),
          ok=r("증언과 장부 사본을 받았다.", xp=30, flag="kz-warehouse-proof"),
          fail=r("사본은 불탔지만 빠져나온 증인이 배달 경로를 말했다.", flag="kz-warehouse-witness"))]),
    ev(8, "모두 끝났다는 보고",
       "운송업자의 범행이 밝혀지면서 관문은 다시 열린다. 관리들은 사건을 개인 횡령으로 종결하고 싶어 한다. 그러나 사라진 공구의 용도와 수송로 아래의 긁힌 흔적은 설명되지 않는다.",
       [c("사건을 정산하되 미해결 흔적을 공식 기록에 남긴다", align="L",
          ok=r("기록관이 마지막 줄에 '미해결'이라고 적었다. 도린은 작업장으로 돌아갔다.", xp=30, gold=15, rep={"dwarf": 5},
               flag=["kz-underway-lead", "kz-payroll-finished"], companion=co("dorin", "leave"))),
        c("추가 조사 요청을 접고 빠른 종결 보수를 받는다", align="E",
          ok=r("관리들은 반가워했다. 도린은 작업장으로 돌아갔다.", xp=20, gold=35, rep={"dwarf": -3},
               flag=["kz-fast-settlement", "kz-payroll-finished"], companion=co("dorin", "leave")))]),

    # ------------------------------------------------ 시나리오 3 — 돌 아래에서 들리는 소리 (9~12)
    ev(9, "무너진 길의 지도",
       "새로운 갱도 붕괴로 관문 아래에 오래된 길이 드러난다. 도린은 사고 때 도난당한 공구가 지하에서 발견됐다는 소식을 들고 찾아온다. 다른 채굴조의 보고로도 접근할 수 있어 이전 관계가 나빠도 조사는 시작된다.",
       [c("도린에게 공적을 약속하고 안전한 조사 계획을 함께 세운다",
          ok=r("도린이 지도 위에 분필로 길을 그었다.", xp=25, flag="kz-tunnel-plan",
               companion=co("dorin", "join"), bond=bond("dorin", 8, "kz09-plan", "함께 계획을 세움"))),
        c("도린의 자료를 받아 다른 채굴조와 직접 진입한다",
          ok=r("도린은 자료만 건네고 작업장에 남았다.", xp=20, flag="kz-tunnel-plan"))]),
    ev(10, "사람 크기의 이빨 자국",
       "지하 벽에는 고블린과 다른 흔적이 남아 있다. 버려진 장비 사이에서 쥐 인간의 무기가 발견되고 움직이는 그림자들이 퇴로를 막는다. 수색조는 소문으로만 취급하던 적을 실제로 마주한다.",
       [c("퇴로를 지키며 습격자와 무기를 확보한다",
          ok=r(fight=fight(["clanrat", "clanrat", "skaven-warrior"], "돌 틈의 쥐 인간",
                           win=r("실물 증거와 길을 확보했다.", xp=35, flag="kz-skaven-proof"),
                           lose=r("퇴각하며 부서진 무기만 건졌다.", flag="kz-skaven-trace")))),
        c("낮은 통로를 우회해 흔적을 베끼고 돌아간다", check=CHK("Track", "challenging"),
          ok=r("소굴과 지상 운송로의 연결을 찾았다.", xp=30, flag="kz-skaven-proof"),
          fail=r("추격당했지만 출구에서 다른 수색조와 합류했다.", flag="kz-skaven-trace"))]),
    ev(11, "홀로 남은 슬레이어",
       "지하에서 귀환하지 않은 탐사대의 표식을 찾는다. 슬레이어 가름은 그들의 마지막 위치를 알고 있지만 자신은 더 깊이 가겠다고 한다. 그는 모험단과 함께 귀환할 이유가 아니라 쓰러진 이들의 행방을 확인할 이유를 원한다.",
       [c("전사자의 표식과 행방을 확인할 때까지 함께하자고 제안한다", align="G",
          ok=r("가름이 도끼를 어깨에 걸쳤다. '행방을 확인할 때까지다.'", xp=20, flag="kz-garm-oath",
               companion=co("garm", "join"), bond=bond("garm", 8, "kz11-oath", "쓰러진 이들의 행방을 함께 찾기로 함"))),
        c("전진 목적을 합의하고 위험한 통로에서만 협력한다",
          ok=r("가름은 짧게 고개를 끄덕였다.", xp=20, flag="kz-garm-limited", companion=co("garm", "join")))]),
    ev(12, "돌아온 증거",
       "정찰을 마친 모험단은 쥐 인간의 무기와 탐사대의 흔적을 관문에 가져온다. 일부 관리들은 주민 혼란을 우려해 내용을 축소하려 한다. 충분한 실물이 없어도 여러 수색조의 증언을 대조하면 다음 조사로 이어진다.",
       [c("공식 수비 책임자에게 증언과 흔적을 모두 제출한다", align="LG",
          ok=r("수비 책임자가 경계를 두 배로 늘렸다. 도린은 장치 분석, 가름은 표식 확인을 위해 각자 떠났다.", xp=35, rep={"dwarf": 5},
               flag=["kz-skaven-reported", "kz-underway-finished"], companion=[co("dorin", "leave"), co("garm", "leave")])),
        c("증거를 운송업자에게 먼저 팔고 제한된 경고만 남긴다", align="E",
          ok=r("돈은 받았다. 경고문은 짧았다. 도린과 가름은 각자 떠났다.", gold=40, rep={"dwarf": -5},
               flag=["kz-evidence-traded", "kz-underway-finished"], companion=[co("dorin", "leave"), co("garm", "leave")]))]),

    # ------------------------------------------------ 시나리오 4 — 이름을 돌려주는 길 (13~16)
    ev(13, "막힌 배수로",
       "지하의 스케이븐은 배수로와 통풍로를 끊어 수비대를 몰아내려 한다. 도린은 정비팀과 함께 복귀하지만 무리한 즉시 가동은 사람을 다치게 할 수 있다고 경고한다. 모험단은 직접 우회로를 열거나 장치를 안전하게 복구해야 한다.",
       [c("도린의 경고대로 차례를 지켜 배수 장치를 복구한다", check={"stat": "Dex", "diff": "challenging"},
          ok=r("작업자를 다치게 하지 않고 우회 통로를 열었다.", xp=35, rep={"dwarf": 5}, flag="kz-drain-secured",
               companion=co("dorin", "join"), bond=bond("dorin", 8, "kz13-safety", "안전 절차를 지킴")),
          fail=r("일부 장비를 잃었지만 작업자들은 철수했다.", flag="kz-drain-detour", companion=co("dorin", "join"))),
        c("정비팀을 빼고 막힌 옆 통로를 직접 돌파한다",
          ok=r(fight=fight(["clanrat-swarm", "stormvermin"], "배수로 수비대",
                           win=r("안전한 대체 통로를 확보했다.", xp=35, flag="kz-drain-detour"),
                           lose=r("수색조를 보전하고 지상 보급로로 돌아갔다.", flag="kz-drain-delayed"))))]),
    ev(14, "이름을 돌려주는 일",
       "안쪽 통로에서 사라진 탐사대의 유품을 찾는다. 가름은 이들과 함께 돌아오겠다는 약속을 지키지 못했다며 다시 찾아온다. 귀중한 무기와 이름표를 모두 운반하려면 즉시 추격할 기회를 포기해야 한다.",
       [c("전사자의 이름표와 유품을 함께 운반한다", align="G",
          ok=r("가름은 이름표를 하나하나 소리 내어 읽었다.", xp=30, rep={"dwarf": 4}, flag="kz-fallen-names",
               companion=co("garm", "join"), bond=bond("garm", 8, "kz14-names", "전사자의 이름을 돌려줌"))),
        c("무기만 회수해 팔고 이름표 회수는 후속 수색조에 맡긴다", align="E",
          ok=r("무기는 좋은 값에 팔렸다. 가름은 이름표가 남은 자리를 오래 바라보았다.", gold=40, rep={"dwarf": -5}, flag="kz-fallen-looted",
               companion=co("garm", "join"), bond=bond("garm", -10, "kz14-salvage", "이름보다 무기를 챙김")))]),
    ev(15, "전초의 쥐 깃발",
       "지하 전초는 정예 스케이븐이 지키고 있다. 전초를 빼앗으면 수비대가 길을 유지할 수 있지만 강한 적을 좁은 길에서 상대해야 한다. 전초 정면을 피하고 신호 장치를 무력화해도 적은 후퇴한다.",
       [c("정예병을 밀어내고 수비대를 들여보낸다",
          ok=r(fight=fight(["stormvermin", "stormvermin", "clanrat-swarm"], "지하 전초 탈환",
                           win=r("전초를 되찾았다.", xp=45, rep={"dwarf": 4}, flag="kz-outpost-secured"),
                           lose=r("주력은 보전했지만 스케이븐이 물러나며 시설을 파괴했다.", flag="kz-outpost-ruined")))),
        c("경보선과 신호 장치를 끊고 수비대의 진입을 돕는다", check=CHK("Stealth (Urban)", "difficult"),
          ok=r("적이 퇴로를 지키려 물러났다.", xp=40, rep={"dwarf": 4}, flag="kz-outpost-secured"),
          fail=r("들켰지만 우회 수비대가 퇴로를 확보했다. 전초는 파괴되었다.", flag="kz-outpost-ruined"))]),
    ev(16, "승전보에 없는 이름",
       "되찾았거나 잔해만 남은 전초에서 정산이 시작된다. 수비대는 다음 길을 준비하지만 가름은 전사자들의 기록부터 남기려 한다. 일부 상인은 지하 물건을 몰래 넘기면 큰돈을 주겠다고 제안한다.",
       [c("확인된 이름과 전황을 사실대로 보고하고 전사자의 몫을 남긴다", align="LG",
          ok=r("기록관이 이름을 새겼다. 도린과 가름은 각자의 일로 돌아갔다.", xp=35, rep={"dwarf": 5},
               flag=["kz-honest-report", "kz-outpost-finished"],
               bond=bond("garm", 8, "kz16-report", "전사자의 몫을 남김"), companion=[co("dorin", "leave"), co("garm", "leave")])),
        c("회수품 일부를 숨겨 상인에게 넘긴다", align="E",
          ok=r("상인은 값을 후하게 쳤다. 도린과 가름은 각자의 일로 돌아갔다.", gold=45, rep={"dwarf": -5},
               flag=["kz-outpost-theft", "kz-outpost-finished"],
               bond=bond("garm", -10, "kz16-theft", "전사자의 몫을 빼돌림"), companion=[co("dorin", "leave"), co("garm", "leave")]))]),

    # ------------------------------------------------ 시나리오 5 — 두 적 사이의 관문 (17~20)
    ev(17, "다른 적의 진군",
       "지하 전초를 위협하던 스케이븐 일부가 갑자기 길을 비운다. 앞쪽에서는 오크들이 돌아온 갱도를 차지하려 움직이고 있다. 도린은 적들이 서로 적대해도 드워프의 길이 저절로 안전해지지는 않는다고 경고한다.",
       [c("도린과 경비의 경고를 듣고 피난 통로부터 확인한다",
          ok=r("피난 통로 두 곳을 확보했다.", xp=30, flag="kz-refuge-route",
               companion=co("dorin", "join"), bond=bond("dorin", 5, "kz17-listen", "경고를 들음"))),
        c("수비대에게 경계를 맡기고 적의 충돌 지점을 정찰한다",
          ok=r("두 적이 부딪치는 교차로를 지도에 표시했다.", xp=30, flag="kz-enemy-clash-map", companion=co("dorin", "join")))]),
    ev(18, "양쪽에서 오는 함성",
       "스케이븐과 그린스킨이 교차로를 두고 싸우는 사이 고립된 수비조가 구조 신호를 보낸다. 적이 서로 소모하도록 기다릴 수도 있지만 수비조의 시간도 줄어든다. 전투의 목적은 적을 모두 죽이는 것이 아니라 사람과 퇴로를 되찾는 것이다.",
       [c("교차로를 열어 고립된 수비조를 구한다", align="G",
          ok=r(fight=fight(["orc", "clanrat-swarm"], "두 적 사이의 구조",
                           win=r("수비조를 귀환시켰다.", xp=45, rep={"dwarf": 4}, flag="kz-garrison-saved"),
                           lose=r("퇴로만 확보했다. 일부 병력은 다른 출구로 빠졌다.", flag="kz-garrison-scattered")))),
        c("수비조에 철수를 알리고 버려진 화물을 회수한다", align="E",
          ok=r("화물은 값이 나갔다. 수비조는 스스로 길을 찾아야 했다.", gold=45, rep={"dwarf": -5}, flag="kz-garrison-cargo"))]),
    ev(19, "원한의 가격",
       "가름이 구조조의 행방을 확인하러 다시 온다. 원한을 증명하는 표식과 전투 기록을 넘기면 상인이 수고를 덜어 주겠다며 돈을 제시한다. 확인된 원한을 거래하는 일과 유품의 소유권을 돌려주는 일은 다르다.",
       [c("기록을 가족과 담당 기록관에게 직접 전달한다", align="LG",
          ok=r("기록관이 원한서에 정식으로 올렸다.", xp=30, rep={"dwarf": 5}, flag="kz-grudge-authenticated",
               companion=co("garm", "join"), bond=bond("garm", 8, "kz19-honor", "원한을 정식으로 올림"))),
        c("기록과 유품의 우선 매입권을 상인에게 판다", align="E",
          ok=r("상인은 만족했다. 가름의 눈빛이 차가워졌다.", gold=40, rep={"dwarf": -5}, flag="kz-grudge-sold",
               companion=co("garm", "join"), bond=bond("garm", -12, "kz19-sale", "원한을 팔아넘김")))]),
    ev(20, "남을 사람의 선택",
       "다음 수비 임무를 앞두고 도린의 기술 책임이 다시 심사된다. 그는 사고 기록을 바로잡거나 독립 조사 허가를 받아야 장기 여행에 나설 수 있다. 모험단을 신뢰하더라도 직무를 버리고 도주하고 싶지는 않다고 말한다.",
       [c("조사 결과를 제출하고 도린에게 함께 가자고 한다", req="recruit:dorin",
          ok=r("기록이 바로잡혔다. 도린이 공구 가방을 고쳐 멨다. '이번엔 내 발로 가는 거다.'", xp=30,
               flag="kz-dorin-duty-settled", companion=co("dorin", "accept"))),
        c("확인된 조사 결과를 제출하고 도린의 뜻을 묻는다",
          ok=r("기록은 바로잡혔다. 도린은 아직 관문에 남아야 할 일이 있다고 했다.", xp=30,
               flag="kz-dorin-duty-settled", companion=co("dorin", "part"))),
        c("도린이 현지 기술자로 남도록 정산하고 다음에 협력하기로 한다",
          ok=r("도린은 관문의 기술자로 남았다. 필요하면 부르라고 했다.", xp=30,
               flag="kz-dorin-local-ally", companion=co("dorin", "part")))]),

    # ------------------------------------------------ 시나리오 6 — 돌아갈 이름 (21~24)
    ev(21, "바깥문의 버팀목",
       "오크의 공격 방향이 드러나고 관문의 오래된 받침이 한계를 보인다. 도린 또는 정비팀은 한쪽 길을 포기하면 나머지를 지킬 수 있다고 말한다. 피난이 끝나기 전에 문을 닫으면 시간을 벌지만 뒤에 남은 사람들을 버리게 된다.",
       [c("피난이 끝날 때까지 받침을 유지하며 교대한다", align="G", check=CHK("Leadership", "difficult"),
          ok=r("피난과 폐쇄를 모두 마쳤다.", xp=45, rep={"dwarf": 5}, flag="kz-gate-evacuated",
               bond=bond("dorin", 8, "kz21-hold", "끝까지 받침을 지킴")),
          fail=r("장비를 버리고 늦게 빠져나왔지만 사람들은 별도 길로 귀환했다.", flag="kz-gate-damaged")),
        c("모험단의 장비를 회수한 뒤 문을 일찍 닫는다", align="E",
          ok=r("문이 닫혔다. 문 너머에서 두드리는 소리가 오래 들렸다.", gold=40, rep={"dwarf": -8}, flag="kz-gate-abandoned",
               bond=bond("dorin", -12, "kz21-close-early", "사람을 두고 문을 닫음")))]),
    ev(22, "문 앞의 검은 갑옷",
       "후퇴하던 오크 중 정예 블랙오크가 수비대의 문을 노린다. 가름은 강적과 싸우고 싶지만 전투가 무너진 틈으로 적을 들여보내서는 안 된다. 그에게 원하는 결투를 주는 것과 전투 목적을 함께 지키는 것이 반드시 같지는 않다.",
       [c("가름과 방어선을 합의하고 블랙오크를 막는다",
          ok=r(fight=fight(["black-orc", "orc-swarm"], "관문의 검은 갑옷",
                           win=r("관문을 지키며 적을 밀어냈다.", xp=50, rep={"dwarf": 5}, flag="kz-gate-held",
                                 bond=bond("garm", 8, "kz22-line", "방어선을 함께 지킴")),
                           lose=r("안쪽 문까지 후퇴해 돌파를 막았다. 외곽은 잃었다.", flag="kz-gate-inner-line")))),
        c("적을 빈 통로로 유인하고 보조문을 닫는다", check=CHK("Leadership", "difficult"),
          ok=r("무리의 선두를 갈라 방어에 성공했다.", xp=45, rep={"dwarf": 4}, flag="kz-gate-held"),
          fail=r("보조문은 부서졌지만 수비대가 안쪽 선을 지켰다.", flag="kz-gate-inner-line"))]),
    ev(23, "팔봉산에서 온 사절",
       "벨레가르 왕의 사절이 지금까지의 지하 전황과 회수 지도를 확인한다. 그는 팔봉산의 전황이 여전히 스케이븐과 그린스킨 양쪽에 얽혀 있다고 설명한다. 당장 왕국을 되찾자는 제안이 아니라 외곽 길과 정찰 자료를 정산하는 공식 면담이다.",
       [c("회수 기록과 물품을 정식으로 제출한다", align="L",
          ok=r("사절이 이름을 장부에 적었다.", xp=35, gold=15, rep={"dwarf": 5}, flag="kz-belegar-report")),
        c("지도 사본을 넘기고 회수품의 개인 보수를 크게 요구한다", align="E",
          ok=r("사절은 값을 치렀다. 표정은 굳어 있었다.", xp=25, gold=40, rep={"dwarf": -3}, flag="kz-belegar-paid-report"))]),
    ev(24, "다음 맹세",
       "외곽 관문의 위기는 끝나고 각자가 다음 길을 정한다. 가름은 죽기 위해 동료를 버리는 맹세를 한 것은 아니라고 말하며 자신의 다음 전투를 고민한다. 모험단은 현지와의 계약을 마치거나 더 큰 원정에 협력할 신뢰를 쌓을 수 있다.",
       [c("가름에게 함께 싸우되 각자의 맹세를 존중하자고 제안한다", req="recruit:garm",
          ok=r("가름이 도끼를 내려놓고 손을 내밀었다. '네 맹세도 내 맹세도 지킨다.'", xp=40, flag="kz-main-complete",
               companion=co("garm", "accept"))),
        c("이번 일의 보수를 정산하고 각자의 길을 인정한다",
          ok=r("가름은 고개를 끄덕이고 더 깊은 길로 내려갔다.", xp=40, gold=15, flag="kz-main-complete",
               companion=[co("garm", "part"), co("dorin", "leave")]))]),
]

# ------------------------------------------------ 대형 퀘스트 — 팔봉산에 돌아오는 깃발 (3단계)
# id stays major-ep so the journal, map and endings (flag done-ep) keep working.
WIN_NEXT = [{"req": "flag:kz-eight-peaks-skaven-cleared", "id": "major-ep-3"},
            {"req": "flag:kz-eight-peaks-prepared", "id": "major-ep-2e"},
            {"req": "doom>=0", "id": "major-ep-2"}]
REGROUP = dict(flag="kz-eight-peaks-regroup")


def skaven_step(id_, diff):
    win = r("퀵은 남은 병력을 이끌고 더 깊이 물러났다. 지하 길이 열렸다.", xp=100,
            flag="kz-eight-peaks-skaven-cleared", next="major-ep-3")
    lose = r("왕의 후위가 돌파조의 철수를 도왔다. 재정비가 필요하다.", **REGROUP)
    return {"id": id_, "kind": "major", "region": "any", "chain": True, "bg": "major-eight-peaks",
            "title": "팔봉산 탈환 · 머리 사냥꾼의 길",
            "text": T + "지하 우회로를 확보하는 동안 퀵 헤드테이커의 정예대가 돌파조를 가로막는다. 원정대는 뒤를 막고 모험단은 지휘부를 밀어내야 한다. 후퇴 명령을 내리면 확보한 입구로 돌아갈 수 있다.",
            "choices": [
                c("함정 흔적을 확인하고 퀵의 정예대와 싸운다", check=CHK("Perception", diff),
                  ok=r("위험한 우회조를 차단했다.", fight=fight(["queek", "stormvermin"], "머리 사냥꾼의 길", win=win, lose=lose)),
                  fail=r("우회조가 합류했다!", fight=fight(["queek", "stormvermin", "clanrat-swarm"], "함정 속의 머리 사냥꾼", win=win, lose=lose))),
                c("확보한 입구까지만 유지하고 원정군과 함께 철수한다", ok=r("원정군은 입구를 지키며 물러났다.", **REGROUP))]}


majors = [
    {"id": "major-ep", "kind": "major", "region": R, "bg": "major-eight-peaks", "repeat": 2,
     "req": ["main:karaz>=24", "rep:dwarf>=60", "!flag:done-ep"],
     "title": "대형 퀘스트 · 팔봉산에 돌아오는 깃발",
     "text": T + "왕의 사절이 수복 작전의 핵심 지도를 펼친다. 스케이븐의 지하 우회로를 확보하지 못하면 오크를 밀어내도 뒤를 공격당한다. 모험단은 원정대 전체가 맡은 여러 길 중 한 돌파로를 담당한다.",
     "choices": [
         c("왕의 원정대와 합류해 지하 돌파를 맡는다",
           ok=r("원정대의 깃발 아래 이름을 올렸다.", flag=["kz-eight-peaks-started", "kz-eight-peaks-ready"], nextBy=WIN_NEXT)),
         c("정비비를 보태고 출전에 필요한 통로 자료를 최종 확인한다", req="gold>=30",
           ok=r("함정이 표시된 통로 지도를 받았다.", gold=-30,
                flag=["kz-eight-peaks-started", "kz-eight-peaks-ready", "kz-eight-peaks-prepared"], nextBy=WIN_NEXT)),
         c("이번 원정에는 참여하지 않고 준비를 더 하겠다고 답한다",
           ok=r("사절은 다음 소집 때 다시 찾겠다고 했다."))]},
    skaven_step("major-ep-2", "average"),
    skaven_step("major-ep-2e", "easy"),
    {"id": "major-ep-3", "kind": "major", "region": "any", "chain": True, "bg": "major-eight-peaks",
     "title": "팔봉산 탈환 · 돌아오는 깃발",
     "text": T + "스케이븐의 측면 공격을 차단한 원정대가 지상 성채와 주요 통로를 동시에 압박한다. 스카스닉과 고블라는 가장 좁은 지휘 거점에서 버티며 병력을 재집결시키려 한다. 모험단이 이 거점을 무너뜨리면 벨레가르의 병력이 홀과 성문을 확보할 수 있다.",
     "choices": [
         c("지휘 거점으로 돌입해 스카스닉과 고블라를 격퇴한다",
           ok=r(fight=fight(["skarsnik", "black-orc", "goblin-swarm"], "팔봉산의 마지막 지휘 거점",
                            win=r("적 지휘부가 무너지고 벨레가르의 군대가 성채와 연결 통로를 점유했다. 팔봉산에 깃발이 돌아왔다.",
                                  xp=200, gold=40, rep={"dwarf": 15}, doom=-20, fame=8,
                                  flag=["kz-eight-peaks-won", "done-ep"], unflag="kz-eight-peaks-regroup"),
                            lose=r("모험단은 철수하고 원정대는 확보한 지하 입구와 후방 수비선을 지킨다.", **REGROUP)))),
         c("대공세를 중지하고 확보한 지하 길에서 원정대를 재정비한다", ok=r("원정대는 지하 길에 진을 쳤다.", **REGROUP))]},
]

data = json.loads(P.read_text(encoding="utf-8"))
drop = {"ep-01", "ep-02", "ep-03"} | {e["id"] for e in data["events"] if e["id"].startswith("kz-") or e["id"].startswith("major-ep")}
data["events"] = [e for e in data["events"] if e["id"] not in drop] + events + majors
P.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

reg = P.parent / "regions.json"
rd = json.loads(reg.read_text(encoding="utf-8"))
rd["regions"]["karaz"]["scenarios"] = [{"id": i, "name": n} for i, n in [
    ("k1", "닫힌 관문의 품삯"), ("k2", "도장 아래의 거짓말"), ("k3", "돌 아래에서 들리는 소리"),
    ("k4", "이름을 돌려주는 길"), ("k5", "두 적 사이의 관문"), ("k6", "돌아갈 이름")]]
reg.write_text(json.dumps(rd, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(events), "karaz main events,", len(majors), "major")
