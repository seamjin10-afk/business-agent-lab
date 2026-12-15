# Old World Company — GPT 요청서 (2026-12-11, 한 번에 모은 것)

이 묶음에는 다섯 가지 일이 들어 있다. 일마다 돌려줄 파일 이름이 정해져 있다. 모르거나 원문으로 확인할 수 없는 값은 추측하지 말고 `questions.md`에 적는다. 원서에서 확인한 값은 `"source": "책 이름 p쪽"`, 네가 제안하는 값은 `"source": "제안"`으로 반드시 구분한다.

게임 개요: WFRP 4판 규칙의 워해머 판타지 모험단 경영 게임. 1인으로 시작해 최대 4인 + 지원. 한 턴은 2개월, 20년(120턴). 지역은 제국(인간) · 카라즈 앙코르(드워프) · 울쑤안(하이엘프).

| # | 일 | 함께 보내는 파일 | 돌려줄 파일 |
|---|---|---|---|
| 1 | 변이 발각 · 동료 반응 문장 | `mutation_react/` 전부 | `reactions.json`, `visible_mutations.json`, `proposals.md` |
| 2 | 적 능력치 3종 | (이 문서 2절) | `enemies.json` |
| 3 | 원서 대조 — 코어 돌연변이 표 | `core_mutations.json` | `core_mutations.json`(고친 것), `verify.md` |
| 4 | 그림 — 마녀사냥꾼 | `art/SPRITE_SPEC.md` | `witch-hunter/` 폴더 |
| 5 | 그림 — 아직 못 받은 것 | `art/GPT_ART_BRIEF_MISSING_UNITS.md`, `art/GPT_ART_BRIEF_DRAGON_RIDER.md` | `dragon/` `minotaur/` `doppelganger/` `tourney-champion/` `E5/` 폴더 |

공통으로 `questions.md` 하나.

---

## 1. 변이 발각 · 동료 반응 문장

`mutation_react/GPT_BRIEF_MUTATION_REACT.md`를 따른다. 요약:

- 들킴 사건 5개(제국: 시그마 사제 · 마녀사냥꾼 / 카라즈: 카라크 레인저 / 울쑤안: 호에스의 눈 · 소드마스터)와 동료 반응 14개(동료 7명 × 남의 변이를 봤을 때 · 자기 몸에 생겼을 때)의 **문장만** 다시 쓴다. id · 조건 · 판정 · 효과 · 선택지 개수와 순서는 그대로.
- 드러나는 변이 88종에 `conceal`(clothes / hard / none)을 채운다.
- 들킨 뒤 이어질 사건과 속죄 · 정화 사건(오염 감소량)을 `proposals.md`에 제안한다.

## 2. 적 능력치 3종 (`enemies.json`)

들킴 사건의 전투에서 지금은 일반 인간 · 엘프 · 폭력배 수치를 빌려 쓴다. WFRP 4판 원서(코어 · 「Up in Arms」 · 「Dwarf Player's Guide」 · 「High Elf Player's Guide」 · 「Archives of the Empire」 등)에 실린 NPC 수치가 있으면 그것을, 없으면 해당 직업 단계의 전형적 수치를 **제안**으로 낸다.

| id | 이름 | 쓰이는 곳 | 비고 |
|---|---|---|---|
| `witch-hunter` | 마녀사냥꾼 | 제국 `mut-witchhunter` | 우두머리 1 |
| `witch-hunter-retainer` | 마녀사냥꾼의 수행원 | 같은 전투 | 2명 정도 나온다 |
| `swordmaster` | 호에스의 소드마스터 | 울쑤안 `mut-swordmaster` | 1~2명 |
| `karak-ranger` | 카라크 레인저 | 카라즈 (이후 추격 사건용) | 1~2명 |

형식 (한 항목):

