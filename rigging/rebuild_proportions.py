"""Rebuild every rig's setup pose so the painted parts keep their proportions and joints meet.

Why: in the v55 export each part was squeezed into its own box (torso 0.50x of the painted
size, cape 0.99x, hands 0.22x, limbs ~0.31x, and widths independent of heights), so limbs
looked thin and short, the torso and cape oversized, and the waist and neck did not line up.

What this does, per rig (rider bones r_* only; mount bones are left alone):
  1. measures each part's painted content (alpha bounding box) in the atlas page
  2. picks ONE scale per rig (so the figure keeps its overall height) and sizes every
     attachment from its region at that scale, aspect ratio kept
  3. stacks the joints from the ground up: foot -> shin -> thigh -> pelvis -> torso -> neck
     -> head, shoulders -> elbow -> wrist -> grip, each piece overlapping the next a little
  4. recomputes viewBounds

Bone rotations, animations and slot order are unchanged. Mounted rigs keep their pelvis
position on the saddle; everything above and below it is rebuilt relative to it.
Run tune_poses.py is not needed again; run export_all.py afterwards for .skel/bundle.
"""
from pathlib import Path
import json
from PIL import Image

ROOT = Path(__file__).resolve().parent

# How far each piece reaches past its joint (fraction of the piece's height), so that
# neighbouring pieces overlap instead of leaving a gap.
OVER = 0.08
# Parts painted at a different size from the body: hands are painted large (fist + wrist
# filling the tile), the cape is painted small. Their scale relative to the body's.
HAND = 0.62
CAPE_OF_FIGURE = 0.55   # cape height as a fraction of the figure height


def content_boxes(rig_dir, regions):
    """region name -> (content w, h, centre offset dx, dy) in atlas pixels (dy down)."""
    pages, out = {}, {}
    for name, r in regions.items():
        im = pages.get(r["page"])
        if im is None:
            im = pages[r["page"]] = Image.open(rig_dir / r["page"]).convert("RGBA")
        crop = im.crop((r["x"], r["y"], r["x"] + r["width"], r["y"] + r["height"]))
        box = crop.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox() or (0, 0, r["width"], r["height"])
        w, h = box[2] - box[0], box[3] - box[1]
        dx = (box[0] + box[2]) / 2 - r["width"] / 2
        dy = (box[1] + box[3]) / 2 - r["height"] / 2
        out[name] = (w, h, dx, dy)
    return out


