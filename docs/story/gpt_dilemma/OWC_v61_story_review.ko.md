# Old World Company v61 스토리 수정 요청서

검토 기준은 전달된 33cea74 자료의 events.json 267건과 engine.ts의 진행 로직이다. 아래 문안은 팬 게임용 각색이다. 실제 화면과 전투 밸런스는 실행 검증 대상이다.

## 제국 — 아이를 팔고도 법관의 경고를 인용하는 경로

e11에서 전투 승리는 e-reya-safe, 패배는 e11-setback, 몸값 거래는 e-11-taken을 남긴다. e12 본문은 구출과 미구출 양쪽을 한꺼번에 설명한다. e12에서 아이의 상태를 숨기면 e-palace-warning을 얻지 않는데 e13의 ‘에를리히의 경고를 근거로’ 선택지는 조건이 없다. e13의 사건 자체는 모든 경로에 열어 두자.

| 적용 위치 | 교체할 문장 또는 조건 |
|---|---|
| e11 전투 승리 | 레야가 에를리히의 소매를 잡았다. 법관은 아이를 등 뒤에 세우고서야 문밖의 경비를 불렀다. |
| e11 전투 패배 | 뒷문이 닫혔다. 계단으로 뛰어 올라갔을 때는 마차가 이미 골목을 돌고 있었다. |
| e11 몸값 거래 | 운반책이 은화를 반으로 나눴다. 마차 안에서 레야가 삼촌의 이름을 부르는 소리가 났다. |
| e12 본문, 구출 | 에를리히는 레야를 안으로 들이고 문을 닫았다. “호플리히가 아이 이름을 댔소. 내가 표를 바꾸면 집으로 보내 주겠다고.” |
| e12 본문, 미구출 | 에를리히가 일행 뒤의 빈 계단을 내려다봤다. “마지막으로 본 곳부터 말하시오. 사람을 보내겠소.” |
| e12 정직한 보고 결과 | 법관이 경비 둘을 불렀다. 한 사람에게는 아이를 맡기고 다른 사람에게는 백작의 방으로 달려가라고 했다. 미구출 경로에서는 첫 심부름을 ‘아이를 찾으러 보냈다’로 교체한다. |
| e12 돈 요구 결과 | 법관은 돈주머니를 탁자에 놓았다. 궁전으로 통하는 문은 직접 잠갔다. |
| e13 경고 있음 | “법관의 전갈을 경비에게 건네고, 백작을 붙든 자에게 달려든다.” 기존 전투 사용. |
| e13 경고 없음 | “경비가 망설이는 사이, 쓰러진 사람을 끌어낸다.” 기존 치료 선택을 살린다. 경고가 없는 플레이어도 공격을 택하게 하려면 ‘목을 조르는 자의 팔을 친다’로 같은 전투에 연결한다. |
| e13 전투 패배 | “두 사람 사이로 칼이 떨어졌다. 백작은 숨을 쉬고 있었지만 일어나지 못했다.” 다음 e13-rescue에서 생사를 결정한다. |

검수 경로는 구출 후 경고, 구출 후 갈취, 전투 패배 후 보고, 몸값 거래 후 갈취다. 미구출 경로에서 아이가 방 안에 나타나거나 경고 미획득 경로에서 법관의 말을 인용하면 실패다.

## 카라즈 앙코르 — 관문이 내려오는 몇 초

k01의 수레, k02의 제동장치, k03의 고정핀은 그 자체로 한 사건이다. k02에는 bundle이 없어 같은 시나리오의 k03까지 통상 최소 2턴(4개월)이 지난다. 관문 밖 물길에 있는 고블린이 그동안 계속 같은 공구를 운반하는 그림이 된다. k01·k02의 성공·비전투 처리 직후 다음 장면을 같은 시각에 붙인다. 패전 뒤 강제 정비와 실제 철수가 끼면 복귀용 문장을 따로 둔다.