```json
{
  "id": "witch-hunter", "name": "마녀사냥꾼", "faction": "humans",
  "m": 4, "stats": {"WS": 0, "BS": 0, "S": 0, "T": 0, "I": 0, "Ag": 0, "Dex": 0, "Int": 0, "WP": 0, "Fel": 0}, "maxWounds": 0,
  "armour": {"head": 0, "body": 0, "leftArm": 0, "rightArm": 0, "leftLeg": 0, "rightLeg": 0},
  "weapons": [{"name": "장검", "damage": 0, "group": "Basic", "reach": "Average", "qualities": {}},
              {"name": "권총", "damage": 0, "group": "Blackpowder", "ranged": true, "range": 20, "qualities": {"Reload": 1}}],
  "shield": 0,
  "skills": {"Melee (Basic)": 0, "Dodge": 0},
  "talents": {"Strike Mighty Blow": 1},
  "traits": {},
  "source": "책 이름 p쪽 / 제안"
}
```

- 무기 `damage`는 원문의 「+N」(근력 보너스를 더한 최종 피해) 그대로.
- 기술 · 재능은 4판 영어 이름. 특성은 이 이름 중에서만: `Afraid, Bestial, Bite, Breath, Champion, Construct, Daemonic, Distracting, Ethereal, Fear, Flight, Frenzy, Grim, Hatred, Horns, ImmunePsychology, Infected, Infestation, MagicResistance, Magical, Regenerate, Skittish, Spellcaster, Swarm, Tail, Terror, TzeentchFire, Undead, Unstable, Ward`.

## 3. 원서 대조 — 코어 돌연변이 표

지난번 결과물의 확인점이다.

- `core_mutations.json`: 지금 게임에 들어간 코어 4판 신체 · 정신 표 40행. WFRP 4판 코어 182~185쪽과 대조해 구간 · 이름 · 효과를 고쳐 돌려준다. 확인한 행은 `source`에 쪽수.
- 특히 **Shaky Morale(흔들리는 사기)** 의 굴림 구간. 지난번에는 외부 요약 한 곳의 51~65가 앞 행과 겹쳐서 다른 대조본의 61~65를 썼다.
- 코어 중대 노출의 성공 구간(실패 3점 · SL 0~1이면 2점 · SL 2~3이면 1점 · SL 4 이상 0점으로 넣었다)도 원문으로 확인되면 `verify.md`에 적는다.
- 원문을 볼 수 없으면 볼 수 없다고 적는다. 추측으로 채우지 않는다.

## 4. 그림 — 마녀사냥꾼 (전투 그림)

규격은 `art/SPRITE_SPEC.md` 0절(1024×1024, 투명 배경 · 안 되면 마젠타 #FF00FF, 오른쪽을 봄, 3/4 측면 전신, 그림자 · 배경 · 글자 없음, 고딕 다크 판타지 손그림).

| 폴더 | 유닛 | 모습 |
|---|---|---|
| `witch-hunter/` | 마녀사냥꾼 | 제국 남성, 챙 넓은 검은 모자, 긴 가죽 코트, 시그마 망치 · 혜성 문장, 한 손에 장검, 다른 손에 권총, 허리에 성수병과 사슬 |
| `witch-hunter-retainer/` | 수행원 (선택) | 거친 옷의 제국 남성, 횃불이나 곤봉, 목에 시그마 부적 |

파일: `idle.png` · `attack.png` · `hit.png` · `death.png`(필수). 첫 장을 만든 뒤 같은 대화에서 그 그림을 첨부해 나머지 포즈를 만든다(SPRITE_SPEC 0절의 영어 문구).

소드마스터 · 카라크 레인저는 직업 그림이 이미 있어 새로 그리지 않는다.

## 5. 그림 — 아직 못 받은 것

이미 보낸 지시문 그대로다. 아래 두 문서를 따른다.

- `art/GPT_ART_BRIEF_MISSING_UNITS.md`: 그림이 없어 회색 사각형으로 나오는 `dragon`(용) · `minotaur`(미노타우르스) · `doppelganger`(도플갱어) · `tourney-champion`(지난 대회의 챔피언).
- `art/GPT_ART_BRIEF_DRAGON_RIDER.md`: 용을 탄 드래곤 프린스 **남성**(`E5/`). 여성 판은 이미 받았다.

---

## 돌려주는 방법

한 zip 안에 일 번호별로: `1_mutation_react/`, `2_enemies/enemies.json`, `3_verify/`, `4_art/witch-hunter/`(…), `5_art/dragon/`(…), 그리고 맨 위에 `questions.md`. 그림이 오래 걸리면 1~3번만 먼저 보내도 된다.
