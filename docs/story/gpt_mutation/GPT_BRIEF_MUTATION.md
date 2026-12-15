# 오염과 돌연변이 규칙 (GPT 지시문)

사용자 지시(2026-12-10): 게임에 WFRP 4판 기준 **오염 → 돌연변이** 규칙을 넣는다. 너는 규칙 절차, 돌연변이 표, 게임에 맞춘 효과, 오염이 생기는 곳을 정리해 돌려준다. 결과물은 Claude가 그대로 엔진에 적용한다.

모르거나 원문으로 확인할 수 없는 값은 추측하지 말고 `questions.md`에 적는다. 원서 쪽수를 확인한 값과 네가 제안하는 값은 반드시 구분한다(`"source": "4e core p184"` / `"source": "제안"`).

## 1. 지금 게임 상태

- 오염 점수는 캐릭터마다 `state.corruption`(정수)으로 쌓인다. 화면에는 「오염 N」으로만 보인다. **한계, 판정, 돌연변이, 효과가 전혀 없다.**
- 오염이 쌓이는 곳은 한 군데뿐이다. 사건 효과 `fx.corruption: {skill|stat, diff}` — 단원마다 그 판정을 하고, 실패하면 오염 +1. 지금 이 효과를 쓰는 사건은 `major-nkari-stir` 하나다. 그래서 돌연변이를 넣어도 오염이 거의 쌓이지 않는다.
- 게임 구조
  - 1인으로 시작하는 모험단(최대 4인 + 지원). 한 턴은 2개월, 20년(120턴), 이후 계속 플레이 가능.
  - 사건은 선택지와 판정으로 진행된다. 판정 난이도 키: `average` · `challenging` · `difficult` (지금 데이터에 쓰는 값).
  - 전투는 열(1~4열) 기반 자동/직접 지휘 전투. 전투 프로필은 규칙 엔진이 캐릭터 상태에서 만든다.
  - 후반 위기: 10년째부터 파멸 수치가 저절로 오른다. 파멸 60 이상에서 대악마(느카리, 그레이트 언클린 원, 로드 오브 체인지)가 무작위로 나온다.
- 능력치 키: `WS BS S T I Ag Dex Int WP Fel`. 이동력(Movement)은 파생값이다.
- 엔진이 전투에서 처리하는 생물 특성(Creature Trait) 이름 — 효과를 이 이름으로 매핑하면 전투에 바로 반영된다:
  `Afraid, Bestial, Bite, Breath, Champion, Construct, Daemonic, Distracting, Ethereal, Fear, Flight, Frenzy, Grim, Hatred, Horns, ImmunePsychology, Infected, Infestation, MagicResistance, Magical, Regenerate, Skittish, Spellcaster, Swarm, Tail, Terror, TzeentchFire, Undead, Unstable, Ward`
  (등급이 있는 특성은 `{"trait": "Bite", "rating": 3}`처럼 쓴다.)
- 재능은 WFRP 4판 영어 이름으로 쓴다(엔진의 재능 데이터 199개, 예: `Acute Sense (Hearing)`, `Attractive`, `Frenzy`).

## 2. 해야 할 일

### A. 절차 (`procedure.json` + 설명 `procedure.md`)

WFRP 4판 코어 규칙(p.182~185 부근)의 오염 → 돌연변이 절차를 정리한다.

- 오염 한계를 어떻게 계산하는지(예: 강인함 보너스 + 의지 보너스 — **원문으로 확인**).
- 언제 판정하는지(오염을 얻을 때마다 / 한계를 넘을 때 / 휴식 때 등), 무슨 판정·난이도인지.
- 실패하면: 신체/정신 중 어느 표를 어떻게 고르는지, 돌연변이를 얻은 뒤 오염 점수가 어떻게 되는지.
- 종족 예외(드워프, 엘프, 하플링 등 4판에 있는 것만), 오염을 줄이는 방법(있다면).
- 돌연변이가 너무 많아졌을 때의 결말(카오스 스폰 등)이 4판에 있으면 그것도.
- 이 게임에 맞춘 운용 제안: 한 턴(2개월) 단위에서 언제 판정할지, 동료가 돌연변이를 얻었을 때 무엇이 일어나는지.

### B. 돌연변이 표 (`mutations.json`)

두 가지 표를 모두 넣는다.

1. **코어 4판 표**(신체 · 정신, p.184~185): 원문이 함께 온 자료에 없다. 네가 확인할 수 있는 범위에서 정리하고, 확인할 수 없으면 질문으로 남긴다.
2. **Enemy in Shadows Companion 확장 표**(신체 · 정신 · 고착 Fixations · 짐승 머리 Beast Head): 함께 보내는 `source_EiS_companion_ch8_mutants.txt`에 원문이 있다. 다섯 열(아무 신 / 코른 / 너글 / 슬라네쉬 / 젠취) 구간을 그대로 옮긴다.