| 적용 위치 | 교체할 문장 |
|---|---|
| k01 전투 승리 | 마지막 수레가 문턱을 넘었다. 문지기가 빗장을 뽑자 쇠사슬이 한꺼번에 풀렸다. |
| k02 판정 성공 | 받침목에 문의 무게가 실렸다. 도린이 톱니 사이로 손을 뻗어 허리가 잘린 핀을 꺼냈다. |
| k02 중립 | 정비병 둘이 받침대를 밀어 넣었다. 도린은 손을 빼고 귀를 기울였다. 물길 쪽에서 쇠붙이가 부딪쳤다. |
| k03 전투 승리 | 마지막 고블린이 공구 자루를 놓쳤다. 끌린 자국은 빗물받이 아래의 좁은 구멍까지 이어졌다. |
| k03 전투 패배 | 물길에서 밀려났다. 문은 아직 받침목 위에 있었고, 고정핀을 가져간 놈들은 보이지 않았다. |
| k03 장물 거래 | 상인은 쇠붙이를 저울에 올렸다. 자루 바닥에서 수비대 각인이 찍힌 핀이 굴러나오자 값을 반으로 깎았다. |

k03 전투 배경은 battle-forest다. 최신 프로젝트에 관문·지하 전장이 있으면 사용하고, 없으면 기존 실내 석조 전장을 확인한다. k04 첫 문장의 ‘구해 낸 짐’은 k-convoy-in이면 ‘모험단이 들여온 수레’, 없으면 ‘수비대가 문밖에서 건져 온 짐’으로 출처를 밝힌다.

## 울쑤안 — 아리안이 외지인의 증언을 사려는 이유

u01 도입 교체. “출항을 알리는 종 대신 도선사가 새 항로표를 걸었다. 부두에서 포도주 상자 하나가 내려앉았다. 뚜껑을 열기도 전부터 바닥이 젖어 있었는데, 시종은 짐꾼의 품삯에서 병값을 제했다. 항구 중개인 레온이 모험단을 돌아봤다. ‘방금 그걸 보셨지요?’”

u01 첫 선택 결과. “레온은 소개비를 손가락 두 개로 짚어 보였다. ‘부인은 목격자를 찾습니다. 품삯 얘기는 부인 앞에서 직접 하세요.’” 공개 일자리를 택한 경로는 공연장에 일하러 들어가 아리안을 만나게 한다.

u02 본문 교체. “아리안은 공연장 맨 뒷줄에 자리를 잡아 두었다. ‘병이 깨지는 걸 보셨습니까? 아니면 상자 밑이 젖은 걸 보셨습니까?’ 옆에 앉은 서기가 이미 첫 번째 답을 써 놓고 기다리고 있었다.” 첫 선택 결과는 “아리안이 서기의 종이를 뒤집었다. 이번에는 모험단이 하는 말부터 적었다.” 입장료 갈취 결과는 “문지기는 후원자 이름을 듣고 비켜섰다. 돈을 낸 손님은 표 뒷면에 모험단의 인상착의를 적었다.”

u03의 10골드 선택을 ‘빈 술통과 널판을 빌려 안쪽에 자리를 만든다’로 바꾼다. 중립 선택은 뒷마당을 직접 치운다. u04 서두를 기록에 따라 다르게 보여 준다. u-tavern-friends이면 “안쪽에 자리를 얻은 상인이 병을 돌려 줬다. ‘우리 창고는 푸른 밀랍을 씁니다. 이건 누가 다시 막았군요.’” u-tavern-labour이면 “뒷마당에서 들어 올렸던 빈 통과 같은 흠집이 병 상자에 나 있었다.” u-03-taken이면 “당신에게 자릿값을 냈던 귀족이 병 하나를 밀어 놓았다. ‘오늘도 중간에서 값을 좀 붙여 보겠소?’” u04의 반입 추적·재판매 선택은 어느 쪽에서도 이어진다. u01에서 출항 지연 후 공연까지 시간을 보내도 되지만, 공연장 입장부터 같은 날의 거래까지는 u02·u03에 bundle을 적용한다.

