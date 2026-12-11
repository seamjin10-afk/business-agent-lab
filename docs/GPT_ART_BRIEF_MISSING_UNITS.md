# GPT에게 보낼 그림 지시문 — 그림이 없어 회색 사각형으로 나오는 적 4종 (전투 그림)

아래 적들은 전투에서 그림이 없어 회색 사각형으로 나온다(2026-12-10 점검). 유닛마다 아래 블록을 GPT에게 붙여 넣어 포즈별 그림을 받는다.
받은 그림은 폴더 이름(= 유닛 id)째로 Claude에게 올리면 `tools/import_art.py`로 `game/src/assets/sprites/<id>/`에 넣는다.

## 공통 규격 (`docs/SPRITE_SPEC.md` 0절과 같음)

- 화풍: 고딕 다크 판타지 손그림(다키스트 던전 느낌), 굵고 거친 검은 외곽선, 칠한 질감, 가라앉은 흙빛 색.
- 시점: 옆에서 약간 비스듬히 본 3/4 측면 전신. **오른쪽을 보는 그림만**(왼쪽은 게임이 뒤집는다).
- 배경: 투명 PNG. 안 되면 단색 마젠타 `#FF00FF`(흰 배경 금지).
- 캔버스: 정사각형 1024×1024. 큰 괴물도 같은 캔버스에 꽉 차게(크기 차이는 게임이 맞춘다).
- 구도: 발바닥이 캔버스 아래쪽 5% 지점, 머리 · 무기 · 날개 · 꼬리 끝이 잘리지 않게, 한 장에 한 유닛 한 포즈.
- 금지: 바닥 그림자, 배경, 글자, 테두리, 여러 포즈를 한 장에.
- 첫 장(`idle.png`)을 만든 뒤, 같은 대화에서 그 그림을 첨부하고 나머지 포즈를 만든다:

```
Same creature as the attached image: identical body, colours, proportions and art style.
Now [포즈 문구]. Facing right, whole body visible, transparent background, no shadow, no text.
```

| 파일 | 포즈 | 필수 |
|---|---|---|
| `idle.png` | 대기 자세 | 필수 (이것만 있어도 게임에 나옴) |
| `attack.png` | 오른쪽으로 공격하는 순간 | 필수 |
| `hit.png` | 맞고 뒤로 젖혀짐 | 필수 |
| `death.png` | 쓰러져 누움 | 필수 |

---

## 1. `dragon` — 용 (「용의 산」 길들이기 전투, 거대)

정예 용(`dragon-elite`, 칼레도르의 정예 용)도 이 그림을 같이 쓴다. 따로 그리고 싶으면 6절 참고.

```
Dark gothic hand-painted 2D game art in the spirit of Darkest Dungeon: heavy rough black ink
outlines, painterly texture, muted earthy colours, side-on 3/4 view, realistic proportions.
Draw ONE creature in exactly this style: a huge ancient wild dragon of the mountains of Caledor,
with no rider and no saddle. Deep crimson and bronze scales, a horned head with a long jaw,
great leathery wings, a long neck and a long tail, powerful clawed legs, old scars on its hide.
The whole dragon from wing tips to tail tip, nothing cut off, facing right, standing on all
fours with wings half spread, head raised, smoke curling from its nostrils.
Transparent background, no ground shadow, no text, no border.
Square image, the dragon's feet near the bottom edge.
```

| 포즈 | 영어 문구 |
|---|---|
| attack | the dragon lunges forward slashing with its foreclaws, jaws open, to the right |
| hit | the dragon recoils backward from a blow, wings flinching, head pulled back |
| death | the dragon collapsed lying on the ground, wings sprawled, eyes closed |
| breath (`cast.png`, 있으면 좋음) | the dragon breathes a great gout of fire to the right, the flames inside the image |

## 2. `minotaur` — 미노타우르스 (가름의 개인 퀘스트 「이 적 앞에서」, 대형)

