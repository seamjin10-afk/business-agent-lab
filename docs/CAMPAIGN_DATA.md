# 캠페인 데이터 작성법

게임 규칙 코드는 `game/src/campaign/engine.ts`에 있고, 글과 수치는 전부 `game/src/campaign/data/`의 JSON에 있다.
코드를 고치지 않고 이 파일들만 고쳐서 사건을 추가·수정한다. 고친 뒤에는 검사를 돌린다.

```bash
cd game
npm run campaign-check                 # 데이터 검사 + 자동 진행 200판 (실제 자동 전투)
npm run campaign-check -- --n 40       # 판 수 지정
npm run campaign-check -- --party 1    # 주인공 혼자 시작
npm run campaign-check -- --fast       # 전투를 확률로 대신해 빠르게
npm run campaign-check -- --verbose    # 사건과 선택을 한 줄씩 출력
```

검사는 없는 사건·적·지역을 가리키는 곳, 판정에 `fail`이 빠진 선택지, 대형 퀘스트가 아닌 사건의 Doom 감소를 찾아낸다.
자동 진행은 선택을 무작위로 해서 결말까지 가 보고, 한 번도 안 나온 사건을 알려 준다.

## 파일

| 파일 | 내용 |
|---|---|
| `config.json` | 모든 수치(달력, 시작 자원, 확률, 명성 단계, 엔데버 확률, 판정 난이도) |
| `regions.json` | 지역(이름, 종족, 배경, 소개 문장), 시나리오 이름(작가용), Doom 단계별 조우 표, 원한 추격대 |
| `events.json` | 사건 |
| `endings.json` | 결말 |
| `names.json` | 무작위 캐릭터 이름 |

## 사건

```json
{ "id": "ph-02", "kind": "scenario", "region": "empire", "scenario": "purple-hand", "req": "flag:ph>=1",
  "title": "제목", "text": "본문",
  "choices": [
    { "label": "선택지", "align": "LG", "check": { "skill": "Intuition", "diff": "challenging" },
      "ok":   { "text": "성공 결과", "fx": { "flag": "ph", "xp": 30 } },
      "fail": { "text": "실패 결과", "fx": { "gold": -10 } } }
  ] }
```

| 필드 | 뜻 |
|---|---|
| `id` | 고유 이름. 다른 사건이 `next`로 가리킬 때 쓴다 |
| `kind` | `scenario` 지역 시나리오 · `common` 공용 · `grudge` 원한 · `doom` 파멸 · `major` 대형 퀘스트 |
| `region` | `empire` · `ulthuan` · `karaz` · `any` |
| `scenario` | 시나리오 이름(작가용 분류, 화면에 안 나옴) |
| `req` | 나올 조건 (아래 표) |
| `first` | `true`면 조건이 맞을 때 다른 사건보다 먼저 나온다. `major`는 항상 먼저 |
| `weight` | 같은 종류끼리 뽑힐 비중 (기본 1) |
| `repeat` | 없거나 0이면 한 번만. 숫자면 그 턴 수가 지난 뒤 다시 나올 수 있다 |
| `bg` | 사건 배경 그림 이름 (그림이 생기면 사용) |

### 선택지

| 필드 | 뜻 |
|---|---|
| `label` | 버튼 글 |
| `req` | 이 선택지를 고를 조건. 안 맞으면 잠긴 채 보인다 |
| `align` | 성향 가중치. `L`/`N`/`C`(질서·중립·혼돈) + `G`/`N`/`E`(선·중립·악). 예: `"LG"`, `"C"`, `"E"`. `{"law": 2, "good": -1}`처럼 숫자로도 쓴다 |
| `check` | 판정. `{"stat": "WS"}` 또는 `{"skill": "Perception"}`, `diff`는 난이도, `who`가 `"hero"`면 주인공만, 없으면 모험단에서 가장 높은 사람 |
| `ok` / `fail` | 결과. 판정이 없으면 `ok`만 쓴다 |

난이도(`diff`): `very-easy` +60 · `easy` +40 · `average` +20 · `challenging` +0 · `difficult` −10 · `hard` −20 · `very-hard` −30.
d100 ≤ 목표값이면 성공. 01–05는 항상 성공, 96–00은 항상 실패.

### 효과 `fx`

| 효과 | 예 | 뜻 |
|---|---|---|
| `xp` | `30` | 모험단 전원 XP |
| `gold` | `-10` | 골드 |
| `rep` | `{"dwarf": 5, "elf": -3}` | 종족 평판 (0 미만이면 원한) |
| `doom` | `4` | Doom. **감소(음수)는 `major` 사건과 그 전투 결과에서만 적용된다** |
| `fame` | `1` | 모험단 명성 |
| `flag` | `"ph"` 또는 `{"ph": 2}` | 보이지 않는 기록을 올린다 (시나리오 진행도 등) |
| `unflag` | `"ph"` | 기록 지우기 |
| `next` | `"major-ep-2"` | 이어지는 사건 (같은 턴에 바로 나온다) |
| `move` | `"karaz"` 또는 `"random"` | 지역 이동 |
| `gear` | `"Hand Weapon"` | 주인공에게 장비 (v54 장비 이름) |
| `rune` | `{"no": 10, "on": "weapon"}` | 룬스미스가 주인공의 장착 무기(`weapon`) 또는 금속 갑옷(`armour`)에 v54 룬을 새긴다. 번호는 v54 룬 표 (1 쪼개기, 3 절단, 10 명중, 20 철, 22 보호막, 23 돌 …) |
| `fate` | `1` | 모험단 전원 운명점 |
| `end` | `"legend"` | 그 결말로 게임 종료 |
| `fight` | 아래 | 전투 |