## 공통 진행과 보상

- completeMain은 현재 사건에 bundle이 있으면 다음 단계를 큐에 넣는다. advance는 큐를 먼저 비우므로 시간 정지 기능은 이미 있다. 사건 전체를 다시 구현할 필요 없이 연결할 장면의 앞 사건을 표시한다. 패배 처리는 finishFight까지 따로 확인한다.
- weightOf는 본편을 major로 취급한다. 앞선 검토에서 우려했던 ‘성향이 본편의 큰 결정을 대신한다’는 항목은 이 분류에 대한 결함으로 잡지 않는다.
- u01·u02의 돈 선택은 연달아 골드 +35와 엘프 평판 -5다. 금액 조정보다 거래 대상을 되돌려 주는 게 먼저다. u04에서 입장료를 뜯긴 손님이 보증을 요구하면 u02의 돈이 무엇을 샀는지 드러난다.
- 느카리 진입은 울쑤안 본편 24단계, 현재 엘프 평판 80 이상, 완료·이탈 기록 없음이다. 낮은 파멸의 무저항 처치와 오염 판정, 높은 파멸의 두 전투, 전투 직전 철수에 따른 후손 학살과 이탈은 보존한다. major-nkari-stir의 ‘누군가의 마음에는 무언가가 남았을지도 모른다’는 판정 전에 결론을 얼버무린다. 공통 문장은 “마지막 고리가 바닥에 닿았다. 바로 귓가에서 들리던 목소리가 끊겼다.” 오염 여부는 실제 판정 결과에 한 번만 표시한다.
- build-integrated.py로 데이터를 재생성할 때 편집이 사라지지 않도록 원고·생성 규칙 또는 생성 후 적용하는 교정 데이터에 수정한다. 본문을 기록별로 고르는 기능을 추가할 경우 저장된 기존 사건 ID와 플래그를 유지하고, 오래된 저장에서 기록이 없을 때도 읽히는 기본 본문을 둔다.

## 반복 문구 위치 색인

아래는 첨부 events.json 전체에서 검출한 위치다. 경로의 숫자는 0부터 시작한다. 동일 문자열이 있어도 선택·판정·전투 결과는 별도로 센다. 우선 위 장면부터 교체한 뒤 나머지 사건도 누가 무엇을 얻거나 잃었는지 한 문장으로 쓴다.


### 선택한 일을 실행한다 (39곳)

- u01 · choices[0].ok.text
- u02 · choices[0].ok.text
- u03 · choices[0].ok.text
- u06 · choices[0].ok.text
- u07 · choices[0].ok.text
- u08 · choices[0].ok.text
- u09 · choices[0].ok.text
- u10 · choices[0].ok.text
- u11 · choices[0].ok.text
- u12 · choices[0].ok.text
- u16 · choices[0].ok.text
- u18 · choices[0].ok.text
- u20 · choices[0].ok.text
- u21 · choices[0].ok.text
- u24 · choices[0].ok.text
- k04 · choices[0].ok.text
- k06 · choices[0].ok.text
- k08 · choices[0].ok.text
- k09 · choices[0].ok.text
- k11 · choices[0].ok.text
- k14 · choices[0].ok.text
- k16 · choices[0].ok.text
- k17 · choices[0].ok.text
- k19 · choices[0].ok.text
- k20 · choices[0].ok.text
- k23 · choices[0].ok.text
- k24 · choices[0].ok.text
- e01 · choices[0].ok.text
- e02 · choices[0].ok.text
- e03 · choices[0].ok.text
- e06 · choices[0].ok.text
- e07 · choices[0].ok.text
- e10 · choices[0].ok.text
- e12 · choices[0].ok.text
- e14 · choices[0].ok.text
- e17 · choices[0].ok.text
- e19 · choices[0].ok.text
- e20 · choices[0].ok.text
- e24 · choices[0].ok.text

### 당장의 이익을 얻지만 (72곳)

