"""Bring GPT pictures into the game (docs/GPT_ART_BRIEF.md codes).

    art_src/<code>/<pose>.png   ->  game/src/assets/sprites/<unit>/<pose>.png
    art_src/bg/<name>.png       ->  game/src/assets/bg/<name>.png   (1536x1024)
    art_src/ui/<name>.png       ->  game/src/assets/ui/<name>.png

<code> is a brief code (H1, D3, B2 ...) or a unit id directly (cultist, orc ...).
Poses: idle, attack (saved as melee), hit, death, cast, ranged, move.

For characters:
  - a transparent background is kept; an opaque one is keyed out if it is magenta (#FF00FF)
  - every pose is trimmed to its painted content (feet at the bottom edge)
  - ONE scale per unit, taken from idle (its content becomes 400 px tall), so poses keep
    their relative sizes (a lying death picture stays the same scale as standing)

Usage: python3 tools/import_art.py [codes...]   (no codes = everything in art_src)
"""
from pathlib import Path
import json, sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "art_src"
SPRITES = ROOT / "game/src/assets/sprites"
BG = ROOT / "game/src/assets/bg"
UI = ROOT / "game/src/assets/ui"
IDLE_PX = 400

# brief enemy codes -> engine enemy profile ids (game/src/campaign/enemies.ts, D.ENEMY_PROFILES)
ENEMY = {
    "B1": "cultist", "B2": "cult-noble", "B3": "clanrat", "B4": "chaos-warrior", "B5": "orc",
    "B6": "goblin", "B7": "bandit", "B8": "chaos-lord", "B9": "queek", "B10": "skarsnik",
    "B11": "scion", "B12": "elf-lord", "B13": "norse-raider", "B14": "daemonette",
    "B15": "bloodletter", "B16": "plaguebearer", "B17": "pink-horror", "B18": "keeper-of-secrets",
    "B19": "bloodthirster", "B20": "great-unclean-one", "B21": "lord-of-change", "B22": "black-orc",
}
POSE = {"attack": "melee", "melee": "melee", "idle": "idle", "hit": "hit", "death": "death",
        "cast": "cast", "ranged": "ranged", "move": "move", "dance": "cast",
        "rune": "cast",   # D3 runesmith: rune activation plays where other units cast
        "breath": "cast"}  # E5 dragon rider: the dragon's breath plays where other units cast (the battle shows breath as cast)
BASELINE = 960            # delivered canvases put the feet on this line (CLAUDE_HANDOFF.ko.md)


def cut_out(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    alpha = im.getchannel("A")
    if alpha.getextrema()[0] < 250:          # already has transparency
        return im
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # magenta key with a soft edge (anti-aliased outline pixels)
            d = abs(r - 255) + g + abs(b - 255)
            if d < 90:
                px[x, y] = (r, g, b, 0)
            elif d < 180 and r > 150 and b > 150 and g < 120:
                px[x, y] = (r, g, b, int(255 * (d - 90) / 90))
    return im


def trim(im: Image.Image) -> Image.Image:
    box = im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    return im.crop(box) if box else im


def unit_of(code: str) -> str:
    return ENEMY.get(code.upper(), code)


def bbox(im):
    return im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()


def import_unit(folder: Path):
    """All poses of a unit share one crop and one scale, so the feet stay put when poses swap.
    Writes <pose>.webp and meta.json {body: idle body height px, baseline: px from the top}."""
    files = {p.stem.lower(): p for p in folder.glob("*.png")}
    if not files:
        return
    unit = unit_of(folder.name)
    pics = {}
    for stem, p in files.items():
        pose = POSE.get(stem.split()[-1])
        if not pose:
            print(f"  skip {p.name}: unknown pose")
            continue
        if pose in pics and stem != "cast":
            continue  # cast.png wins over an alias (dance/rune) if both exist
        pics[pose] = cut_out(Image.open(p))
    boxes = {k: bbox(v) for k, v in pics.items() if bbox(v)}
    if not boxes:
        return
    sized = len({v.size for v in pics.values()}) == 1
    if sized:   # delivered set: one canvas, one baseline
        x0 = min(b[0] for b in boxes.values()); y0 = min(b[1] for b in boxes.values())
        x1 = max(b[2] for b in boxes.values()); y1 = max(max(b[3] for b in boxes.values()), BASELINE)
        cx = (x0 + x1) / 2
        half = max(cx - x0, x1 - cx)
        crop = (int(cx - half), y0, int(cx + half) + 1, y1)
        ref = boxes.get("idle") or next(iter(boxes.values()))
        body = ref[3] - ref[1]
        baseline = BASELINE - y0
        cropped = {k: v.crop(crop) for k, v in pics.items()}
    else:       # loose pictures: trim each, feet at the bottom
        cropped = {k: trim(v) for k, v in pics.items()}
        body = (cropped.get("idle") or next(iter(cropped.values()))).height
        baseline = None
    k = IDLE_PX / body
    out = SPRITES / unit
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*"):
        old.unlink()
    for pose, im in cropped.items():
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        im.save(out / f"{pose}.webp", quality=88, method=6)
    h = round(next(iter(cropped.values())).height * k)
    (out / "meta.json").write_text(json.dumps({"body": IDLE_PX, "baseline": round(baseline * k) if baseline is not None else h, "height": h}), encoding="utf-8")
    print(f"{folder.name} -> sprites/{unit}: {', '.join(sorted(cropped))}")


def import_flat(folder: Path, dest: Path, size=None):
    """Backgrounds and UI as WebP (a 1536x1024 PNG is ~3 MB; WebP ~0.3 MB)."""
    dest.mkdir(parents=True, exist_ok=True)
    for p in folder.glob("*.png"):
        im = Image.open(p).convert("RGBA" if dest == UI else "RGB")
        if size and im.size != size:
            im = im.resize(size, Image.LANCZOS)
        im.save(dest / (p.stem + ".webp"), quality=86, method=6)
        print(f"{folder.name}/{p.name} -> {dest.relative_to(ROOT)}/{p.stem}.webp")


def main(codes):
    src = Path(next((a.split("=", 1)[1] for a in codes if a.startswith("--src=")), SRC))
    codes = [c for c in codes if not c.startswith("--src=")]
    for folder in sorted(src.iterdir()) if src.exists() else []:
        if not folder.is_dir() or (codes and folder.name not in codes):
            continue
        if folder.name in ("bg", "backgrounds"):
            import_flat(folder, BG, (1536, 1024))
        elif folder.name == "ui":
            import_flat(folder, UI)
        else:
            import_unit(folder)


if __name__ == "__main__":
    main(sys.argv[1:])
