"""The campaign's three-tier weapons and armour (user 2026-12-14): weapons deal Strength Bonus + 4 / 6 / 8, two melee
weapons a tier in each region's own style (qualities kept), one ranged weapon a tier, shields 1 / 2 / 3; armour by
location (head, body, arms, legs) at AP 0 / 1 / 2. Only gromril (the forge, after Eight Peaks) is AP 3 — the catalogue's
gromril pieces stay as they are. The shop sells its region's set; the forge makes all three. Firearms stay at the
workshop. Writes src/campaign/data/items-tiered.json."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = "캠페인 3단계 무기·방어구 (사용자 2026-12-14)"
ZONE = {"empire": [], "karaz": ["드워프"], "ulthuan": ["엘프"]}
WPRICE = {4: 5, 6: 40, 8: 200}
SPRICE = {1: 3, 2: 20, 3: 100}
APRICE = {0: 1, 1: 8, 2: 50}

# (tier, name, english, group, reach, qualities, two-handed)
MELEE = {
    "empire": [
        (4, "장검", "Longsword", "BASIC", "Average", "-", False),
        (4, "보병 창", "Infantry Spear", "POLEARM", "Very Long", "Impale", True),
        (6, "지그마르 전투망치", "Sigmarite Warhammer", "BASIC", "Average", "Pummel", False),
        (6, "할버드", "Halberd", "POLEARM", "Long", "Hack, Impale", True),
        (8, "츠바이핸더", "Zweihander", "TWO-HANDED", "Long", "Hack, Damaging", True),
        (8, "기사 철퇴", "Knight's Mace", "BASIC", "Average", "Impact", False),
    ],
    "karaz": [
        (4, "드워프 도끼", "Dwarf Axe", "BASIC", "Average", "Hack", False),
        (4, "드워프 곡괭이", "Dwarf Pick", "BASIC", "Average", "Impale", False),
        (6, "드워프 워해머", "Dwarf Warhammer", "BASIC", "Average", "Pummel", False),
        (6, "드워프 대형도끼", "Dwarf Greataxe", "TWO-HANDED", "Long", "Hack, Impact", True),
        (8, "드워프 대형망치", "Dwarf Great Hammer", "TWO-HANDED", "Average", "Pummel, Damaging", True),
        (8, "아이언브레이커 도끼", "Ironbreaker Axe", "BASIC", "Average", "Hack, Damaging", False),
    ],
    "ulthuan": [
        (4, "하이엘프 검", "High Elf Sword", "BASIC", "Average", "Fast", False),
        (4, "하이엘프 창", "High Elf Spear", "POLEARM", "Very Long", "Impale", False),
        (6, "시 가드 창", "Sea Guard Spear", "POLEARM", "Very Long", "Impale, Defensive", True),
        (6, "하이엘프 할버드", "High Elf Halberd", "POLEARM", "Long", "Hack, Impale", True),
        (8, "소드마스터 대검", "Swordmaster Greatsword", "TWO-HANDED", "Long", "Fast, Damaging", True),
        (8, "화이트 라이언 대형 도끼", "White Lion Greataxe", "TWO-HANDED", "Long", "Hack, Damaging", True),
    ],
}
# (tier, name, english, group, range, qualities)
RANGED = {
    "empire": [(4, "투석구", "Sling", "SLING", 60, "-"), (6, "활", "Bow", "BOW", 50, "-"), (8, "중석궁", "Heavy Crossbow", "CROSSBOW", 60, "Reload 1, Precise")],
    "karaz": [(4, "드워프 투척 도끼", "Dwarf Throwing Axe", "THROWING", 20, "-"), (6, "드워프 석궁", "Dwarf Crossbow", "CROSSBOW", 60, "Reload 1"),
              (8, "드워프 중석궁", "Dwarf Heavy Crossbow", "CROSSBOW", 80, "Reload 1, Precise")],
    "ulthuan": [(4, "단궁", "Shortbow", "BOW", 40, "-"), (6, "엘프 장궁", "Elf Longbow", "BOW", 60, "-"), (8, "시 가드 장궁", "Sea Guard Longbow", "BOW", 70, "Precise")],
}
SHIELDS = {
    "empire": ["버클러", "방패", "기사 대형 방패"],
    "karaz": ["드워프 원형 방패", "드워프 방패", "아이언브레이커 방패"],
    "ulthuan": ["하이엘프 원형 방패", "하이엘프 방패", "시 가드 대형 방패"],
}
PARTS = ["head", "body", "arms", "legs"]
LOC = {"head": "Head", "body": "Body", "arms": "Arms", "legs": "Legs"}
# per region and AP: (sub-category, english stem, qualities, names for head/body/arms/legs)
ARMOUR = {
    "empire": {0: ("의복", "Cloth", "", ["천 두건", "누비 상의", "천 소매", "바지"]),
               1: ("가죽", "Leather", "", ["가죽 모자", "가죽 흉갑", "가죽 팔보호구", "가죽 각반"]),
               2: ("플레이트", "Plate", "Impenetrable, Weakpoints", ["투구", "흉갑", "완갑", "판금 각반"])},
    "karaz": {0: ("의복", "Cloth", "", ["털모자", "작업복", "작업 소매", "작업 바지"]),
              1: ("가죽", "Leather", "", ["가죽 투구", "가죽 조끼", "가죽 팔보호구", "가죽 각반"]),
              2: ("메일", "Mail", "Flexible", ["드워프 사슬 두건", "사슬 갑옷", "사슬 소매", "사슬 각반"])},
    "ulthuan": {0: ("의복", "Silk", "", ["비단 머리띠", "비단 겉옷", "비단 소매", "비단 바지"]),
                1: ("가죽", "Leather", "", ["엘프 가죽 두건", "엘프 가죽 흉갑", "엘프 가죽 팔보호구", "엘프 가죽 각반"]),
                2: ("플레이트/이실마르", "Ithilmar Plate", "Fine 1", ["이실마르 투구", "이실마르 흉갑", "이실마르 완갑", "이실마르 각반"])},
}


def item(id_, name, en, cat, sub, core, qual, price, region, tiered, extra=None):
    f = {"한글명": name, "원문명": en, "대분류": cat, "하위분류": sub, "Enc/운반": "1", "핵심 수치": core, "품질/특성": qual,
         "가격/가치": f"{price} GC", "등급": "Common", "구매가능": "구매/의뢰 가능", "상점판매": "가능", "스펙 출처": SRC}
    if region == "karaz": f["구역분류"] = "드워프"
    if region == "ulthuan": f["구역분류"] = "엘프"
    f.update(extra or {})
    return {"id": id_, "name": name, "english": en, "category": cat, "zones": ZONE[region], "pricePennies": None, "supplemental": False,
            "fields": f, "tiered": tiered}


def build():
    out = []
    for r in ["empire", "karaz", "ulthuan"]:
        n = {4: 0, 6: 0, 8: 0}
        for t, name, en, grp, reach, q, two in MELEE[r]:
            n[t] += 1
            out.append(item(f"t-{r}-m{t}{'ab'[n[t] - 1]}", name, en, "무기", f"근접/{grp}", f"Reach {reach}, Damage +SB+{t}", q, WPRICE[t], r,
                            {"set": r, "kind": "melee", "tier": t, "two": two, "group": grp}, {"사용 조건·제한": "양손"} if two else None))
        for t, name, en, grp, rng, q in RANGED[r]:
            out.append(item(f"t-{r}-r{t}", name, en, "무기", f"원거리/{grp}", f"Range {rng}, Damage +SB+{t}", q, WPRICE[t], r,
                            {"set": r, "kind": "ranged", "tier": t, "group": grp}))
        for i, name in enumerate(SHIELDS[r]):
            s = i + 1
            out.append(item(f"t-{r}-s{s}", name, "Shield", "방어구", "방패", f"Shield, AP {s}", f"Shield {s}", SPRICE[s], r,
                            {"set": r, "kind": "shield", "tier": s}, {"대분류": "무기"}))
        for ap in (0, 1, 2):
            sub, stem, q, names = ARMOUR[r][ap]
            for part, name in zip(PARTS, names):
                out.append(item(f"t-{r}-a{ap}-{part}", name, f"{stem} {LOC[part]}", "방어구", sub, f"{LOC[part]}, AP {ap}", q, APRICE[ap], r,
                                {"set": r, "kind": "armour", "tier": ap, "part": part}))
    # Elze's own: quilted coat of the finest cloth (AP 0, Fine), the Empire's clothing
    out.append(item("t-empire-a0-body-fine", "고급 누비 상의", "Fine Cloth Body", "방어구", "의복", "Body, AP 0", "Fine 1", 12, "empire",
                    {"set": "empire", "kind": "armour", "tier": 0, "part": "body", "special": True}))
    return out


if __name__ == "__main__":
    items = build()
    p = ROOT / "src/campaign/data/items-tiered.json"
    p.write_text(json.dumps({"_note": __doc__.strip(), "items": items}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(items), "items →", p)