- u01 · choices[1].ok.text
- u02 · choices[1].ok.text
- u03 · choices[1].ok.text
- u04 · choices[1].ok.text
- u05 · choices[1].ok.text
- u06 · choices[1].ok.text
- u07 · choices[1].ok.text
- u08 · choices[1].ok.text
- u09 · choices[1].ok.text
- u10 · choices[1].ok.text
- u11 · choices[1].ok.text
- u12 · choices[1].ok.text
- u13 · choices[1].ok.text
- u14 · choices[1].ok.text
- u15 · choices[1].ok.text
- u16 · choices[1].ok.text
- u17 · choices[1].ok.text
- u18 · choices[1].ok.text
- u19 · choices[1].ok.text
- u20 · choices[1].ok.text
- u21 · choices[1].ok.text
- u22 · choices[1].ok.text
- u23 · choices[1].ok.text
- u24 · choices[1].ok.text
- k01 · choices[1].ok.text
- k02 · choices[1].ok.text
- k03 · choices[1].ok.text
- k04 · choices[1].ok.text
- k05 · choices[1].ok.text
- k06 · choices[1].ok.text
- k07 · choices[1].ok.text
- k08 · choices[1].ok.text
- k09 · choices[1].ok.text
- k10 · choices[1].ok.text
- k11 · choices[1].ok.text
- k12 · choices[1].ok.text
- k13 · choices[1].ok.text
- k14 · choices[1].ok.text
- k15 · choices[1].ok.text
- k16 · choices[1].ok.text
- k17 · choices[1].ok.text
- k18 · choices[1].ok.text
- k19 · choices[1].ok.text
- k20 · choices[1].ok.text
- k21 · choices[1].ok.text
- k22 · choices[1].ok.text
- k23 · choices[1].ok.text
- k24 · choices[1].ok.text
- e01 · choices[1].ok.text
- e02 · choices[1].ok.text
- e03 · choices[1].ok.text
- e04 · choices[1].ok.text
- e05 · choices[1].ok.text
- e06 · choices[1].ok.text
- e07 · choices[1].ok.text
- e08 · choices[1].ok.text
- e09 · choices[1].ok.text
- e10 · choices[1].ok.text
- e11 · choices[1].ok.text
- e12 · choices[1].ok.text
- e13 · choices[1].ok.text
- e14 · choices[1].ok.text
- e15 · choices[1].ok.text
- e16 · choices[1].ok.text
- e17 · choices[1].ok.text
- e18 · choices[1].ok.text
- e19 · choices[1].ok.text
- e20 · choices[1].ok.text
- e21 · choices[1].ok.text
- e22 · choices[1].ok.text
- e23 · choices[1].ok.text
- e24 · choices[1].ok.text

### 이번 목표를 달성한다 (21곳)

- u05 · choices[0].ok.fx.fight.win.text
- u14 · choices[0].ok.fx.fight.win.text
- u15 · choices[0].ok.fx.fight.win.text
- u23 · choices[0].ok.fx.fight.win.text
- k01 · choices[0].ok.fx.fight.win.text
- k03 · choices[0].ok.fx.fight.win.text
- k07 · choices[0].ok.fx.fight.win.text
- k10 · choices[0].ok.fx.fight.win.text
- k12 · choices[0].ok.fx.fight.win.text
- k15 · choices[0].ok.fx.fight.win.text
- k18 · choices[0].ok.fx.fight.win.text
- k22 · choices[0].ok.fx.fight.win.text
- e04 · choices[0].ok.fx.fight.win.text
- e05 · choices[0].ok.fx.fight.win.text
- e11 · choices[0].ok.fx.fight.win.text
- e13 · choices[0].ok.fx.fight.win.text
- e15 · choices[0].ok.fx.fight.win.text
- e16 · choices[0].ok.fx.fight.win.text
- e18 · choices[0].ok.fx.fight.win.text
- e21 · choices[0].ok.fx.fight.win.text
- e23 · choices[0].ok.fx.fight.win.text

