# 전투 그림 제작 규격 (GPT 작업용)

> **2026-12-08 변경: 도트·리깅을 쓰지 않습니다.** v55 리그의 화풍(굵은 검은 외곽선, 손으로 칠한 듯한 다크 판타지)으로
> **포즈마다 완성된 그림 1장**을 GPT에 받아 그대로 씁니다. 아래 0절이 현재 규격이고, 1~7절의 도트 규격은 예전 기록입니다.

## 0. 현재 규격 — 화풍 그림 (리깅 없음)

| 항목 | 내용 |
|---|---|
| 화풍 | v55 리그와 같은 그림체. 참고 그림 `docs/art/style/style-reference.png`를 **매번 첨부** |
| 시점 | 옆에서 약간 비스듬히 본 전신 (참고 그림과 같은 각도) |
| 방향 | **오른쪽을 보는 그림만.** 왼쪽은 게임이 뒤집습니다 |
| 배경 | 투명 PNG. 투명이 안 되면 단색 마젠타 `#FF00FF` |
| 캔버스 | 정사각형 1024×1024 (일반 크기). 대형 괴물도 같은 캔버스에 꽉 차게 — 크기 차이는 게임이 맞춥니다 |
| 구도 | 발바닥이 캔버스 아래쪽 5% 지점, 머리·무기 끝이 잘리지 않게, 캐릭터 1명만 |
| 금지 | 바닥 그림자, 배경, 글자, 테두리, 여러 포즈를 한 장에 |

### 포즈 (파일 이름)

| 파일 | 동작 | 필요한 유닛 |
|---|---|---|
| `idle.png` | 무기를 들고 선 대기 자세 | 전부 (필수, 이것만 있어도 게임에 나옴) |
| `attack.png` | 앞으로 내딛으며 휘두르거나 찌르는 순간 | 전부 |
| `hit.png` | 맞고 뒤로 젖혀지는 자세 | 전부 |
| `death.png` | 쓰러져 누운 자세 | 전부 |
| `cast.png` | 주문을 거는 자세 (손에 빛) | 시전자만 |
| `ranged.png` | 활·쇠뇌·총을 겨누는 자세 | 원거리 유닛만 |

### 프롬프트 템플릿

첫 장 (idle):

```
Use the attached image as the art style reference: thick black ink outlines, hand-painted
dark fantasy look, muted earthy colours, rough painterly texture, same side-on 3/4 view.
Draw ONE new character in exactly this style: [캐릭터 묘사].
Full body from head to feet, facing right, [포즈 묘사].
Transparent background, no ground shadow, no text, no border.
Square image, the feet near the bottom edge, nothing cut off.
```

두 번째 포즈부터 (같은 대화에서, 처음 만든 idle 그림을 첨부):

```
Same character as the attached image: identical outfit, colours, proportions and art style.
Now [포즈 묘사]. Facing right, full body, transparent background, no shadow, no text.
```

| 포즈 | 영어 문구 |
|---|---|
| idle | standing ready in a combat stance, weapon held |
| attack | lunging forward mid-strike, weapon swinging toward the right |
| hit | recoiling backward from a blow, flinching |
| death | collapsed lying on the ground, defeated |
| cast | casting a spell, one hand thrust forward glowing with magic |
| ranged | aiming the [bow / crossbow / handgun] to the right |

### 올리는 위치

```
art_src/<유닛 id>/idle.png, attack.png, hit.png, death.png ...
```

크기 조정·여백 자르기·발 위치 맞추기는 제가 합니다.

### 그 밖의 그림

| 종류 | 크기 | 파일 | 내용 |
|---|---|---|---|
| 아이콘 | 1024×1024 한 장에 3×3 격자로 9개 | `art_src/icons/<묶음>.png` | 자원·상태 아이콘. 칸마다 아이콘 하나, 투명 배경, 칸 사이 여백 넉넉히 — 잘라내기는 제가 합니다 |
| 타이틀 | 1536×1024 | `art_src/ui/title.png` | 시작 화면 그림. 가운데 위쪽은 제목 글자가 들어갈 자리로 비움 |
| 지도 | 1536×1024 | `art_src/ui/map.png` | 제국·울쑤안·카라즈 앙코르 세 지역이 보이는 옛 지도풍. 글자 없이 (지명은 게임이 씀) |
| 결말·대형 퀘스트 삽화 | 1536×1024 | `art_src/bg/ending-<이름>.png`, `major-<이름>.png` | 사건 배경과 같은 규칙 |
| 종이·틀 질감 | 1024×1024 | `art_src/ui/paper.png`, `frame.png` | 사건 글상자용 낡은 양피지 질감, 모서리 장식 틀 (가운데는 비움) |

