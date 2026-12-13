# GPT 그림 요청: 흐룽길 결사단 — 드워프 레인저 · 룬로드 (전투 그림) · 2026-12-13

니오 개인 사건 3막 「피로 쓰는 맹세」의 적이다. 지금은 그림이 없어서 일반 드워프 단원 그림(레인저는 D2, 룬로드는 D3)을 대신 쓴다.
받은 그림은 폴더 이름(= 유닛 id)째로 Claude에게 올리면 `tools/import_art.py`로 `game/src/assets/sprites/<id>/`에 넣는다.

| 유닛 id | 누구 | 전투에서 | 필요한 포즈 |
|---|---|---|---|
| `hrungil-ranger` | 흐룽길 결사단 레인저 | 한 무리에 같은 그림 3명이 겹쳐 서고, 무리 셋이 나온다(모두 9명) | idle, melee, ranged, hit, death |
| `dwarf-runelord` | 흐룽길 결사단 룬로드 | 1명, 무리 뒤 4열 | idle, melee, hit, death, (있으면 cast) |

## 핵심 두 가지
1. **그림체**: 게임에 이미 있는 전투 그림과 **똑같은 그림체**로 그린다. 말로만 설명하면 GPT가 실사나 유화로 그려 버리므로, 기존 그림을 **이미지로 첨부**한다.
2. **생김새**: 첨부하는 그림은 플레이어 쪽 일반 드워프 단원 그림이다. 지금 이 적들이 그 그림을 빌려 쓰고 있어서, 아군과 적이 똑같이 보인다. 그래서 **그림체만 빌리고**, 옷·얼굴·수염·무기는 아래 설명대로 **새로 만든다**.

## 첨부할 그림 (이 저장소 `docs/art-requests/refs/`)
- `style_reference.png`: 그림체 견본(일반 단원 8명)
- `pose_reference.png`: 포즈 견본(한 사람의 대기·근접·사격·피격·쓰러짐, 실제 크기 비율 그대로)

## 진행 순서 (유닛마다 새 GPT 대화)
한 대화에 둘을 그리면 생김새가 섞이므로, **유닛마다 새 대화**를 연다.

1. `style_reference.png`와 `pose_reference.png`를 첨부하고, 아래 **[A] 공통 지시**와 그 유닛의 **[B] 설명** 한 칸을 함께 붙여 넣는다. 끝에 `먼저 idle 한 장만`이라고 적는다.
2. idle이 마음에 들 때까지 고친다(아래 [C]). **idle이 이 유닛의 기준 그림**이 된다.
3. 같은 대화에서 차례로 부탁한다: `같은 인물로 melee` → `hit` → `death` → (레인저) `ranged` / (룬로드, 있으면) `cast`
4. 파일 이름대로 저장해서 폴더째 보낸다: `hrungil-ranger/idle.png` …, `dwarf-runelord/idle.png` …

---

### [A] 공통 지시 (복사해서 붙여 넣기)

첨부한 그림들은 내 게임에 이미 들어 있는 **아군 일반 단원** 그림이다. 이제 같은 그림체로 **적 유닛** 전투 그림을 그려 줘.

**그림체: 첨부 그림과 똑같이**
- 2D 게임 캐릭터 일러스트. 굵고 진한 검은 외곽선, 면을 2~3단계로 나눈 단순한 셀 명암에 약간 거친 질감, 탁하고 차분한 색.
- 얼굴은 첨부 그림처럼 단순하고 단정하게(큰 눈 없음).
- 드워프 비율도 첨부 그림과 같다. 키가 인간의 4/5쯤, 땅딸막하고 어깨가 넓고 팔다리가 굵다.
- **쓰지 말 것**: 실사, 사진풍, 사실적인 유화·디지털 페인팅, 부드러운 그라데이션, 피부 결·잔주름, 사실적인 조명과 반사광, 3D 렌더, 애니메이션·웹툰·치비풍.
- (영어) flat 2D game character art in exactly the same style as the attached sprites: bold thick black ink outlines, flat cel shading with 2-3 tone steps and light grain, muted palette, simplified clean faces. NOT photorealistic, NOT a realistic painting, no soft gradients, no skin texture, no 3D, no anime.

**생김새: 첨부 그림과 다르게**
- 첨부 그림은 그림체 견본일 뿐이다. 그 드워프들의 옷, 얼굴, 수염 색·모양, 투구, 무기, 색 조합을 **따라 하지 않는다**.
- 이 둘은 **적**이다. 아군 드워프와 한눈에 구별되게, 결사단 공통 표식을 단다: **검붉은(진홍빛 도는 암적색) 천**과 **가슴이나 망토 고정쇠에 달린 쇠 인장(모루 위에 사슬로 묶인 룬 하나)**.

