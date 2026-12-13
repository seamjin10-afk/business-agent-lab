import Phaser from "phaser";

/** Poses delivered per unit (docs/SPRITE_SPEC.md). Missing poses fall back to idle. */
export const POSES = ["idle", "move", "melee", "ranged", "cast", "hit", "death"] as const;
export type Pose = (typeof POSES)[number];

// Final sprites: src/assets/sprites/<unit>/<pose>.png (from tools/pixelize.py).
const finals = import.meta.glob("../assets/sprites/*/*.{png,webp}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
// tools/import_art.py: { body: idle body height px, baseline: feet line px from the top, height: canvas px }
const metas = import.meta.glob("../assets/sprites/*/meta.json", { eager: true, import: "default" }) as Record<string, { body: number; baseline: number; height: number }>;
export const spriteMeta = (unit: string) => metas[`../assets/sprites/${unit}/meta.json`];
// Backgrounds (battle-*.webp are drawn behind the ranks; the campaign uses the rest).
const backgrounds = import.meta.glob("../assets/bg/battle-*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
// Stand-ins downscaled from the reference illustrations until GPT sprites arrive.
const placeholders = import.meta.glob("../assets/placeholder/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

const available = new Set<string>();
const painted = new Set<string>();   // units with delivered pose pictures (not placeholders)

export function preloadSprites(scene: Phaser.Scene) {
  for (const [path, url] of Object.entries(finals)) {
    const [, unit, pose] = path.match(/sprites\/([^/]+)\/([^/]+)\.(?:png|webp)$/)!;
    scene.load.image(`${unit}:${pose}`, url);
    available.add(`${unit}:${pose}`);
    if (pose === "idle") painted.add(unit);
  }
  for (const [path, url] of Object.entries(backgrounds)) scene.load.image(`bg:${path.match(/bg\/(.+)\.webp$/)![1]}`, url);
  for (const [path, url] of Object.entries(placeholders)) {
    const unit = path.match(/placeholder\/([^/]+)\.png$/)![1];
    scene.load.image(`${unit}:placeholder`, url);
    available.add(`${unit}:placeholder`);
  }
}

/** Texture key for a unit pose: exact pose → idle → placeholder → generic token. */
export function spriteKey(unit: string, pose: Pose): string {
  for (const k of [`${unit}:${pose}`, `${unit}:idle`, `${unit}:placeholder`]) if (available.has(k)) return k;
  return "generic:idle";
}

/** True when the unit has delivered pose pictures (tools/import_art.py), which replace rigs. */
export const isPainted = (unit: string) => painted.has(unit);

/**
 * Picture set for a party member: species letter + type (docs/GPT_ART_BRIEF.md section 1).
 * H human, D dwarf, E high elf, W wood elf, F halfling; 1 melee (Warrior careers),
 * 2 ranged (Ranger careers), 3 non-combat (every other career class, casters included),
 * 4 mounted.
 */
export function allyArt(a: any): string {
  if (a.art && delivered(a.art)) {   // a companion's own picture set (companions.json "art"); on a dragon, its dragon set
    if (a.mountProfile?.id === "dragon" && delivered(a.art + "-dragon")) return a.art + "-dragon";
    return a.art;
  }
  const sp = ({ Human: "H", Dwarf: "D", "High Elf": "E", "Wood Elf": "W", Halfling: "F" } as Record<string, string>)[a.species] || "H";
  // dwarves have no cavalry art (no mounted dwarves): a mounted dwarf is drawn as a warrior
  const type = a.mountProfile && sp !== "D" ? 4 : a.careerClass === "Warrior" || a.mountProfile ? 1 : a.careerClass === "Ranger" ? 2 : 3;
  const code = sp + type;
  // the female set (user 2026-12-10): "<code>-f", and the dragon prince's own two — on a dragon (E5) and on a Caledor horse
  if (a.gender === "female") {
    if (sp === "E" && a.mountProfile?.id === "dragon" && delivered("E5-f")) return "E5-f";
    if (sp === "E" && a.mountProfile && a.careerId === "elf-dragon-prince" && delivered("E5-horse-f")) return "E5-horse-f";
    if (delivered(code + "-f")) return code + "-f";
  }
  if (sp === "E" && a.mountProfile?.id === "dragon" && delivered("E5")) return "E5";   // the dragon prince on his dragon (GPT 2026-12-11)
  return code;
}
/** A delivered picture set, known before any scene loads (the campaign's portraits use it too). */
const delivered = (unit: string) => Object.keys(finals).some(p => p.startsWith(`../assets/sprites/${unit}/idle.`));

/** Stand-ins until a unit's own pictures arrive: enemy id -> a delivered unit that looks close. */
const ART_ALIAS: Record<string, string> = {
  "ph-cultist": "cultist", "ph-magus": "cultist", "cult-acolyte": "cult-noble", "skaven-warrior": "clanrat",
  stormvermin: "clanrat", thug: "bandit", "pit-fighter": "bandit", human: "bandit", "tzeentch-lesser": "pink-horror",
  "scion-sentinel": "scion", dwarf: "D1", elf: "E1", "blue-horror": "pink-horror",
  "druchii-corsair": "scion", "druchii-assassin": "cult-noble", nkari: "keeper-of-secrets", "nkari-bound": "keeper-of-secrets", "nkari-abroad": "keeper-of-secrets",
  "dragon-elite": "dragon", "witch-hunter-retainer": "bandit", swordmaster: "E1", "karak-ranger": "D2", "hrungil-ranger": "D2", "dwarf-runelord": "D3",
};
/** The picture set to draw for a unit id: its own, a stand-in, or the id itself (placeholder path). */
export const artFor = (unit: string) => (painted.has(unit) ? unit : ART_ALIAS[unit] && painted.has(ART_ALIAS[unit]) ? ART_ALIAS[unit] : unit);

/** Figure height relative to a human, for painted pictures (species and creature size). */
const RELATIVE: Record<string, number> = {
  H: 1, E: 1.04, W: 1.04, D: 0.82, F: 0.68,
  goblin: 0.75, clanrat: 0.85, "skaven-warrior": 0.85, stormvermin: 0.9, queek: 0.9, skarsnik: 1.3,
  orc: 1.1, "black-orc": 1.2, "chaos-warrior": 1.15, "norse-raider": 1.05,
  // art handoff (UNIT_DISPLAY_SIZES.json): Chaos Lord 1.4x a human, greater daemons 2x
  "chaos-lord": 1.4, "keeper-of-secrets": 2, nkari: 2, "nkari-bound": 2, "nkari-abroad": 2, bloodthirster: 2, "great-unclean-one": 2, "lord-of-change": 2,
};
const SIZE: Record<string, number> = { Large: 1.6, Enormous: 2.4, Monstrous: 3 };
export function relativeHeight(unit: string, a: any): number {
  if (a.mountProfile) return 1.7;
  if (unit.startsWith("c-")) return RELATIVE[({ Human: "H", Dwarf: "D", "High Elf": "E", "Wood Elf": "W", Halfling: "F" } as Record<string, string>)[a.species] ?? "H"] ?? 1;   // a companion's own set: by species
  return RELATIVE[unit] ?? RELATIVE[unit[0]] ?? SIZE[a.size] ?? 1;
}

/** True when the unit has a drawn death pose (otherwise the scene tips the idle sprite over). */
export const hasPose = (unit: string, pose: Pose) => available.has(`${unit}:${pose}`);

export function buildGenericTextures(scene: Phaser.Scene) {
  const g = scene.add.graphics();
  g.fillStyle(0x888899).fillRect(24, 20, 16, 30).fillStyle(0xd8c0a0).fillRect(26, 10, 12, 10);
  g.generateTexture("generic:idle", 64, 64);
  g.destroy();
}