아이콘 묶음 1 (자원): XP(빛나는 책), 골드(금화 더미), 인간 평판(제국 독수리 문장), 드워프 평판(드워프 망치·모루 문장), 엘프 평판(하이엘프 불사조 문장), Doom(금 간 해골 또는 여덟 갈래 별), 명성(월계관), 운명점(빛나는 별), 행운점(네잎 문양).

아이콘 묶음 2 (상태): 출혈, 기절, 넘어짐, 공황, 실명, 중독, 화상, 죽음의 문턱, 원한.

아이콘 프롬프트:

```
Use the attached image as the art style reference (thick black ink outlines, hand-painted
dark fantasy, muted colours). A 3x3 grid of nine game icons on a transparent background,
one per cell, centred, generous empty space between cells, no text, no frames:
[아이콘 9개를 순서대로 영어로].
```

### 배경 (전투·사건 공통)

| 항목 | 내용 |
|---|---|
| 크기 | **1536×1024 가로형 (3:2)** — GPT가 바로 내는 크기. 게임 화면(1280×848)과 비율이 같습니다 |
| 화풍 | 캐릭터와 같은 잉크 외곽선 + 손으로 칠한 다크 판타지. 참고 그림 첨부 |
| 공통 | 사람·괴물·글자·테두리 없음. 캐릭터보다 **어둡고 덜 세밀하게** (캐릭터가 도드라지도록) |

**전투 배경** (`battle-<이름>.png`)

- 지평선은 위에서 55~60% 높이.
- 아래 40%는 **평평하고 비어 있는 바닥**. 캐릭터 8명이 이 띠 위에 가로로 늘어섭니다.
- 바닥 위 가운데 띠(위에서 50~85%)에는 기둥·바위·나무 같은 큰 물체를 두지 않습니다. 양쪽 끝과 먼 배경에만.

**사건 배경** (`event-<이름>.png`)

- 화면 아래 3분의 1은 글상자가 덮습니다. 중요한 대상(건물, 제단 등)은 위쪽 가운데에.
- 전투 배경보다 이야기가 보이는 장면이어도 됩니다.

프롬프트 템플릿:

```
Use the attached image only as the art style reference: thick black ink outlines,
hand-painted dark fantasy look, muted earthy colours, rough painterly texture.
Paint a background scene with no characters: [장면 묘사].
Wide landscape image 1536x1024. [전투 배경이면 아래 문장 추가]
No people, no creatures, no text, no border. Darker and less detailed than the characters.
```

전투 배경에 추가할 문장:

```
Side view like a stage: the horizon at about 58% height, the lower 40% is open flat
ground where a row of fighters will stand, keep the middle of the ground clear of
pillars, rocks or trees; put scenery only at the far left, far right and in the distance.
```

올리는 위치: `art_src/bg/<파일 이름>.png`

---


## 1. 정해진 것

| 항목 | 내용 |
|---|---|
| 시점 | 탑다운 3/4 (위에서 비스듬히 내려다본 전신) |
| 포즈 | 동작마다 1장. 흔들림·돌진·검격 궤적·투사체·마법 효과는 게임에서 코드로 그립니다 |
| 방향 | **오른쪽을 보는 그림만** 먼저 만듭니다. 왼쪽은 게임이 자동으로 뒤집습니다. 위·아래 방향은 GPT로 시험해 본 뒤 정합니다 |
| 바닥 타일 | 32×32 |

## 2. 크기

캔버스는 "점유 칸 수 × 64px"입니다. 이 규칙이면 개요의 제안값(일반 64, 대형 128)과 맞습니다.

| 크기 분류 | 점유 칸 | 캔버스 |
|---|---|---|
| 일반 (Small·Average) | 1×1 | 64×64 |
| Large | 2×2 | 128×128 |
| Enormous | 3×3 | 192×192 |
| Monstrous | 4×4 | 256×256 |

같은 캔버스 안에서도 키 차이가 보이도록, 변환할 때 캐릭터 키를 따로 맞춥니다. 아래는 **제안값**이며 바꿔도 됩니다.

| 대상 | 캐릭터 키(px, 64 캔버스 기준) |
|---|---|
| 하이엘프·우드엘프 | 58 |
| 인간 · 오크 | 56 |
| 드워프 | 46 |
| 고블린 | 40 |
| 하플링 | 38 |

## 3. 포즈 목록과 파일 이름

