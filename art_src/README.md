# GPT 그림 원본 넣는 곳

`docs/GPT_ART_BRIEF.md`의 번호로 폴더를 만들고 포즈 이름으로 저장합니다.

```
art_src/H1/idle.png  attack.png  hit.png  death.png
art_src/B2/idle.png  ...
art_src/bg/battle-forest.png  event-empire-town.png ...
art_src/ui/title.png  map.png ...
```

그다음 `python3 tools/import_art.py` (특정 번호만: `python3 tools/import_art.py H1 B2`).
배경 제거(투명 또는 마젠타), 여백 자르기, 포즈끼리 같은 배율 맞추기를 하고 `game/src/assets/`에 넣습니다.
그림이 들어온 캐릭터는 게임에서 리그 대신 그림으로 나옵니다.