### 전투 `fight`

```json
"fight": { "enemies": ["orc", "goblin"], "label": "상단 습격", "ally": "dwarf",
           "win":  { "text": "이겼을 때", "fx": { "rep": { "dwarf": 5 } } },
           "lose": { "text": "전멸했을 때", "fx": { "doom": 3 } } }
```

- `enemies` 대신 `"table": true`면 지금 지역의 조우 표를 Doom 단계에 맞춰 굴린다.
- 적은 4열까지 (4개까지). 적 이름은 엔진의 적 프로필 id (`regions.json` 조우 표 참고).
- `ally`: 그 종족을 도와 싸우는 전투. 이기면 확률로 그 종족 용병이 합류를 제안한다(원한이면 안 옴).
- 이기면 기본 보상(`config.fight`)에 `win.fx`가 더해진다.
- 전멸하면 전원 운명점 −2. 전투에서 죽은 단원은 운명점 −1. 운명점이 0이 되면 사망, 주인공이 죽으면 게임 끝.

## 조건 `req`

배열은 모두 만족, `{"any": [...]}`는 하나라도 만족. 앞에 `!`를 붙이면 반대.

| 조건 | 예 |
|---|---|
| 기록 | `flag:ph` (1 이상), `flag:ph>=3`, `!flag:done-ep` |
| 평판 | `rep:dwarf>=60`, `rep:elf<0` |
| 원한 | `grudge` (어느 종족이든), `grudge:elf` |
| Doom | `doom>=40`, `doomTier>=2` (0 고요 · 1 불안 · 2 암흑 · 3 종말 직전) |
| 명성 단계 | `fame>=2` (0 무명 · 1 알려진 · 2 이름난 · 3 전설) |
| 골드 | `gold>=20` |
| 시간 | `turn>=12`, `year>=3` |
| 지역 | `region:empire`, `visited:ulthuan` |
| 모험단 | `party<4`, `species:Dwarf` |
| 성향 | `align:law>=5`, `align:good<0`, `alignment:질서_선` |
| 사건 | `seen:ph-01` |

## 결말 `endings.json`

`death`(주인공 사망)와 `doom`(Doom 최대)은 엔진이 고른다. 나머지는 20년이 끝났을 때 위에서부터 `req`가 맞는 첫 결말이다.

## 설계 원칙 — 이기적인 길과 양심적인 길

사용자가 정한 방향 (2026-12-08):

- **이기적인 선택 = 당장 이득 + Doom.** 골드·XP·장비를 바로 준다. 초반은 쉬워지지만 Doom이 쌓여 후반이 어려워진다.
- **양심적인 선택 = 당장 손해 + 평판.** 보상이 적거나 위험하지만, 평판이 쌓이면 나중에 이기적인 길보다 큰 보상이 돌아온다 (늦게 크는 "왕귀형" 루트).
- 예: 드워프 무덤의 그롬릴 갑옷 (`gromril-01~03`)
  - 입으면 지금 바로 좋은 갑옷. 몇 해 뒤 드워프가 알아보고 원한(추격대·평판 하락).
  - 돌려주면 지금은 빈손. 드워프 평판 40이 되면 가문의 룬스미스가 무기에 룬을 새겨 준다.

엔진이 이 방향을 받쳐 주는 장치 (`config.json`):

| 장치 | 내용 |
|---|---|
| Doom 단계별 적 강화 `doom.enemyBonus` | Doom 30·60·85를 넘을 때마다 모든 적의 능력치 +5/+10/+15, 운드 +2/+4/+6 |
| 지역 지원 `rep.support` | 지금 지역 종족의 평판이 30 이상이면 그 지역 전투에서 적 1명이 줄어든다 (추격대·대형 퀘스트 제외) |
| 용병 실력 `fight.recruitXpPerRep` | 합류 제안하는 용병이 그 종족 평판 1당 XP 5를 더 가지고 온다 |
| 대형 퀘스트 | 종족 평판 60 + 시나리오 진행으로 열림. 성공하면 Doom 감소, 전원 운명점 +1 |
| 명성 단계 상승 | 전원 운명점 +1 |

사건을 쓸 때:

1. 이기적인 선택지에는 눈에 보이는 즉시 보상(골드·XP·`gear`)과 `doom`을 함께 둔다.
2. 양심적인 선택지에는 `rep`과 기록(`flag`)을 두고, 그 기록과 평판을 조건(`req`)으로 하는 **보답 사건**을 따로 만든다 (`first: true`면 조건이 맞는 즉시 나온다).
3. 이기적인 선택에도 기록을 남겨 두면 나중에 **대가 사건**을 걸 수 있다 (`gromril-03`처럼 `turn>=10` 같은 시간 조건과 함께).

검사: `npm run campaign-check -- --policy good` / `--policy evil`로 양쪽을 비교한다.
양심적인 쪽이 더 오래 살아남고 더 높은 평판·결말에 닿아야 한다 (2026-12-08 기준 good 평균 59턴·완주 36%, evil 49턴·20%).
