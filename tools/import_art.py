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
import sys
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
    "B19": "bloodthirster", "B20": "great-unclean-one", "B21": "lord-of-change",
}
POSE = {"attack": "melee", "melee": "melee", "idle": "idle", "hit": "hit", "death": "death",
        "cast": "cast", "ranged": "ranged", "move": "move", "dance": "cast"}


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


def import_unit(folder: Path):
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
        pics[pose] = trim(cut_out(Image.open(p)))
    ref = pics.get("idle") or next(iter(pics.values()))
    k = IDLE_PX / ref.height
    out = SPRITES / unit
    out.mkdir(parents=True, exist_ok=True)
    for pose, im in pics.items():
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        im.save(out / f"{pose}.png", optimize=True)
    print(f"{folder.name} -> sprites/{unit}: {', '.join(sorted(pics))}")


def import_flat(folder: Path, dest: Path, size=None):
    dest.mkdir(parents=True, exist_ok=True)
    for p in folder.glob("*.png"):
        im = Image.open(p).convert("RGBA" if dest == UI else "RGB")
        if size:
            im = im.resize(size, Image.LANCZOS)
        im.save(dest / p.name, optimize=True)
        print(f"{folder.name}/{p.name} -> {dest.relative_to(ROOT)}/{p.name}")


def main(codes):
    for folder in sorted(SRC.iterdir()) if SRC.exists() else []:
        if not folder.is_dir() or (codes and folder.name not in codes):
            continue
        if folder.name == "bg":
            import_flat(folder, BG, (1536, 1024))
        elif folder.name == "ui":
            import_flat(folder, UI)
        else:
            import_unit(folder)


if __name__ == "__main__":
    main(sys.argv[1:])
