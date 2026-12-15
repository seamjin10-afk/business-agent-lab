# GPT에게 보낼 지시문 — 재능 4판 효과 전체 (56개)

1차 지시문(`GPT_TALENT_RANKS_BRIEF.md`)의 답은 「최대 등급」과 「등급당 효과」만 담았다. 사용자가 **모든 재능을 4판 기준으로** 쓰기로 해서(2026-12-10), 재능마다 4판의 1등급 기본 효과와 Tests 줄까지 받아야 추측 없이 넣을 수 있다.
1차 답에서 빠진 재능 6개(거친 기수, 명사수, 곡예 승마, 동요하지 않음, 본능적 발음, 에테르 조율)와 「모름」으로 남은 불굴(Implacable)도 함께 묻는다.
아래 블록을 그대로 GPT에게 붙여 넣는다. 받은 표를 Claude에게 올리면 룰 데이터와 전투 엔진에 넣는다. 1차 표(`docs/talents/GPT_TALENT_RANKS_TABLE_1.md`)는 대조용으로 남긴다.

```
앞서 정리해 준 재능 등급 4판 대조표를 잇는 작업이야.
이번에는 게임의 재능을 전부 워해머 판타지 롤플레이 4판 코어 룰북(WFRP 4th Edition Core Rulebook) 기준으로 바꾸려고 해.
그래서 재능마다 "최대 등급"뿐 아니라 4판의 실제 효과 전체가 필요해.

[해 줄 일] 아래 목록의 재능 56개 모두에 대해 다음 칸을 채워 줘.
1. 4판 최대 등급: Max 줄 그대로(예: "Toughness Bonus", "1", "2", "4").
2. 4판 쪽: 영문 코어 룰북 인쇄 쪽수. 정오표로 고쳐진 재능이면 "쪽수; 정오표"라고 쓰고, 아래 칸은 정오표를 반영한 내용으로.
3. Tests 줄: 등급당 +1 SL이 붙는 판정을 Tests 줄 그대로 옮기고 한국어로 풀어 줘(예: "Perception tests to spot ambushes → 매복을 알아차리는 지각 판정"). Tests 줄이 없으면 "없음".
4. 1등급 효과: 이 재능을 처음 익혔을 때 생기는 효과를 빠짐없이. 수치(피해, 운드, 이동력, 불이익 크기, 횟수 제한, 지속 시간, 조건)는 원문 숫자 그대로. 전투와 상관없는 부분도 적어 줘.
5. 등급이 오를 때 늘어나는 것: Tests 줄의 +1 SL 말고 등급에 따라 커지는 것(예: "피해 +1/등급", "운드 +강인함 보너스/등급", "주도력 +10/등급", "라운드당 등급 회"). 없으면 "없음".

[지킬 것]
- 4판 코어 룰북(과 공식 정오표)에 실제로 있는 내용만 쓴다. 확실하지 않은 칸은 "모름". 추측해서 채우지 않는다.
- 4판 코어 룰북에 없는 재능이면 1~5번 칸에 "4판 없음".
- 게임에 맞춘 적용안은 이번에는 쓰지 않는다. 4판 원래 규칙만.
- 목록의 순서와 영어 이름을 바꾸지 않는다. 한 재능에 한 줄. 모두 56줄.
- 한국어 이름은 목록에 적힌 것을 그대로 쓴다.
- 불굴(Implacable)은 앞 답에서 1등급 총량을 "모름"으로 남겼어. 139쪽 원문과 정오표를 다시 확인해서, 1등급일 때 몇 개의 출혈에서 운드 손실을 무시하는지 4번 칸에 숫자로 적어 줘. 끝내 확실하지 않으면 "모름".

[돌려줄 형식] 이 마크다운 표 하나만.
| 번호 | 영어 이름 | 한국어 | 4판 최대 등급 | 4판 쪽 | Tests 줄 | 1등급 효과 | 등급이 오를 때 늘어나는 것 |
|---|---|---|---|---|---|---|---|

[대상 재능 목록]
| 번호 | 영어 이름 | 한국어 |
|---|---|---|
| 1 | Accurate Shot | 정확한 사격 |
| 2 | Ambidextrous | 양손잡이 |
| 3 | Careful Strike | 정밀한 일격 |
| 4 | Combat Aware | 전투 감각 |
| 5 | Combat Master | 전투의 달인 |
| 6 | Combat Reflexes | 전투 반사신경 |
| 7 | Dirty Fighting | 비열한 싸움 |
| 8 | Deadeye Shot | 명중의 달인 |
| 9 | Drilled | 제식 훈련 |
| 10 | Dual Wielder | 쌍수 전투 |
| 11 | Enclosed Fighter | 밀폐 공간 전투 |
| 12 | Fast Hands | 재빠른 손 |
| 13 | Fast Shot | 속사 |
| 14 | Feint | 속임수 공격 |
| 15 | Frenzy | 광란 |
| 16 | Furious Assault | 맹렬한 공격 |
| 17 | Gunner | 화약 무기 전문가 |
| 18 | Hardy | 튼튼한 체질 |
| 19 | Iron Jaw | 강철 턱 |
| 20 | Implacable | 불굴 |
| 21 | Magic Resistance | 마법 저항 |
| 22 | Reaction Strike | 반응 타격 |
| 23 | Relentless | 끈질긴 추격 |
| 24 | Resolute | 굳센 결의 |
| 25 | Reversal | 역전 |
| 26 | Riposte | 반격 |
| 27 | Robust | 강건함 |
| 28 | Shieldsman | 방패 전사 |
| 29 | Slayer | 슬레이어 |
| 30 | Sniper | 저격수 |
| 31 | Step Aside | 비켜서기 |
| 32 | Strike Mighty Blow | 강렬한 일격 |
| 33 | Strike to Injure | 상처 내기 |
| 34 | Strike to Stun | 기절시키기 |
| 35 | Strong Back | 강한 등 |
| 36 | Sure Shot | 확실한 사격 |
| 37 | Rapid Reload | 신속한 재장전 |
| 38 | War Leader | 전쟁 지도자 |
| 39 | Sixth Sense | 육감 |
| 40 | Stout-hearted | 굳센 마음 |
| 41 | Distract | 주의 분산 |
| 42 | Disarm | 무장 해제 |
| 43 | Beat Blade | 칼날 쳐내기 |
| 44 | Field Dressing | 응급 처치 |
| 45 | Frightening | 공포스러운 존재 |
| 46 | Flee! | 도망쳐! |
| 47 | Sprinter | 질주자 |
| 48 | Luck | 행운 |
| 49 | Sturdy | 튼튼함 |
| 50 | Fleet-footed | 빠른 발 |
| 51 | Roughrider | 거친 기수 |
| 52 | Sharpshooter | 명사수 |
| 53 | Trick Riding | 곡예 승마 |
| 54 | Unshakeable | 동요하지 않음 |
| 55 | Instinctive Diction | 본능적 발음 |
| 56 | Aethyric Attunement | 에테르 조율 |
```