**전투 그림 규격**
- 1024×1024, 투명 배경(안 되면 단색 마젠타 #FF00FF, 흰 배경 금지). 그림자·바닥·배경 없음.
- 1명 전신. 오른쪽을 바라보는 3/4 측면. 발바닥이 아래 가장자리에서 약 5% 위.
- 서 있는 포즈에서 키가 그림 높이의 약 85%. 모든 포즈에서 사람 크기(축척)가 같다(pose_reference처럼).
- 포즈(pose_reference 참고)
  - idle: 무기를 들고 대기
  - melee: 앞으로 크게 내딛으며 근접 공격
  - ranged: 원거리 무기를 앞으로 겨눔 — 설명에 있을 때만
  - hit: 맞고 뒤로 젖혀짐
  - death: 바닥에 엎어져 쓰러짐
  - cast: 룬 무기를 높이 들어 룬이 빛남 — 설명에 있을 때만
- 두 번째 포즈부터는 첫 그림(idle)과 얼굴·수염·옷·색·무기를 완전히 똑같이 유지한다.
- 글자·서명·워터마크·테두리 없음.

---

### [B] 유닛 설명 (그 유닛 칸 하나만 붙여 넣기)

**흐룽길 결사단 레인저 · hrungil-ranger** (드워프 남성, 무허가 룬스미스를 쫓는 추적자)
- 얼굴·수염: 짙은 회갈색 수염을 짧게 두 갈래로 땋아 끝에 쇠고리. 매서운 눈매. 얼굴 아래쪽을 검붉은 천으로 반쯤 가림.
- 머리: 회녹색 두건을 깊이 쓰고, 그 아래 낡은 쇠 모자.
- 옷: 회녹색 여행용 망토(밑단이 해지고 흙 묻음), 그 안에 짧은 사슬 셔츠와 가죽 조끼, 검붉은 허리띠. 무릎까지 오는 무거운 장화. 결사단 쇠 인장을 망토 고정쇠로.
- 소품: 허리에 볼트 통, 등에 말아 묶은 담요.
- 무기: 드워프 쇠뇌(근접 때는 허리의 한손 도끼). 포즈: idle melee ranged hit death
- 주의: 같은 그림 3장이 겹쳐 무리로 보이므로, 무기와 망토가 몸 밖으로 너무 넓게 퍼지지 않게.
- (영어 요약) a stocky Dwarf ranger-hunter of a secretive order: deep grey-green hood over an old iron cap, a dark crimson cloth mask over the lower face, a short twin-braided grey-brown beard with iron rings, a frayed grey-green travelling cloak, short mail shirt and leather jerkin, dark crimson belt, heavy boots, an iron seal (a rune chained onto an anvil) as cloak clasp, a quiver of bolts; a heavy dwarf crossbow, a one-handed axe at the belt.

**흐룽길 결사단 룬로드 · dwarf-runelord** (드워프 남성 노인, 결사단을 이끄는 룬로드)
- 얼굴·수염: 아주 늙은 얼굴, 짙은 눈썹. **바닥에 닿을 듯 긴 흰 수염**을 여러 갈래로 땋아 금 고리와 쇠 룬 장식을 끼움.
- 머리: 앞이마가 벗겨지고 뒤로 흰 머리. 투구는 쓰지 않음.
- 갑옷: 어두운 은빛 그롬릴 판금(어깨·가슴·팔), 판마다 얕게 새긴 룬. 그 위에 검붉은 긴 망토와 허리까지 오는 검붉은 겉옷. 결사단 쇠 인장을 가슴에 크게.
- 무기: **룬 망치**(손잡이가 긴 한손 망치, 머리에 룬이 새겨져 희미한 푸른 빛). 다른 손에는 룬이 새겨진 쇠 지팡이를 짚음.
- 포즈: idle melee hit death, 있으면 cast(망치를 높이 들고 룬이 밝게 빛남, 빛은 무기 주변에만 작게)
- (영어 요약) a very old Dwarf Runelord leading a secretive order: a floor-long white beard in many braids with gold rings and small iron rune charms, bald crown with white hair at the back, no helmet, dark silver gromril plate on shoulders, chest and arms with faint carved runes, a long dark crimson cloak and tabard, a large iron seal (a rune chained onto an anvil) on the chest; a long-hafted rune hammer whose head glows faint blue, an iron rune staff in the other hand.

---

### [C] 고칠 때 쓰는 말
- 실사·유화처럼 나왔을 때: `첨부 그림과 똑같은 2D 셀 명암 그림체로 다시. 외곽선을 더 굵게, 명암은 2~3단계, 사실적인 질감 없이.`
- 아군 그림과 비슷하게 나왔을 때: `첨부 그림의 옷과 수염을 따라 하지 마. 위 설명의 두건·검붉은 천·쇠 인장으로 다시.`
- 키·크기가 들쭉날쭉할 때: `idle과 같은 크기로. 서 있으면 키가 그림 높이의 85%, 발바닥은 아래에서 5% 위.`
- 포즈가 바뀌며 인물이 달라졌을 때: `idle 그림과 완전히 같은 인물로. 수염 모양, 옷, 색, 무기를 그대로.`