| 파일 이름 | 동작 | 필요한 유닛 |
|---|---|---|
| `idle.png` | 무기를 든 대기 자세 | 전부 (필수) |
| `move.png` | 걷는 중간 동작 | 전부 (필수) |
| `melee.png` | 무기를 앞으로 휘두르는 순간 | 전부 (필수) |
| `hit.png` | 맞고 뒤로 젖혀지는 자세 | 전부 (필수) |
| `death.png` | 바닥에 쓰러진 자세 | 전부 (필수) |
| `ranged.png` | 활·쇠뇌·총을 겨누거나 던지는 자세 | 원거리 무기가 있는 유닛만 |
| `cast.png` | 양손을 들어 주문을 거는 자세 | 시전자만 |

포즈 그림이 없으면 게임은 `idle.png`로 대신 표시합니다. 그러니 `idle.png` 한 장만 있어도 전투에 나옵니다.

## 4. 올리는 위치

GPT 원본을 크기 그대로 아래 위치에 올려 주세요. 변환은 제가 합니다(`tools/pixelize.py`).

```
art_src/<유닛 id>/idle.png
art_src/<유닛 id>/melee.png
...
```

변환 결과는 `game/src/assets/sprites/<유닛 id>/<포즈>.png`에 들어가고, 게임이 자동으로 찾아 씁니다(파일이 없는 포즈는 `idle`로 대체).

## 5. GPT에 요청할 때 지킬 것

1. **배경은 단색 마젠타 `#FF00FF`.** 변환 도구가 이 색만 지웁니다. 흰 배경이면 흰 수염·흰 로브와 구분할 수 없어서 다리 사이 같은 틈의 배경이 남습니다.
2. 한 장에 캐릭터 1명, 포즈 1개만 그립니다.
3. 발끝까지 전신을 그리고, 머리·무기 끝이 잘리지 않게 합니다.
4. 오른쪽을 바라보게 합니다.
5. 바닥 그림자, 배경 소품, 글자, 테두리는 넣지 않습니다(그림자는 게임이 그립니다).
6. 같은 캐릭터의 포즈들은 **한 대화 안에서 이어서** 요청하고, 처음 만든 `idle`을 매번 첨부해 "이 캐릭터와 똑같은 옷·색·비율로"라고 덧붙입니다. 그래야 포즈끼리 일관성이 유지됩니다.

### 프롬프트 템플릿 (복사해서 [ ]만 바꾸기)

```
16-bit pixel art game sprite, [캐릭터 묘사],
full body from head to feet, 3/4 top-down view like a classic SNES RPG,
facing right, [포즈 묘사],
solid flat magenta background (#FF00FF), no ground shadow, no text, no border,
crisp hard pixel edges, limited palette, dark 1-pixel outline,
the character fills most of the image height
```

포즈 묘사:

| 포즈 | 영어 문구 |
|---|---|
| idle | standing ready in a combat stance, weapon held |
| move | mid-stride walking pose |
| melee | swinging the weapon forward, mid-swing |
| ranged | aiming the [bow / crossbow / handgun] forward |
| cast | both hands raised casting a spell, faintly glowing hands |
| hit | recoiling backward from a blow, flinching |
| death | collapsed lying on the ground, defeated |

두 번째 포즈부터는 템플릿 앞에 이렇게 덧붙입니다.

```
Same character as the attached image, identical outfit, colours and proportions.
```

## 6. 첫 묶음 (개요 1단계)

| 유닛 id | 내용 | 참고 일러스트 (`docs/art/`) | 필요한 포즈 |
|---|---|---|---|
| `human-swordsman` | 인간 검사 (병사 커리어, 한손검·가죽 흉갑) | `careers/96-soldier.webp`, `Human.webp` | 필수 5종 |
| `dwarf-warrior` | 드워프 전사 (도끼 병사) | `careers/dwarf-dwarf-soldier-axefighter.webp`, `Dwarf.webp` | 필수 5종 |
| `elf-mage` | 하이엘프 마법사 | `careers/elf-mage.webp`, `High-Elf.webp` | 필수 5종 + `cast` |
| `orc` | 오크 | `combatants/orc.webp` | 필수 5종 |
| `goblin` | 고블린 | `combatants/goblin.webp` | 필수 5종 |

GPT 도트가 오기 전까지는 위 참고 일러스트를 자동으로 줄인 임시 도트로 전투를 보여 줍니다.

## 7. 세력별 배색 (사용자 지정)

흑백 레퍼런스는 아래 기준으로 색을 정합니다. 기준 이미지는 `docs/art/web/user/`에 있습니다.

| 대상 | 기준 이미지 | 배색 |
|---|---|---|
| 고트렉 | `gotrek-miniature.jpg` (공식 미니어처) | 주황색 모히칸 머리와 땋은 수염, 맨살 상체(문신), 청회색 바지, 검은 부츠, 금빛 허리 갑주, 사슬 달린 팔찌, 금빛 룬 도끼 |
| 하이엘프 전부 | `high-elf-palette.jpg` | 흰색 로브·망토를 바탕으로 하늘색·푸른색 천, 은색 금속, 금색 장식(팔찌·띠), 붉은 보석 포인트 |
| 제국(인간) 전부 | `empire-palette.webp` | 붉은색·흰색 줄무늬 천과 소매, 은색 판금 흉갑·투구, 흰 깃털 장식, 갈색 가죽 |

