너는 워해머 판타지 TRPG(4판) 세계관의 게임 시나리오 작가다. 아래 게임에 들어갈 **지역별 메인 스토리 라인**과 **공용 사건**을 쓴다.
결과물은 게임에 그대로 넣을 JSON이다. 형식을 정확히 지켜라.

# 게임 요약

- 플레이어는 모험단(최대 4명)을 이끌고 제국력 2512년부터 최대 20년을 산다. 1턴 = 2개월, 매 턴 사건 하나.
- 지역은 제국, 울쑤안, 카라즈 앙코르. 시작 지역은 무작위이고, 가끔 다른 지역으로 이동할 기회가 온다.
- **메인 스토리**: 지역마다 순서가 정해진 큰 줄기. 메인 사건이 끝나면 1~2턴 동안 공용 사건이 나온 뒤 다음 메인 사건이 나온다.
- **공용 사건**: 메인 사건 사이를 채우는 짧은 사건 (여관, 길, 시장, 현상금, 부상자, 용병 제안 등).
- 플레이 시작 전에는 지역의 테마(컬트, 침공 등)를 알려 주지 않는다. 사건을 통해 조금씩 드러나야 한다.
- 자원: XP, 골드, 종족 평판 3개(인간·드워프·엘프, 음수면 원한), 파멸(Doom), 모험단 명성.

# 꼭 지킬 설계 원칙

1. **Doom은 거의 오르지 않는다.** 사회 질서가 무너질 정도의 행동(도시 전체에 오염된 식량 유통, 관리 암살로 혼란 유발 등)이나, **카오스 관련 사건을 막는 데 실패했을 때**(의식 저지 실패, 소환 방치, 침공 저지 실패)에만 오른다. 그 밖의 나쁜 짓은 Doom이 아니라 **종족 평판 하락**으로 대가를 치른다.
2. **이기적인 선택 = 당장 이득(골드·XP·장비) + 평판 하락**. **양심적인 선택 = 지금은 손해 + 평판 상승**, 그리고 나중에 그 평판과 기록으로 열리는 **보답 사건**이 있어 결국 더 큰 이득을 본다(늦게 크는 루트). 예: 드워프 그롬릴 갑옷을 돌려주면 나중에 드워프 평판이 높을 때 룬스미스가 무기에 룬을 새겨 준다.
3. 이기적인 선택에도 기록(flag)을 남겨 몇 년 뒤 **대가 사건**이 오게 할 수 있다.
4. 메인 스토리의 적은 **단계가 오를수록 강해진다**. 처음부터 악마나 대악마와 싸우지 않는다. 아래 "적 목록"의 강도 표를 따른다.
5. 마지막 메인 사건은 그 종족의 **대형 퀘스트**다. 해당 종족 평판 60 이상이어야 열린다. 대형 퀘스트에 성공하면 Doom이 내려간다(Doom이 내려가는 유일한 방법).
6. 모든 본문과 선택지는 한국어. 고유명사는 워해머 번역 관례를 따른다.

# 지역별 메인 스토리 (각 8~10개 메인 사건)

| 지역 | 줄기 | 대형 퀘스트 |
|---|---|---|
| 울쑤안 | 오염된 미르크 와인 발견 → 밀수꾼과 전투 → 와인 조사 중 중독되어 미쳐 날뛰는 쾌락 컬트 포섭 하이엘프 귀족 → 컬트 신도 집회 → 컬트를 이끄는 귀족 → 데모넷 소환 저지 → … | 쾌락 컬트 색출, 느카리 제거 |
| 제국 | 퍼플핸드(보라색 손) 음모를 차례로 파헤치는 1막, 노스카 침공을 막는 2막 | 퍼플핸드 척결, 노스카 침공 저지 |
| 카라즈 앙코르 | 무너진 관문과 고블린 → 스케이븐 굴 → … → 팔봉산 탈환(스케이븐과 그린스킨을 모두 상대) | 팔봉산 탈환 |

울쑤안 줄기는 사용자가 정한 앞부분을 그대로 쓰고 뒷부분을 이어서 짠다. 제국과 카라즈 앙코르는 위 방향으로 자유롭게 짠다.

# 형식 (JSON)

지역마다 아래 형식의 JSON 하나를 코드 블록으로 출력한다.

```json
{
  "region": "ulthuan",
  "events": [
    {
      "id": "ul-main-01",
      "kind": "main",
      "region": "ulthuan",
      "order": 1,
      "title": "사건 제목",
      "text": "본문 (3~6문장)",
      "bg": "event-ulthuan-court",
      "choices": [
        {
          "label": "선택지 문장",
          "align": "LG",
          "check": { "skill": "Perception", "diff": "average" },
          "ok":   { "text": "성공 결과 문장", "fx": { "flag": "mirk-clue", "rep": { "elf": 3 } } },
          "fail": { "text": "실패 결과 문장", "fx": { "fight": { "enemies": ["bandit", "bandit"], "label": "와인 밀수꾼",
                    "win": { "text": "이겼을 때", "fx": { "xp": 30 } },
                    "lose": { "text": "졌을 때", "fx": { "rep": { "elf": -3 } } } } } }
        }
      ]
    }
  ]
}
```

필드:

| 필드 | 뜻 |
|---|---|
| `kind` | `main` 메인 사건 · `major` 대형 퀘스트(마지막) · `common` 공용 · `payoff` 보답 사건 · `grudge` 대가·원한 사건 |
| `order` | 메인 사건 순서 (1부터). 메인과 대형 퀘스트에만 |
| `req` | 나올 조건 (선택). 예: `"flag:returned-gromril"`, `"rep:dwarf>=40"`, `["flag:a", "rep:elf>=20"]` |
| `bg` | 배경 이름 (아래 목록에서) |
| `align` | 선택지 성향. `L`질서 `C`혼돈 + `G`선 `E`악 (예: `"LG"`, `"CE"`, `"E"`). 없어도 됨 |
| `check` | 판정 (선택). `skill`(아래 목록) 또는 `stat`(WS, BS, S, T, I, Ag, Dex, Int, WP, Fel), `diff`: very-easy, easy, average, challenging, difficult, hard, very-hard. 판정이 있으면 `fail`도 반드시 쓴다 |
| `fx` | 결과. `xp`, `gold`, `rep: {"human"|"dwarf"|"elf": 수}`, `doom`(원칙 1의 경우에만), `fame`, `flag`(기록), `fight`, `gear`(장비), `rune`(룬), `magicItem`(마법 물품) |
| `fight` | `enemies`: 적 id 1~4개, `label`: 전투 이름, `background`: 전투 배경(선택), `ally`: "human"/"dwarf"/"elf"(그 종족을 도와 싸우면 이긴 뒤 그 종족 용병이 합류를 제안), `win`/`lose`: 결과 |

수치 기준: 평판 ±2~5(작은 일) ±8~15(큰 일), XP 20~60(대형 퀘스트 100~300), 골드 5~40(이기적 선택은 더 크게), Doom +3~10(카오스 저지 실패), 대형 퀘스트 성공 Doom -15~-20.
선택지 결과를 미리 알려 주는 표시는 게임이 자동으로 만든다. 본문에 수치를 쓰지 않는다.

판정용 기술(skill): Perception 지각, Intuition 직감, Charm 매력, Gossip 소문, Haggle 흥정, Intimidate 위협, Leadership 지휘, Heal 치료, Lore (Local) 지식(지역), Stealth (Urban) 은신(도시), Track 추적, Evaluate 감정, Cool 침착, Endurance 인내, Climb 등반, Sail 항해.

# 적 목록 (id · 이름 · 강도)

시작 모험단 4명 기준 강도. **메인 1~3단계는 초반, 4~6은 중반, 7 이후와 대형 퀘스트는 후반** 적을 쓴다.

| 강도 | 적 id (이름) |
|---|---|
| 초반 (쉬움) | bandit 산적 · thug 폭력배 · cultist 카오스 교단원 · cult-acolyte 쾌락 컬트 신도 · goblin 고블린 · goblin-swarm 고블린 무리 · skaven-warrior 스케이븐 전사 · clanrat 클랜랫 · ph-cultist 보라색 손 사교도 · doppelganger 도플갱어 · human 인간(경비·병사) · elf 엘프 |
| 중반 | cult-noble 쾌락 컬트 귀족 · norse-raider 노스카 약탈자 · orc 오크 · clanrat-swarm 클랜랫 무리 · cultist-swarm 교단원 무리 · human-swarm 인간 무리 · scion 마슬란의 후예 · stormvermin 스톰버민 · pit-fighter 투기장 투사 · ph-magus 보라색 손 마구스 · dwarf 드워프 |
| 후반 | chaos-warrior 카오스 워리어 · black-orc 블랙오크 · orc-swarm 오크 무리 · scion-sentinel 마슬란 초병 · elf-lord 코티크 귀족 군주 · daemonette 데모넷 · bloodletter 블러드레터 · plaguebearer 플레이그베어러 · pink-horror 핑크 호러 · tzeentch-lesser 젠취 하급 악마 · minotaur 미노타우르 |
| 보스 | chaos-lord 카오스 로드 · queek 퀵 헤드테이커 · skarsnik 스카스닉과 고블라 · keeper-of-secrets 키퍼 오브 시크릿(느카리) · bloodthirster · great-unclean-one · lord-of-change |

목록에 없는 적이 꼭 필요하면 JSON과 별도로 "추가 필요 적" 표(이름, 모습, 강도, 참고할 원서 쪽수)를 붙인다. 게임에서는 가장 비슷한 적으로 먼저 대신 쓴다.

# 배경 목록 (bg, background)

사건: event-empire-town, event-empire-forest, event-empire-inn, event-ulthuan-coast, event-ulthuan-court, event-karaz-hall, event-karaz-gate, event-road, event-market, major-purple-hand, major-norsca, major-masquerade, major-nkari, major-eight-peaks
전투: battle-forest, battle-town, battle-coast, battle-temple, battle-hall

# 함께 써 줄 것

1. 지역별 메인 스토리 JSON 3개 (울쑤안 → 제국 → 카라즈 앙코르 순서로, 한 번에 하나씩).
2. 공용 사건 JSON 1개: 20~30개. 지역 무관(`"region": "any"`)과 지역 전용을 섞는다. 이기적/양심적 선택이 있는 것을 절반 이상.
3. 보답·대가 사건 JSON 1개: 메인과 공용 사건의 기록(flag)과 연결된 것 10개 이상 (그롬릴 갑옷 예시처럼).
4. 각 JSON 앞에 그 줄기의 요약(단계별 한 줄)을 표로 붙인다. 내가 검토한 뒤 고쳐 달라고 할 수 있다.

준비됐으면 울쑤안 메인 스토리부터 시작해라.