항목마다 이 형식:

```json
{
  "id": "acid-blood",
  "table": "eis-physical",
  "ranges": { "any": [4, 4], "khorne": [5, 8], "nurgle": [4, 4], "slaanesh": [6, 6], "tzeentch": [8, 9] },
  "name_en": "Acid Blood",
  "name_ko": "산성 피",
  "text_ko": "한두 문장 설명",
  "visible": true,
  "effects": [
    { "trait": "Corrosive Blood" }
  ],
  "battle": "trait-missing",
  "note": "엔진 특성 목록에 Corrosive Blood가 없음",
  "source": "EiS Companion p66"
}
```

- `ranges`: 열이 없는 구간은 생략. 코어 표는 `"core": [a, b]` 하나.
- `visible`: 겉으로 드러나는 돌연변이인지(평판·동료 반응에 쓴다).
- `effects` 종류(이것만):
  - 능력치: `{ "stat": "WS", "delta": 10 }` (주사위면 `"delta": "2d10"`)
  - 이동력: `{ "move": 1 }`
  - 생물 특성: `{ "trait": "Bite", "rating": 3 }`
  - 재능: `{ "talent": "Acute Sense (Hearing)" }`
  - 판정 보정: `{ "test": "Fellowship", "delta": -10, "when": "짧은 조건" }`
  - 다른 표 굴림: `{ "roll": "fixations" }` / `{ "roll": "beast-head" }`
  - 그 밖에 엔진이 처리할 수 없는 것: `{ "narrative": "설명" }`
- `battle`: `"yes"`(위 효과만으로 전투에 반영됨) / `"trait-missing"`(엔진에 없는 특성이 필요) / `"narrative"`(기록만).

### C. 오염이 생기는 곳 (`exposure.json`)

`chaos_events.json`에 카오스·악마·워프스톤·컬트와 관련된 기존 사건 65개(id, 종류, 지역, 제목, 본문 앞부분, 적, 선택지)를 뽑아 두었다. 이 중에서 오염 노출을 줄 사건과 선택을 고른다.

```json
{ "event": "dm-rift", "choice": 0, "when": "win|lose|ok|fail", "exposure": "minor|moderate|major", "test": { "skill": "Endurance", "diff": "challenging" }, "power": "tzeentch|nurgle|slaanesh|khorne|any", "why": "한 줄" }
```

- `exposure`의 정도별 오염량과 판정은 4판 규칙에 맞춘다(원문 확인, 아니면 제안 표시).
- `power`는 그 사건과 관련된 신. 돌연변이를 얻을 때 확장 표의 열을 고르는 데 쓴다.
- 대악마 전투(느카리 → 슬라네쉬, 블러드서스터 → 코른, 그레이트 언클린 원 → 너글, 로드 오브 체인지 → 젠취)는 반드시 포함한다.
- 한 번 진행(20년)에서 오염이 대략 얼마나 쌓이는지 계산해 적는다. 사용자가 「모든 판을 클리어할 수 있지는 않은 게 맞다」고 했으니 위험은 있어도 된다. 다만 평범하게 플레이한 주인공이 거의 확실히 변이되는 수준은 피한다.

### D. 캠페인 결과 (선택, `campaign.md`)

- 드러난 돌연변이가 있을 때 평판(인간 · 드워프 · 엘프), 마녀사냥꾼 · 사제 반응, 상점 · 사건 조건에 줄 영향.
- 퀘스트 동료(레온, 이실렌, 카엘라, 도린, 가름, 엘제, 마르텐)의 반응 원칙.
- 새 사건이 필요하면 제목과 줄거리만 제안한다(본문은 따로 요청한다).

## 3. 돌려줄 것

1. `procedure.json`, `procedure.md`
2. `mutations.json` (코어 + 확장)
3. `exposure.json`
4. `campaign.md` (선택)
5. `questions.md` — 확인하지 못한 값, 원문이 필요한 쪽수, 결정이 필요한 것

## 4. 함께 보내는 자료

- `source_EiS_companion_ch8_mutants.txt`: Enemy in Shadows Companion 8장(제국의 돌연변이) 원문 — 확장 신체 · 정신 변이표, 짐승 머리, 고착 표.
- `source_core_mutation_summary_ko.md`: 앞서 정리된 코어 돌연변이 일부 요약(Corpulent, Unholy Rage 등, 쪽수 포함).
- `chaos_events.json`: 오염 노출 후보 사건 65개.