GPT 프롬프트에 넣을 문구:

- 하이엘프: `white robes with sky-blue and deep blue cloth, silver armour, gold trim, small red gems`
- 제국: `Empire soldier colours: red and white striped puffed sleeves, polished steel breastplate and helmet, white plume, brown leather`
- 고트렉: `bright orange crested mohawk and long braided orange beard, bare tattooed torso, blue-grey trousers, black boots, gold armoured belt, chained wrist cuffs, golden rune axe`

## 8. 초상화 (모험단 화면·사건 화면)

전투 도트와 별개로, 캐릭터 얼굴을 보여 주는 일러스트입니다.

| 항목 | 내용 |
|---|---|
| 기본값 | 그 캐릭터 커리어의 일러스트(`docs/art/career-*.webp`). 없으면 종족 일러스트(`Human.webp`, `Dwarf.webp`, `High-Elf.webp`, `Wood-Elf.webp`, `Halfling.webp`) |
| 플레이어 일러스트 | 게임 안 모험단 화면에서 "초상화 바꾸기"로 이미지 파일을 넣습니다. 세이브에 함께 저장됩니다 |
| 비율 | 세로 3:4 (가로 3 : 세로 4) |
| 권장 크기 | 600×800 이상. 게임이 300×400으로 줄여 저장합니다 (세이브 크기 때문) |
| 형식 | PNG, JPG, WebP |
| 화풍 | 자유 (도트가 아니어도 됩니다). 상반신이 화면 가운데 오게 |

비율이 다르면 게임이 가운데를 기준으로 3:4로 잘라서 씁니다.

## 9. 캠페인에 필요한 그림 목록

그림이 없어도 게임은 돌아갑니다. 없는 동안은 아래 "임시"로 표시합니다.

### 적 전투 도트 (1~6절 규격 그대로)

| 유닛 id | 내용 | 크기 | 임시 |
|---|---|---|---|
| `cultist` | 카오스 교단원 (두건 쓴 인간) | 64 | 인간 리그 + 어두운 색 |
| `cult-noble` | 쾌락 컬트의 엘프 귀족 (가면, 화려한 옷, 가는 검) | 64 | 엘프 리그 + 보라색 |
| `chaos-warrior` | 카오스 워리어 (중갑, 뿔 투구) | 64 | 인간 리그 + 검은 판금 |
| `chaos-lord` | 카오스 로드 | 64 | 인간 리그 + 검은 판금 |
| `scion` | 마슬란의 후예 병사 | 64 | 엘프 리그 |
| `elf-lord` | 코티크 귀족 군주 | 64 | 엘프 리그 |
| `clanrat` | 스케이븐 클랜랫 | 64 (키 44) | 고블린 그림 |
| `queek` | 퀵 헤드테이커 | 64 (키 48) | 고블린 그림 |
| `skarsnik` | 스카스닉과 고블라 | 128 (고블라 포함) | 고블린 그림 |
| `daemonette` | 슬라네쉬의 데모넷 | 64 | 실루엣 |
| `bloodletter` · `plaguebearer` · `pink-horror` · `blue-horror` | 하급 악마 | 64 | 실루엣 |
| `keeper-of-secrets` | 키퍼 오브 시크릿 (느카리) | 192 | 드래곤 그림 |
| `bloodthirster` · `great-unclean-one` | 대악마 | 192 | 드래곤 그림 |
| `lord-of-change` | 로드 오브 체인지 | 256 | 드래곤 그림 |

### 사건 배경 (가로 640×360, 도트 또는 일러스트. 화풍은 하나로 통일)

| 이름 | 내용 |
|---|---|
| `empire-town` · `empire-forest` | 제국 마을 골목, 숲길 |
| `ulthuan-coast` · `ulthuan-court` | 울쑤안 해안 절벽, 귀족 저택 |
| `karaz-hall` · `karaz-gate` | 드워프 대전당, 무너진 관문 |
| `major-*` | 대형 퀘스트마다 1장 (퍼플핸드 저택, 노스카 해안, 가면무도회, 느카리, 팔봉산) |
| `ending-doom` · `ending-good` | 결말 |

### 전투 배경 (1600×900 안팎, 이미 있는 숲·해안·산·지하와 같은 화풍)

`battle-town` (제국 도시 골목), `battle-temple` (울쑤안 신전), `battle-hall` (카락 대전당)
