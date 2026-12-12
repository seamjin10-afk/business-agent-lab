"""The user's own changes to event mechanics (written as notes inside their text edits in the dialogue editor,
2026-12-11). Applied last by build-integrated.py (after mutation_exposure); run alone, it applies to events.json in place.
Texts are not set here: they come from src/campaign/data/text-edits.json at load, except the species variants below."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UP, DOWN = 5, 5   # companions' bond for a choice that fits / goes against their alignment (co-wounded's own numbers aside)


def apply(events):
    by = {e["id"]: e for e in events}

    def ok(eid, i):
        return by[eid]["choices"][i].setdefault("ok", {}).setdefault("fx", {})

    def fail(eid, i):
        return by[eid]["choices"][i].setdefault("fail", {}).setdefault("fx", {})

    def drop_rep(fx, race=None):
        if race and "rep" in fx:
            fx["rep"].pop(race, None)
            if not fx["rep"]:
                fx.pop("rep")
        elif not race:
            fx.pop("rep", None)

    def bonds(fx, key, **n):
        fx["bondAlign"] = {"key": key, **n}

    # Swordmaster form: the dance on the stone makes a Swordmaster at once; the study afterwards is experience only
    f = ok("career-sword-1", 0)
    f.update({"careerChange": "elf-swordmaster", "xp": 50, "flag": "sword-form-learned"})
    f["next"] = "career-sword-2"
    by["career-sword-2"]["choices"][0]["ok"]["fx"] = {"xp": 100, "flag": "sword-form-studied"}
    ok("co-militia", 1)["gold"] = 30
    # tainted grain: report without reputation; the profit is big and the world pays for it
    drop_rep(ok("co-tainted-grain", 0))
    f = ok("co-tainted-grain", 1); drop_rep(f); f.update({"gold": 1000, "doom": 8, "doomOverride": True})
    f = ok("co-tainted-grain", 2); drop_rep(f); f.update({"gold": 100, "doom": 4, "doomOverride": True})
    # the wounded traveller: good companions mourn with you; robbing him pleases the wicked and shames the good
    bonds(fail("co-wounded", 0), "co-wounded-grave", G=5)
    f = ok("co-wounded", 1); f["gold"] = 50; bonds(f, "co-wounded-rob", E=5, G=-10)
    # giving in to a greater daemon's song stains the soul
    for eid, power in (("dm-change", "tzeentch"), ("dm-nkari", "slaanesh"), ("dm-unclean", "nurgle")):
        ok(eid, 1)["taint"] = {"n": 2, "power": power}
    by["dm-greater"]["choices"][0]["ok"]["fx"]["fight"].setdefault("win", {}).setdefault("fx", {}).update({"doom": -10, "doomOverride": True})
    ok("gromril-03", 0)["takeGear"] = "33"
    # deleted choices (the user: "삭제해")
    for eid in ("sp-dw12", "sp-dw3", "sp-he6", "title-4"):
        if len(by[eid]["choices"]) == 3:
            by[eid]["choices"].pop(2)
    f = ok("sp-dw3", 0); f.setdefault("rep", {})["human"] = -3
    ok("sp-dw7", 2)["rep"] = {"dwarf": 2}
    ok("sp-he3", 2)["rep"] = {"human": -3}
    ok("sp-he4", 2)["rep"] = {"human": -2}
    req = by["sp-he4"].setdefault("req", [])
    if "!region:ulthuan" not in req:
        req.append("!region:ulthuan")
    drop_rep(ok("sp-he6", 1))
    ok("sp-hu1", 0)["gold"] = -20
    drop_rep(ok("sp-hu12", 1))
    bonds(ok("sp-hu2", 0), "sp-hu2-spelling", L=UP, C=-DOWN)
    bonds(ok("sp-hu3", 1), "sp-hu3-letter", G=UP, E=-DOWN)
    bonds(ok("sp-hu3", 2), "sp-hu3-dumped", E=UP, G=-DOWN)
    bonds(ok("sp-hu5", 0), "sp-hu5-report", L=UP, C=-DOWN)
    bonds(ok("sp-hu5", 2), "sp-hu5-blind-eye", C=UP, L=-DOWN)
    ok("sp-hu7", 2)["gold"] = 200
    bonds(ok("sp-hu8", 2), "sp-hu8-thrown", C=UP, L=-DOWN)
    bonds(ok("sp-hu9", 2), "sp-hu9-bribe", E=UP, G=-DOWN)
    # species words the user wrote as "(엘기(엘프), 움기(인간), 운가위(드워프))" / "(드워프일시는 드워프의 자랑)"
    g3 = "드워프 전사들이 길을 막는다.\n그들의 눈은 당신의 갑옷에 새겨진 문장을 향해 있다.\n\n'하! 이 {w} 도둑놈 같으니! 피로 대가를 치를 시간이다.'"
    by["gromril-03"]["text"] = g3.format(w="움기")
    by["gromril-03"]["variants"] = [{"req": "hero:High Elf", "text": g3.format(w="엘기")}, {"req": "hero:Wood Elf", "text": g3.format(w="엘기")},
                                    {"req": "hero:Dwarf", "text": g3.format(w="운가위")}]
    gd = ("드워프 레코너 셋이 모험단을 찾아온다.\n보기 드물게 원한의 집행이 아닌 좋은 소식을 전하기 위해 말이다.\n"
          "당신이 드워프에게 해 준 일들로 인해 당신은 {w} 인정받았다.\n\n하이킹 토그림의 이름으로 당신에게 딱 맞는 그롬릴 갑옷이 하사됐다.")
    by["gift-dwarf"]["text"] = gd.format(w="드워프의 친구로")
    by["gift-dwarf"]["variants"] = [{"req": "hero:Dwarf", "text": gd.format(w="드워프의 자랑으로")}]
    # GPT's delete candidates the user did not edit (user 2026-12-12: "내가 따로 수정하지 않은 삭제후보는 지워버려").
    # The "merge review" ones (sp-we5, sp-ha5, relic-e1/e3/u2/t1, u03) stay.
    # sp-he9, sp-we4, sp-ha4, sp-ha10 and sp-ha11 had the user's own edits in the editor and stay (fixed 2026-12-12)
    gone = {"sp-we1", "sp-we12", "sp-ha1", "sp-ha6", "sp-ha7", "sp-ha12"}

    # second round of the user's notes in the editor (2026-12-12)
    ok("relic-anvil-2", 0)  # only a company with a runesmith may claim the Anvil
    ch = by["relic-anvil-2"]["choices"][0]
    req = ch.get("req") or []
    req = [req] if isinstance(req, str) else req
    if "runesmith" not in req:
        ch["req"] = req + ["runesmith"]
    f = ok("relic-anvil-2", 1)   # handing it back: big dwarf favour, and the clan's support at once (relic-anvil-3b removed)
    f["rep"] = {"dwarf": 15}; f["publicDeed"] = True; f.pop("next", None); f["anvilSupport"] = 1; f["flag"] = ["relic-anvil-allied-support", "relic-anvil-resolved"]
    ok("relic-anvil-2", 2)["gold"] = 1000
    for eid in ("relic-e2", "relic-u2", "relic-e3"):
        if len(by[eid]["choices"]) == 3:
            by[eid]["choices"].pop(2)
    f = ok("relic-u4", 1); f.update({"gold": 500, "rep": {"dwarf": 15}, "publicDeed": True})
    f = ok("sp-ha5", 0); drop_rep(f); bonds(f, "sp-ha5-bread", A=UP)
    ok("sp-he10", 2)["rep"] = {"human": -3}
    ok("sp-we6", 2)["rep"] = {"human": -3}
    ok("sp-we8", 2)["gold"] = 200
    ok("sp-we5", 2)["rep"] = {"human": -2}
    drop_rep(ok("sp-he11", 1))
    ok("relic-anvil-3", 0)["anvilRunes"] = 2   # the user's answer (option 2): two instant engravings; three runes per item at most ("4개 이상 금지")
    gone |= {"sp-we2", "sp-he8", "relic-anvil-3b", "sp-we3", "sp-we11", "k23"}
    gone |= {"sp-ha5"}   # user 2026-12-12: sp-we5 and sp-ha5 had the same shape (share / keep / sell the common goods) — sp-we5 stays
    # Karaz main without k23: k24 becomes the 23rd step, and what waited on step 23/24 waits on 22/23
    if "k23" in by:
        by["k24"]["order"] = 23
        for e in events:
            for c in [e] + e["choices"]:
                r = c.get("req")
                if isinstance(r, list):
                    c["req"] = [{"main:karaz>=23": "main:karaz>=22", "main:karaz>=24": "main:karaz>=23"}.get(x, x) if isinstance(x, str) else x for x in r]
    events[:] = [e for e in events if e["id"] not in gone]
    return events


if __name__ == "__main__":
    evp = ROOT / "src/campaign/data/events.json"
    data = json.loads(evp.read_text(encoding="utf-8"))
    apply(data["events"])
    evp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("user rules applied")