```
Dark gothic hand-painted 2D game art in the spirit of Darkest Dungeon: heavy rough black ink
outlines, painterly texture, muted earthy colours, side-on 3/4 view, realistic proportions.
Draw ONE creature in exactly this style: a Minotaur of the Warhammer Old World, a towering
bull-headed beast of Chaos — massive bull head with long curved horns, matted dark brown hide,
a hugely muscled hunched man-like torso, hoofed legs, crude iron bands and a loincloth of
hides, wielding a heavy spiked club in both hands. Red eyes, foam at the mouth, brutal and feral.
Full body from horns to hooves, facing right, standing in a crouched aggressive stance with the
club held ready.
Transparent background, no ground shadow, no text, no border.
Square image, the hooves near the bottom edge, nothing cut off.
```

| 포즈 | 영어 문구 |
|---|---|
| attack | the minotaur swings the spiked club down in a huge overhead blow to the right, head lowered to gore |
| hit | the minotaur recoils backward from a blow, bellowing |
| death | the minotaur collapsed lying on the ground, the club fallen beside it |

## 3. `doppelganger` — 도플갱어 (제국 본편 e13 「두 명의 백작」, 보통 크기)

백작으로 변장한 변신 괴물. 무기는 발톱이다.

```
Dark gothic hand-painted 2D game art in the spirit of Darkest Dungeon: heavy rough black ink
outlines, painterly texture, muted earthy colours, side-on 3/4 view, realistic heroic proportions.
Draw ONE character in exactly this style: a Doppelganger disguised as an Imperial Count —
a middle-aged nobleman in rich Empire finery (slashed doublet and puffed sleeves in deep blue and
gold, a fur-trimmed cloak, a chain of office), but the disguise is failing: his face is subtly
wrong and half-melting, the eyes too dark, and his hands have stretched into long grey clawed
fingers. Uncanny and unsettling, not a zombie.
Full body from head to feet, facing right, standing hunched with the clawed hands raised.
Transparent background, no ground shadow, no text, no border.
Square image, the feet near the bottom edge, nothing cut off.
```

| 포즈 | 영어 문구 |
|---|---|
| attack | lunging forward slashing with the long claws to the right, the face splitting into a snarl |
| hit | recoiling backward from a blow, the disguise flickering |
| death | collapsed lying on the ground, the noble's face melted into a grey blank shape |

## 4. `tourney-champion` — 지난 대회의 챔피언 (「황제의 검술대회」, 보통 크기)

말을 타지 않은 검술 시합 챔피언. 무기는 결투용 장검이다.

```
Dark gothic hand-painted 2D game art in the spirit of Darkest Dungeon: heavy rough black ink
outlines, painterly texture, muted earthy colours, side-on 3/4 view, realistic heroic proportions.
Draw ONE character in exactly this style: the reigning champion of the Emperor's sword
tournament in Altdorf — a proud human swordsman on foot in fine fencing clothes: a padded
quilted doublet in red and white Imperial colours, a half-cape, a light gorget, tall boots, a
plumed hat, a tournament ribbon on his arm, wielding a long duelling sword (a slim longsword)
in a classic guard. Confident, scarred, a showman.
Full body from head to feet, facing right, standing in a fencing guard.
Transparent background, no ground shadow, no text, no border.
Square image, the feet near the bottom edge, nothing cut off.
```

| 포즈 | 영어 문구 |
|---|---|
| attack | lunging forward in a long fencing thrust to the right |
| hit | recoiling backward from a blow, off balance |
| death | collapsed lying on the ground, the sword fallen beside him |

---

## 5. 올릴 때

폴더 이름을 유닛 id로: `dragon/`, `minotaur/`, `doppelganger/`, `tourney-champion/` 안에 `idle.png attack.png hit.png death.png`(용은 `cast.png`까지). 묶어서 zip으로 올리면 된다.

## 6. (선택) 정예 용을 따로

`dragon-elite/` 폴더로 같은 포즈를 받는다. 1절 문구에서 다음만 바꾼다: `an even larger, older Elite dragon — black and gold scales, a crown of horns, glowing amber eyes, ragged battle-worn wings`.

## 참고: 아직 받지 않은 그림

- 남성 용기수(용을 탄 남성 드래곤 프린스): `docs/GPT_ART_BRIEF_DRAGON_RIDER.md` (지금은 여성만 E5-f가 있다).