def rebuild(rid):
    path = ROOT / rid / f"{rid}.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    bones = {b["name"]: b for b in d["bones"]}
    skin = d["skins"]["default"]
    att = {s["name"]: skin[s["name"]][s["attachment"]] for s in d["slots"] if s["name"].startswith("r_") and s["attachment"] in skin.get(s["name"], {})}
    reg = lambda slot: d["regions"][att[slot].get("path") or slot]
    C = content_boxes(ROOT / rid, {k: reg(k) for k in att})

    # One scale for the whole rider: keep the old foot-to-head-top height.
    old_top = bones["r_pelvis"]["y"] + bones["r_torso"]["y"] + bones["r_head"]["y"] + att["r_head"]["y"] + att["r_head"]["height"] / 2
    w = lambda k: C[k][0]
    h = lambda k: C[k][1]
    foot_h = max(h("r_foot_l"), h("r_foot_r"))
    shin_h = max(h("r_shin_boot_l"), h("r_shin_boot_r"))
    thigh_h = max(h("r_thigh_l"), h("r_thigh_r"))
    stack_px = (0.65 * foot_h + 0.86 * shin_h + 0.84 * thigh_h + 0.40 * h("r_pelvis")
                + h("r_torso") * 0.90 + h("r_head") * 0.92)
    s = old_top / stack_px

    old_sword_h = att["r_sword"]["height"]          # weapons keep their exported length
    k = {slot: s for slot in att}
    for side in ("l", "r"):
        k[f"r_hand_{side}"] = s * HAND
    k["r_sword"] = old_sword_h / reg("r_sword")["height"]
    k["r_cape_back"] = CAPE_OF_FIGURE * old_top / h("r_cape_back")

    def place(slot, cx, cy):
        """Puts the slot's painted content centre at (cx, cy) in its bone's frame (rig units)."""
        a, r = att[slot], reg(slot)
        _, _, dx, dy = C[slot]
        s = k[slot]
        a["width"], a["height"] = round(r["width"] * s, 2), round(r["height"] * s, 2)
        a["x"], a["y"] = round(cx - dx * s, 2), round(cy + dy * s, 2)
        a.pop("scaleX", None); a.pop("scaleY", None)

    def put(bone, x, y):
        bones[bone]["x"], bones[bone]["y"] = round(x, 2), round(y, 2)

    S = lambda n: h(n) * k[n]       # content height in rig units
    Wd = lambda n: w(n) * k[n]      # content width in rig units

    # ---- legs (heights measured from the ground, y up)
    ankle = 0.65 * max(S("r_foot_l"), S("r_foot_r"))
    knee = ankle + 0.86 * max(S("r_shin_boot_l"), S("r_shin_boot_r"))
    hip = knee + 0.84 * max(S("r_thigh_l"), S("r_thigh_r"))
    ph = S("r_pelvis")
    pelvis = hip + 0.20 * ph
    mounted = d.get("mounted", False)
    if not mounted:
        put("r_pelvis", 0, pelvis)
    else:
        pelvis = bones["r_pelvis"]["y"]          # stays on the saddle
        hip = pelvis - 0.20 * ph
    place("r_pelvis", 0, hip + 0.15 * ph - pelvis)

    hip_x = 0.22 * Wd("r_pelvis")
    for side, sx in (("l", -1), ("r", 1)):
        th, sh, ft = S(f"r_thigh_{side}"), S(f"r_shin_boot_{side}"), S(f"r_foot_{side}")
        put(f"r_thigh_{side}", sx * hip_x, hip - pelvis)
        place(f"r_thigh_{side}", 0, OVER * th - th / 2)
        put(f"r_shin_boot_{side}", 0, -0.84 * th)
        place(f"r_shin_boot_{side}", 0, OVER * sh - sh / 2)
        put(f"r_foot_{side}", 0, -0.86 * sh)
        place(f"r_foot_{side}", 0.18 * Wd(f"r_foot_{side}"), 0.35 * ft - ft / 2)

    # ---- torso, neck, head
    waist = hip + 0.40 * ph                       # torso bottom tucks into the belt
    tt, tw = S("r_torso"), Wd("r_torso")
    put("r_torso", 0, waist - pelvis)
    place("r_torso", 0, tt / 2)
    neck = 0.90 * tt                              # relative to the waist
    hh = S("r_head")
    put("r_head", 0, neck)
    place("r_head", 0, hh / 2 - OVER * hh)

    # ---- arms
    shoulder_y = 0.80 * tt
    for side, sx in (("l", -1), ("r", 1)):
        ua, fa = S(f"r_upper_arm_{side}"), S(f"r_forearm_{side}")
        put(f"r_upper_arm_{side}", sx * (tw / 2 - 0.30 * Wd(f"r_upper_arm_{side}")), shoulder_y)
        place(f"r_upper_arm_{side}", 0, OVER * ua - ua / 2)
        put(f"r_forearm_{side}", 0, -0.82 * ua)
        place(f"r_forearm_{side}", 0, OVER * fa - fa / 2)
        put(f"r_hand_{side}", 0, -0.85 * fa)
        # hands are painted lying sideways with the wrist on the left
        place(f"r_hand_{side}", 0.25 * Wd(f"r_hand_{side}"), -0.20 * S(f"r_hand_{side}"))

    # ---- weapon: grip in the fist, pommel just below it
    put("r_sword", 0.30 * Wd("r_hand_r"), -0.18 * S("r_hand_r"))
    place("r_sword", 0, S("r_sword") * (0.5 - 0.17))

    # ---- cloth
    put("r_cape_back", -0.18 * tw, 0.78 * tt)
    place("r_cape_back", -0.05 * Wd("r_cape_back"), OVER * S("r_cape_back") - S("r_cape_back") / 2)
    put("r_cloth_front", 0.05 * Wd("r_pelvis"), -0.10 * ph)
    place("r_cloth_front", 0, 0.12 * S("r_cloth_front") - S("r_cloth_front") / 2)

    if not mounted:
        d["viewBounds"] = view_bounds(d)
    path.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
    return s


def view_bounds(d):
    """Axis-aligned bounds of every attachment in the setup pose, with a small margin."""
    import math
    world = {}
    for b in d["bones"]:
        rad = math.radians(b.get("rotation", 0))
        sx, sy = b.get("scaleX", 1) or 1, b.get("scaleY", 1) or 1
        a, bb, c, dd = math.cos(rad) * sx, -math.sin(rad) * sy, math.sin(rad) * sx, math.cos(rad) * sy
        x, y = b.get("x", 0), b.get("y", 0)
        if b.get("parent"):
            p = world[b["parent"]]
            world[b["name"]] = (p[0] * a + p[1] * c, p[0] * bb + p[1] * dd, p[2] * a + p[3] * c, p[2] * bb + p[3] * dd,
                                p[0] * x + p[1] * y + p[4], p[2] * x + p[3] * y + p[5])
        else:
            world[b["name"]] = (a, bb, c, dd, x, y)
    xs, ys = [], []
    for s in d["slots"]:
        at = d["skins"]["default"].get(s["name"], {}).get(s["attachment"])
        if not at or "width" not in at:
            continue
        m = world[s["bone"]]
        for cx in (-1, 1):
            for cy in (-1, 1):
                lx, ly = at.get("x", 0) + cx * at["width"] / 2, at.get("y", 0) + cy * at["height"] / 2
                xs.append(m[0] * lx + m[1] * ly + m[4]); ys.append(m[2] * lx + m[3] * ly + m[5])
    return [min(xs) - 10, min(min(ys), 0) - 2, max(xs) + 10, max(ys) + 10]


def main():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    for rid in manifest["rigs"]:
        print(f"{rid}: scale {rebuild(rid):.3f}")


if __name__ == "__main__":
    main()
