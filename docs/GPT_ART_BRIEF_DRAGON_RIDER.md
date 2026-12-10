# GPT에게 보낼 그림 지시문 — 용을 탄 드래곤 프린스 (전투 그림)

용을 길들인 드래곤 프린스(용기수 · 용의 주인)는 지금 전투에서 말 탄 하이엘프 기사 그림(E4)으로 나온다. 용을 탄 그림이 없기 때문이다.
아래 블록을 GPT에게 붙여 넣어 포즈별 그림을 받는다. 받은 그림은 Claude에게 올리면 `game/src/assets/sprites/E5/`에 넣고,
전투에서 용을 탄 단원이 이 그림을 쓰게 한다(`battle/sprites.ts allyArt`, 크기는 거대 · Enormous).

규격은 `docs/SPRITE_SPEC.md` 0절과 같다: 1024×1024, 투명 배경(안 되면 단색 마젠타 #FF00FF, 흰 배경 금지), 오른쪽을 봄, 3/4 측면,
용과 기수가 함께 전신이 다 보이게, 바닥 그림자 · 배경 · 글자 없음, 포즈마다 한 장.

| 파일 | 포즈 | 필수 |
|---|---|---|
| `idle.png` | 용이 네 발로 서서 날개를 반쯤 펴고, 기수는 창을 세워 듦 | 필수 (이것만 있어도 게임에 나옴) |
| `attack.png` | 용이 앞으로 덮치며 발톱을 휘두르고, 기수는 창을 앞으로 내지름 | 필수 |
| `hit.png` | 용이 맞고 몸을 뒤로 젖히며 날개를 움츠림 | 필수 |
| `death.png` | 용이 쓰러져 누움, 기수도 안장에서 떨어져 옆에 쓰러짐 | 필수 |
| `breath.png` | 용이 오른쪽으로 불을 뿜음 (불꽃은 캔버스 안에) | 있으면 좋음 |

```
Dark gothic hand-painted 2D game art in the spirit of Darkest Dungeon: heavy rough black ink
outlines, painterly texture, muted earthy colours, side-on 3/4 view, realistic heroic proportions.
Draw ONE new unit in exactly this style: a High Elf Dragon Prince of Caledor riding a great dragon.
The rider: tall and slender High Elf noble knight in ornate gilded dragon armour (overlapping
scale and plate with dragon motifs), a tall crested helm with a dragon-wing crest, a long lance
and a kite shield bearing a dragon device, a flowing cloak. The dragon: a huge, ancient, noble
dragon with deep red and bronze scales, great leathery wings, a long neck and tail, a saddle and
harness of gold.
Show the dragon and rider together, whole bodies from wing tips to tail and claws, nothing cut off,
facing right, the dragon standing on all fours with wings half spread, the rider holding the
lance upright.
Transparent background, no ground shadow, no text, no border.
Square image, the dragon's feet near the bottom edge.
```

두 번째 포즈부터 (같은 대화에서, 처음 만든 idle 그림을 첨부):

```
Same dragon and rider as the attached image: identical armour, colours, proportions and art style.
Now [포즈 문구]. Facing right, whole bodies visible, transparent background, no shadow, no text.
```

| 포즈 | 영어 문구 |
|---|---|
| attack | the dragon lunges forward slashing with its foreclaws while the rider thrusts the lance forward to the right |
| hit | the dragon recoils backward from a blow, wings flinching, the rider braced in the saddle |
| death | the dragon collapsed lying on the ground, wings sprawled, the rider fallen from the saddle beside it |
| breath | the dragon breathes a great gout of fire to the right, the flames inside the image, the rider leaning forward |