### 기존 패배 규칙 (20곳)

- u05 · choices[0].ok.fx.fight.lose.text
- u14 · choices[0].ok.fx.fight.lose.text
- u15 · choices[0].ok.fx.fight.lose.text
- u23 · choices[0].ok.fx.fight.lose.text
- k01 · choices[0].ok.fx.fight.lose.text
- k03 · choices[0].ok.fx.fight.lose.text
- k07 · choices[0].ok.fx.fight.lose.text
- k10 · choices[0].ok.fx.fight.lose.text
- k12 · choices[0].ok.fx.fight.lose.text
- k15 · choices[0].ok.fx.fight.lose.text
- k18 · choices[0].ok.fx.fight.lose.text
- k22 · choices[0].ok.fx.fight.lose.text
- e04 · choices[0].ok.fx.fight.lose.text
- e05 · choices[0].ok.fx.fight.lose.text
- e11 · choices[0].ok.fx.fight.lose.text
- e15 · choices[0].ok.fx.fight.lose.text
- e16 · choices[0].ok.fx.fight.lose.text
- e18 · choices[0].ok.fx.fight.lose.text
- e21 · choices[0].ok.fx.fight.lose.text
- e23 · choices[0].ok.fx.fight.lose.text

### [초안] (60곳)

- major-nkari-bound · text
- major-nkari-bound · choices[0].ok.text
- major-nkari-stir · text
- major-nkari-stir · choices[0].ok.text
- major-nkari-half · text
- major-nkari-half · choices[0].ok.fx.fight.win.text
- major-nkari-half · choices[0].ok.fx.fight.lose.text
- major-nkari-half · choices[1].ok.text
- major-nkari-free · text
- major-nkari-free · choices[0].ok.fx.fight.win.text
- major-nkari-free · choices[0].ok.fx.fight.lose.text
- major-nkari-free · choices[1].ok.text
- major-nkari-massacre · text
- major-nkari-massacre · choices[0].ok.text
- career-ironbreaker · text
- career-ironbreaker · choices[0].ok.text
- career-ironbreaker · choices[1].ok.text
- career-hammerer · text
- career-hammerer · choices[0].ok.text
- career-hammerer · choices[1].ok.text
- career-runesmith · text
- career-runesmith · choices[0].ok.text
- career-runesmith · choices[1].ok.text
- career-thane · text
- career-thane · choices[0].ok.text
- career-thane · choices[1].ok.text
- career-slayer · text
- career-slayer · choices[0].ok.text
- career-slayer · choices[1].ok.text
- career-sword-1 · text
- career-sword-1 · choices[0].ok.text
- career-sword-1 · choices[0].fail.text
- career-sword-1 · choices[1].ok.text
- career-sword-1 · choices[2].ok.text
- career-sword-2 · text
- career-sword-2 · choices[0].ok.text
- career-sword-2 · choices[1].ok.text
- career-loremaster · text
- career-loremaster · choices[0].ok.text
- career-loremaster · choices[1].ok.text
- career-mage · text
- career-mage · choices[0].ok.text
- career-mage · choices[1].ok.text
- career-shadow-warrior · text
- career-shadow-warrior · choices[0].ok.text
- career-shadow-warrior · choices[1].ok.text
- career-silver-helm · text
- career-silver-helm · choices[0].ok.text
- career-silver-helm · choices[1].ok.text
- career-dragon-prince · text
- career-dragon-prince · choices[0].ok.text
- career-dragon-prince · choices[1].ok.text
- career-dragon-tame · text
- career-dragon-tame · choices[0].ok.fx.fight.win.text
- career-dragon-tame · choices[0].ok.fx.fight.rare.win.text
- career-dragon-tame · choices[0].ok.fx.fight.lose.text
- career-dragon-tame · choices[1].ok.text
- career-ghost-strider · text
- career-ghost-strider · choices[0].ok.text
- career-ghost-strider · choices[1].ok.text
