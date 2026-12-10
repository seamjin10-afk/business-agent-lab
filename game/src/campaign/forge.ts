// Character creation inside the game, step by step: the v54 workshop's creation (difficulty, species,
// career, characteristics, skills, talents, trappings, background) redrawn in the game's own style.
// Every rule comes from the ported workshop engine (E.empty, guideCareerOptions, bonusBudget,
// talentConflict, validate, finalize, …); this file only edits the character state the way the
// workshop's buttons did and draws it.
import { E, CATALOG, I18N, CREATION_GUIDE, GEAR } from "../rules/engine.js";
import { rules as R, autoEquip } from "../rules/builder.js";

export type Step = "species" | "career" | "stats" | "skills" | "talents" | "gear" | "background";
export const STEPS: [Step, string][] = [["species", "종족"], ["career", "커리어"], ["stats", "능력치"], ["skills", "기술"], ["talents", "재능"], ["gear", "장비"], ["background", "이름·완성"]];

/** A special (specialisation or a gear variant) being chosen; `then` continues the click that asked for it. */
interface Pick { title: string; options: { value: string; label: string }[]; free: boolean; then: (v: string) => void }

export interface Forge {
  slot: number;
  S: any;
  step: Step;
  cls: string;
  q: string;
  pick: Pick | null;
  msg: string;
  /** the workshop's portrait editor: a picture being framed (3:4, zoom and position) */
  photo: { img: HTMLImageElement; url: string; zoom: number; x: number; y: number } | null;
  photoOpen: boolean;
}

const esc = (s: unknown) => String(I18N.koAbbr(s)).replace(/[&<>"']/g, (c: string) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const attr = esc;
const SP_KO: Record<string, string> = I18N.speciesNames;
const SP_DESC: Record<string, string> = {
  Human: "라이클란트 출신. 다양한 재능과 높은 운명을 지닌 인간.", Dwarf: "오랜 기억과 강한 의지. 뛰어난 강인함과 장인의 손재주.",
  Halfling: "작고 사교적인 종족. 민감한 감각과 타고난 재주.", "High Elf": "오랜 전통과 세련된 문화. 높은 주도력과 민첩성.", "Wood Elf": "숲의 수호자. 뛰어난 움직임과 야외 활동 능력.",
};
const CLASS_KO: Record<string, string> = I18N.classNames;
const STAT_KO: Record<string, string> = I18N.statNames;
const tr = (k: string) => I18N.tr(String(k));
const talentLabel = (S: any, t: string) => I18N.talentName(E.resolve(S, t));
const talentSummary = (t: string) => I18N.talentInfo[E.base(E.canonical(t))]?.summary ?? "";
const career = (S: any) => E.career(R, S);
const careerName = (id: string) => { const c = R.careers.find((x: any) => x.id === id); return c?.ko || I18N.careerNames[id]?.name || c?.name || id; };
const levelName = (id: string, l: number) => { const c = R.careers.find((x: any) => x.id === id); return c?.levels[l - 1]?.ko || I18N.careerNames[id]?.path?.[l - 1] || c?.levels[l - 1]?.name || ""; };
const status = (l: any) => `${l.tier === "Brass" ? "브라스" : l.tier === "Silver" ? "실버" : "골드"} ${l.standing}`;
/** Korean names the workshop UI kept for common trappings (GEAR.gearTerms covers the rest). */
const GEAR_NAMES: Record<string, string> = {"Clothing": "의복", "Dagger": "단검", "Pouch": "주머니", "Sling Bag": "어깨 가방", "Writing Kit": "필기 도구", "Parchment (1d10 sheets)": "양피지 1d10장", "Cloak": "망토", "Hat": "모자", "Lunch": "점심 도시락", "Fine Clothing": "고급 의복", "Tweezers": "핀셋", "Ear Pick": "귀이개", "Comb": "빗", "Rations (1 day)": "하루치 식량", "Backpack": "배낭", "Tinderbox": "부싯깃 통", "Blanket": "담요", "Flask of Spirits": "독주 한 병", "2 Candles": "양초 2개", "Matches (1d10)": "성냥 1d10개", "Hood or Mask": "후드 또는 가면", "Hand Weapon": "한손 무기", "Leather Jerkin": "가죽 흉갑", "Leather Jack": "가죽 상의", "Leather Breastplate": "가죽 흉갑", "Breastplate": "흉갑", "Open Helm": "개방형 투구", "Helmet": "투구", "Shield": "방패", "Uniform": "제복", "Livery": "하인 제복", "Sash": "띠", "Guild Licence": "길드 허가증", "Patron": "후원자", "Printing Press": "인쇄기", "Sturdy Crate": "튼튼한 상자", "Impressive Hat": "눈길을 끄는 모자", "Book (Blank)": "빈 책", "Pestle and Mortar": "막자와 막자사발", "Hammer and Spikes": "망치와 대못", "Light Warhorse": "경전마", "Riding Horse": "승용마", "Rope": "밧줄", "Lantern": "랜턴", "Torch": "횃불"};
/** The workshop's gearText(): official item names, then the trappings tables, then term translation. */
const gearText = (t: string): string => {
  const terms: Record<string, string> = GEAR.gearTerms;
  const official = CATALOG.resolveItemSpec?.(t);
  if (official?.name && official.name !== t && !GEAR_NAMES[t] && !terms[t]) return official.name;
  if (GEAR_NAMES[t] || terms[t]) return GEAR_NAMES[t] || terms[t];
  if (t.endsWith(" GC")) return `골드 크라운 ${t.replace(" GC", "")}닢`;
  if (t.includes(" or ")) return t.split(" or ").map(gearText).join(" 또는 ");
  const m = t.match(/^(Book|Library|Workshop|Large Workshop|Quality Trade Tools|Trade Tools) \((.*?)\)$/);
  if (m) return ({ Book: "책", Library: "도서관", Workshop: "작업장", "Large Workshop": "큰 작업장", "Quality Trade Tools": "고급 제작 도구", "Trade Tools": "제작 도구" } as Record<string, string>)[m[1]] + `(${tr(m[2])})`;
  return t.replace(/\((.*?)\)/g, (_, x) => `(${tr(x)})`);
};
const totals = (S: any) => E.characteristics(S);
const skillScore = (S: any, k: string) => { const info = E.skillInfo(R, k); if (!info || !S.statsMode) return "—"; return totals(S)[E.STATS.indexOf(info.stat)] + (E.skillRanks(S)[E.resolve(S, k)] || 0) * 5; };
const btn = (act: string, text: string, opts: { cls?: string; off?: boolean; title?: string } = {}) =>
  `<button class="${opts.cls ?? ""}" data-act="fg-${act}" ${opts.off ? "disabled" : ""} ${opts.title ? `title="${attr(opts.title)}"` : ""}>${text}</button>`;

export function newForge(slot: number): Forge {
  const S = E.empty();
  S.difficulty = 1;
  return { slot, S, step: "species", cls: "all", q: "", pick: null, msg: "", photo: null, photoOpen: false };
}

/** Choices for a specialisation, the workshop's specialOptions(). */
function specialOptions(S: any, template: string): string[] {
  const b = E.base(template), inner = template.match(/\((.*?)\)/)?.[1];
  if (inner && / or /.test(inner)) return inner.split(/,\s*(?:or\s+)?|\s+or\s+/).map(x => x.trim());
  if (b === "Bless" || b === "Invoke") return ["Sigmar", "Morr", "Ulric", "Shallya", "Verena", "Taal", "Rhya", "Ranald", "Manann", "Myrmidia"];
  if (inner === "as Trade") return Object.keys(E.skillRanks(S)).filter(k => E.base(k) === "Trade" && E.skillRanks(S)[k] > 0).map(k => k.match(/\((.*?)\)/)?.[1]).filter(Boolean) as string[];
  const info = E.skillInfo(R, template);
  if (info?.grouped) { const text = info.text.match(/Specialisations(?: Include)?:\s*(.*?)(?:\.\s|\.\b)/)?.[1]; if (text) return text.split(",").map((x: string) => x.trim()).filter((x: string) => !x.includes("Any")); }
  return ({ "Acute Sense": ["Sight", "Hearing", "Taste", "Touch", "Smell"], Artistic: ["Drawing", "Writing", "Painting", "Poetry"], "Arcane Magic": ["Beasts", "Death", "Fire", "Heavens", "Life", "Light", "Metal", "Shadows"], Channelling: ["Aqshy", "Azyr", "Chamon", "Dhar", "Ghur", "Ghyran", "Hysh", "Shyish", "Ulgu"], Melee: ["Basic", "Brawling", "Cavalry", "Fencing", "Flail", "Parry", "Polearm", "Two-handed"], Ranged: ["Bow", "Crossbow", "Blackpowder", "Engineering", "Explosives", "Sling", "Throwing", "Whip"], Stealth: ["Rural", "Urban", "Underground"], Trade: ["Apothecary", "Carpenter", "Cook", "Engineer", "Herbalist", "Smith"], Play: ["Horn", "Lute", "Flute", "Drum"] } as Record<string, string[]>)[b] || [];
}

/** Asks for a specialisation when the template needs one (the workshop's showSpecial), then continues. */
function withSpecial(f: Forge, template: string, then: () => void) {
  const S = f.S;
  if (!E.needsSpecial(template) || S.specials[template]) return then();
  const branches = E.templateChoices(template);
  if (branches.length > 1) {
    f.pick = { title: `${tr(template)} — 하나를 고르세요`, free: false, options: branches.map((t: string) => ({ value: t, label: tr(t) })),
      then: v => { if (E.needsSpecial(v)) withSpecial(f, v, () => { S.specials[template] = S.specials[v]; then(); }); else { S.specials[template] = E.canonical(v); then(); } } };
    return;
  }
  const opts = specialOptions(S, template);
  f.pick = { title: `${tr(template)} — 전문 분야`, free: !opts.length, options: opts.map(o => ({ value: o, label: `${tr(o)} / ${o}` })),
    then: v => {
      const k = `${E.base(template)} (${v})`;
      const proposed = { ...S, specials: { ...S.specials, [template]: k } };
      if ((E.careerSkillRanks(proposed)[E.canonical(k)] || 0) > 3) throw Error("해당 기술의 커리어 배분 한도(+15)를 넘습니다.");
      S.specials[template] = k; then();
    } };
}

function setSpecies(f: Forge, key: string) {
  const old = f.S;
  const S = E.empty();
  S.difficulty = old.difficulty; S.profile = old.profile; S.portrait = old.portrait; S.speciesRolls = old.speciesRolls; S.species = key;
  f.S = S; f.q = "";
}

function setCareer(f: Forge, id: string) {
  const S = f.S, next = R.careers.find((x: any) => x.id === id);
  if (next.priest) throw Error("이 사제 계열은 학생 마법사 단계를 마친 뒤 성장에서 진입합니다.");
  if (!E.careerAllowed(R, S, next)) throw Error("지금 종족이 선택할 수 없는 커리어입니다.");
  S.career = id; E.applyKnightOrigin(S, id);
  S.careerSkills = {}; S.startingTalent = null; S.wealth = null; S.bonusGear = []; S.bonus = E.STATS.map(() => 0);
  S.careerReward = S.careerOffer?.rolls.some((o: any) => (o.ids || [o.id]).includes(id)) ? S.careerOffer.reward : 0;
}

function randomCareerOffer(S: any) {
  if (R.origins?.[S.species] && !S.origin) throw Error("출신 지역을 먼저 고르세요.");
  const roll = E.die(100), ids = E.guideCareerOptions(R, S, roll).map((c: any) => c.id);
  if (!ids.length) throw Error("지역 표의 결과를 찾지 못했습니다.");
  return { roll, id: ids[0], ids };
}

/** Clears career-dependent choices when a species setting makes the current career illegal. */
function recheckCareer(S: any) {
  S.careerOffer = null; S.careerReward = 0; S.bonusGear = [];
  if (S.career && !E.careerAllowed(R, S, R.careers.find((c: any) => c.id === S.career))) { S.career = null; S.careerSkills = {}; S.startingTalent = null; S.bonus = E.STATS.map(() => 0); }
}

/** A click inside the forge ("fg-..."). Returns the finished character when creation is complete. */
export function forgeAct(f: Forge, name: string, el: HTMLElement): any | null {
  const S = f.S, k = el.dataset.k ?? "", i = Number(el.dataset.i ?? -1), d = Number(el.dataset.d ?? 0);
  f.msg = "";
  if (name === "step") { f.step = k as Step; f.pick = null; return null; }
  if (name === "photo-open") { f.photoOpen = true; return null; }
  if (name === "photo-cancel") { closePhoto(f); return null; }
  if (name === "photo-remove") { S.portrait = ""; return null; }
  if (name === "photo-save") {
    if (!f.photo) throw Error("사진을 먼저 고르세요.");
    paintPhoto(f);
    const canvas = document.querySelector("#fg-photo-canvas") as HTMLCanvasElement;
    let data = "";
    for (const q of [0.86, 0.72, 0.58, 0.44, 0.30]) { data = canvas.toDataURL("image/jpeg", q); if (data.length <= 180000) break; }
    E.validatePortrait(data);
    S.portrait = data;
    closePhoto(f);
    return null;
  }
  if (name === "pick") { const p = f.pick!; f.pick = null; p.then(k); return null; }
  if (name === "pick-free") { const v = (document.querySelector("#fg-free") as HTMLInputElement)?.value.trim(); if (!v) throw Error("전문 분야를 입력하세요."); const p = f.pick!; f.pick = null; p.then(v); return null; }
  if (name === "pick-cancel") { f.pick = null; return null; }
  if (name === "difficulty") { S.difficulty = Number(k); return null; }
  if (name === "roll-species") { const n = E.die(100), sp = E.getSpeciesRoll(n); S.speciesRolls.push({ roll: n, name: sp }); f.msg = `${n} · ${SP_KO[sp]} — 카드를 눌러 받아들이세요 (첫 결과면 행운 +1).`; return null; }
  if (name === "species") { if (S.species !== k) setSpecies(f, k); return null; }
  if (name === "class") { f.cls = k; return null; }
  if (name === "roll-career") { const offer = randomCareerOffer(S); S.careerOffer = { rolls: [offer], reward: S.careerOffer ? 0 : 2 }; return null; }
  if (name === "career-two") { const first = S.careerOffer.rolls[0]; S.careerOffer = { rolls: [first, randomCareerOffer(S), randomCareerOffer(S)], reward: S.careerOffer.reward === 2 ? 1 : 0 }; S.careerReward = 0; S.bonusGear = []; return null; }
  if (name === "career") { setCareer(f, k); return null; }
  if (name === "roll-stats") { S.statsRollCount++; S.statsMode = S.statsRollCount > 1 ? "reroll" : "first"; S.rolls = E.STATS.map(() => E.roll()); S.order = E.STATS.map((_: any, j: number) => j); S.bonus = E.STATS.map(() => 0); return null; }
  if (name === "point-stats") { S.statsMode = "point"; S.bonus = E.STATS.map(() => 0); return null; }
  if (name === "reorder") { if (S.statsRollCount === 1) { S.statsMode = "reorder"; S.bonus = E.STATS.map(() => 0); } return null; }
  if (name === "bonus") {
    const n = S.bonus[i] + d;
    if (n >= 0 && S.bonus.reduce((a: number, v: number) => a + v, 0) + d <= E.bonusBudget(S) && career(S).advance[E.STATS[i]] === 1) S.bonus[i] = n;
    return null;
  }
  if (name === "species-skill") {
    const n = S.speciesSkills.indexOf(k);
    if (n >= 0) S.speciesSkills.splice(n, 1);
    else if (S.speciesSkills.length < 5) withSpecial(f, k, () => S.speciesSkills.push(k));
    return null;
  }
  if (name === "career-skill") {
    const go = () => {
      const n = (S.careerSkills[k] || 0) + d, total = E.careerSkillRanks(S)[E.resolve(S, k)] || 0, spent = Object.values(S.careerSkills).reduce((a: any, b: any) => a + b, 0) as number;
      if (n < 0 || (d > 0 && (spent >= 8 || total >= 3))) return;
      if (E.base(k) === "Channelling" && !E.canChannel(S)) throw Error("가진 재능 때문에 마력 집중을 배울 수 없습니다.");
      if (n) S.careerSkills[k] = n; else delete S.careerSkills[k];
    };
    if (d > 0) withSpecial(f, k, go); else go();
    return null;
  }
  if (name === "species-talent") {
    const slot = el.dataset.slot!;
    const conflict = E.talentConflict({ ...S, speciesChoices: { ...S.speciesChoices, [slot]: k } }, k);
    if (conflict) throw Error(conflict);
    withSpecial(f, k, () => { S.speciesChoices[slot] = k; });
    return null;
  }
  if (name === "random-talents") {
    if (S.randomTalents.length) return null;
    const count = E.speciesProfile(S).random, owned = new Set(E.selectedTalents(S).map(E.canonical));
    for (let j = 0; j < count; j++) { let n: number, t: string; do { n = E.die(100); t = E.RANDOM_TALENTS.find(([max]: any) => n <= max)[1]; } while (owned.has(t)); owned.add(t); S.randomTalents.push({ roll: n, name: t }); }
    return null;
  }
  if (name === "starting-talent") {
    const conflict = E.talentConflict({ ...S, startingTalent: null }, k);
    if (conflict) throw Error(conflict);
    withSpecial(f, k, () => { if (!E.canTalent(R, { ...S, startingTalent: null }, E.resolve(S, k))) throw Error("이미 가졌거나 함께 가질 수 없는 재능입니다."); S.startingTalent = k; });
    return null;
  }
  if (name === "gear-choice") { f.pick = { title: gearText(k), free: false, options: E.templateChoices(k).map((t: string) => ({ value: t, label: gearText(t) })), then: v => { S.gearChoices[k] = v; } }; return null; }
  if (name === "bonus-gear") { const n = S.bonusGear.indexOf(k); if (d < 0 && n >= 0) S.bonusGear.splice(n, 1); else if (d > 0 && S.bonusGear.length < S.careerReward) S.bonusGear.push(k); return null; }
  if (name === "wealth") { if (S.wealth === null) { const l = career(S).levels[0]; S.wealth = l.tier === "Brass" ? 20 + E.roll(l.standing * 2) : l.tier === "Silver" ? 10 + E.roll(l.standing) : 2 + l.standing; } return null; }
  if (name === "appearance") { const sp = E.speciesProfile(S), inches = sp.height[0] + E.roll(sp.height[1]); if (!S.longbeard) S.profile.age = String(sp.age[0] + E.roll(sp.age[1])); S.profile.height = (inches * 2.54).toFixed(1) + " cm"; return null; }
  if (name === "finalize") {
    if (!String(S.profile.name || "").trim()) throw Error("이름을 정해 주세요.");
    E.finalize(R, S);
    autoEquip(S);
    S.trained = S.trained || {};
    return S;
  }
  return null;
}

// ---------------------------------------------------------------- portrait (the workshop's editor, same limits)

function closePhoto(f: Forge) {
  if (f.photo?.url) URL.revokeObjectURL(f.photo.url);
  f.photo = null; f.photoOpen = false;
}

/** Reads the chosen picture: JPEG, PNG or WebP up to 12 MB and 40 megapixels, as the workshop did. */
export async function loadPhoto(f: Forge, file: File | undefined) {
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12000000 || file.size === 0) throw Error("12 MB 이하의 JPEG·PNG·WebP 사진을 고르세요.");
  const url = URL.createObjectURL(file), img = new Image();
  try { await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(Error("사진을 읽을 수 없습니다. 다른 파일을 고르세요.")); img.src = url; }); }
  catch (e) { URL.revokeObjectURL(url); throw e; }
  if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 40000000) { URL.revokeObjectURL(url); throw Error("사진 해상도가 너무 큽니다. 4천만 화소 이하로 줄여 주세요."); }
  if (f.photo?.url) URL.revokeObjectURL(f.photo.url);
  f.photo = { img, url, zoom: 1, x: 50, y: 50 };
}

/** Draws the framed picture on the 450x600 preview (the same crop is what gets saved). */
export function paintPhoto(f: Forge | null) {
  const canvas = document.querySelector("#fg-photo-canvas") as HTMLCanvasElement | null;
  if (!f?.photo || !canvas) return;
  const { img, zoom, x, y } = f.photo, ctx = canvas.getContext("2d");
  if (!ctx) throw Error("이 브라우저에서는 사진 편집을 쓸 수 없습니다.");
  const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * zoom, w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  ctx.fillStyle = "#ece6da"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, (canvas.width - w) * x / 100, (canvas.height - h) * y / 100, w, h);
}

export function photoView(f: Forge, art: (sp: string) => string) {
  const S = f.S, shown = S.portrait || art(S.species);
  const editor = f.photoOpen ? `<div class="fg-photo-edit">
      <label class="fg-field">사진 파일<input type="file" accept="image/jpeg,image/png,image/webp" data-fg="photo-file"></label>
      <p class="muted">${f.photo ? "미리보기처럼 잘라 저장합니다. 원본 파일은 바뀌지 않습니다." : "12 MB 이하 JPEG·PNG·WebP를 고르세요."}</p>
      ${f.photo ? `<div class="fg-photo-crop"><canvas id="fg-photo-canvas" width="450" height="600"></canvas>
        <div class="fg-photo-sliders">
          <label class="fg-field">확대율<input type="range" min="1" max="3" step="0.05" value="${f.photo.zoom}" data-fg="photo-zoom"></label>
          <label class="fg-field">좌우 위치<input type="range" min="0" max="100" step="1" value="${f.photo.x}" data-fg="photo-x"></label>
          <label class="fg-field">상하 위치<input type="range" min="0" max="100" step="1" value="${f.photo.y}" data-fg="photo-y"></label>
        </div></div>` : ""}
      <div class="row">${btn("photo-cancel", "취소")}${btn("photo-save", "이 사진으로 정하기", { cls: "primary", off: !f.photo })}</div></div>` : "";
  return `<div class="fg-block fg-photo"><div class="fg-photo-frame" style="background-image:url('${attr(shown)}')">${S.portrait ? "" : `<small>기본 그림</small>`}</div>
    <div><h3>초상화</h3><p class="muted">사진을 고르고 위치·확대율을 맞추세요. 모험 내내 이 초상화가 쓰입니다. 넣지 않으면 직업·종족 기본 그림이 나옵니다.</p>
      <div class="row">${btn("photo-open", S.portrait ? "사진 바꾸기" : "사진 넣기", { cls: "primary" })}${S.portrait ? btn("photo-remove", "사진 지우기") : ""}</div>
      <small class="muted">JPEG · PNG · WebP / 캐릭터 저장 파일에도 함께 들어갑니다.</small></div></div>${editor}`;
}

/** Selects and text fields inside the forge (data-fg="..."). */
export function forgeInput(f: Forge, el: HTMLInputElement | HTMLSelectElement) {
  const S = f.S, id = el.dataset.fg!, v = el.value, on = (el as HTMLInputElement).checked;
  if (id === "q") { f.q = v; return; }
  if (id === "photo-zoom" || id === "photo-x" || id === "photo-y") { if (f.photo) { (f.photo as any)[id.slice(6)] = Number(v); paintPhoto(f); } return; }
  if (id.startsWith("profile-")) { S.profile[id.slice(8)] = v; return; }
  if (id === "point") { const n = Number(v); if (!Number.isInteger(n) || n < 4 || n > 16) throw Error("각 능력치에는 4~16점만 배분할 수 있습니다."); S.points[Number(el.dataset.i)] = n; return; }
  if (id === "order") { const i = Number(el.dataset.i), j = Number(v), other = S.order.indexOf(j), prev = S.order[i]; S.order[i] = j; S.order[other] = prev; return; }
  if (id === "origin") {
    if (S.career === "elf-dragon-prince" && v !== "Caledor") throw Error("드래곤 프린스의 출신지는 칼레도르로 고정됩니다.");
    S.origin = v || null;
    if (S.species === "Dwarf") { S.dwarfOriginRules = true; S.speciesSkills = []; S.speciesChoices = {}; }
    S.careerOffer = null; S.careerReward = 0; S.bonusGear = []; return;
  }
  if (id === "halfling-clan") { S.halflingClan = v || null; S.speciesSkills = []; S.speciesChoices = {}; S.randomTalents = []; recheckCareer(S); return; }
  if (id === "halfling-home") { S.halflingHome = v; recheckCareer(S); return; }
  if (id === "badger-approved") { S.badgerRiderApproved = on; recheckCareer(S); return; }
  if (id === "badger-warcry") { S.badgerWarcry = on; recheckCareer(S); return; }
  if (id === "wood-kindred") { S.woodKindred = v; S.woodKindredApproved = false; recheckCareer(S); return; }
  if (id === "wood-kindred-approved") { S.woodKindredApproved = on; return; }
  if (id.startsWith("dwarf-gear-")) { const key = id.slice(11); if (key === "enable") S.dwarfGear.enabled = on; else S.dwarfGear[key] = v; S.careerSkills = {}; return; }
}

// ---------------------------------------------------------------- views

const select = (id: string, label: string, choices: [string, string][], value: string) =>
  `<label class="fg-field">${esc(label)}<select data-fg="${id}">${choices.map(([k, n]) => `<option value="${attr(k)}" ${k === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
const check = (id: string, label: string, on: boolean) => `<label class="fg-check"><input type="checkbox" data-fg="${id}" ${on ? "checked" : ""}> ${esc(label)}</label>`;

function speciesExtras(S: any) {
  const out: string[] = [];
  const origins = R.origins?.[S.species];
  if (origins) out.push(select("origin", "출신 지역", [["", "출신 지역 고르기"], ...origins.map((o: any) => [o.id, o.name] as [string, string])], S.origin || ""));
  if (S.species === "Dwarf") {
    const o = CREATION_GUIDE.dwarfOrigins[S.origin];
    if (o) out.push(`<p class="muted">${esc(o.summary)}</p>`);
    const g = S.dwarfGear;
    out.push(check("dwarf-gear-enable", "드워프 장비 대체 적용 (한손 무기·기병 무기·활을 드워프 무기로)", g.enabled));
    if (g.enabled) out.push(`<div class="row">${select("dwarf-gear-hand", "한손 무기", [["Dwarf Axe", "드워프 도끼"], ["Dwarf Warhammer", "드워프 워해머"]], g.hand)}${select("dwarf-gear-duel", "기병·펜싱·패리 무기", [["Shield", "방패"], ["Pistol", "권총과 탄약"]], g.duel)}${select("dwarf-gear-bow", "활과 화살", [["Dwarf Crossbow", "드워프 석궁"], ["Dwarf Handgun", "드워프 핸드건"]], g.bow)}</div>`);
  }
  if (S.species === "Wood Elf") {
    out.push(select("wood-kindred", "출신·혈족", Object.entries(CREATION_GUIDE.kindreds).map(([id, k]: any) => [id, k.name]), S.woodKindred));
    const k = CREATION_GUIDE.kindreds[S.woodKindred];
    if (k) out.push(`<p class="muted">${esc(k.summary)}</p>`);
    if (S.woodKindred === "cityborn") out.push(check("wood-kindred-approved", "도시태생 혈족으로 하이엘프 커리어표를 쓴다", S.woodKindredApproved));
  }
  if (S.species === "Halfling") {
    out.push(select("halfling-home", "출신", [["Mootland", "무트랜드"], ["Other", "라이클란트 등 무트 밖"]], S.halflingHome));
    out.push(select("halfling-clan", "씨족 (선택 규칙)", [["", "기본 종족 기술·재능"], ...Object.entries(CREATION_GUIDE.halflingClans).map(([id, c]: any) => [id, c.name] as [string, string])], S.halflingClan || ""));
    const clan = CREATION_GUIDE.halflingClans[S.halflingClan];
    if (clan) out.push(`<p class="muted">${esc(clan.summary)}</p>`);
    if (S.halflingHome === "Mootland") out.push(check("badger-approved", "오소리 기수의 존재를 납득시켰다", S.badgerRiderApproved), check("badger-warcry", "오소리의 전투 함성을 재현했다", S.badgerWarcry));
  }
  return out.length ? `<div class="card fg-extra">${out.join("")}</div>` : "";
}

function speciesStep(f: Forge, art: (sp: string) => string) {
  const S = f.S, sp = S.species ? E.speciesProfile(S) : null;
  const diff = E.DIFFICULTIES.map((d: any) => `<button class="fg-chip ${S.difficulty === d.id ? "on" : ""}" data-act="fg-difficulty" data-k="${d.id}">${esc(d.name)} · 시작 경험치 ${d.xp.toLocaleString()}</button>`).join("");
  const cards = Object.entries(E.SPECIES).map(([key, x]: any) => `<button class="fg-species ${S.species === key ? "on" : ""}" data-act="fg-species" data-k="${attr(key)}">
      <span class="fg-art" style="background-image:url('${art(key)}')"></span>
      <b>${esc(SP_KO[key])}</b><small>${esc(SP_DESC[key])}</small>
      <span class="fg-facts"><span>이동 ${x.m}</span><span>운명 ${x.fate}</span><span>행운 ${x.fortune}</span></span></button>`).join("");
  const rolls = S.speciesRolls.length ? `<span class="muted">${S.speciesRolls.map((x: any, i: number) => `${i + 1}회: ${x.roll} · ${SP_KO[x.name]}`).join(" / ")}</span>` : "";
  return `<div class="fg-block"><h3>시작 난이도</h3><div class="row">${diff}</div><p class="muted">캐릭터를 완성하면 시작 경험치를 한 번 받습니다.</p></div>
    <div class="fg-block"><h3>종족</h3><div class="row">${btn("roll-species", S.speciesRolls.length ? "종족 다시 굴리기" : "종족 무작위 · D100", { cls: "primary" })}${rolls}</div>
      <div class="fg-species-grid">${cards}</div></div>
    ${S.species ? speciesExtras(S) : ""}
    ${sp ? `<div class="fg-block"><h3>${esc(SP_KO[S.species])}의 시작 능력</h3>
      <p>언어: ${sp.languages.map((x: string) => tr(`Language (${x})`) + " +30").join(" · ")}</p>
      <p>종족 기술: 목록에서 서로 다른 5개를 골라 각 +5</p>
      <p>재능: ${sp.talents.map((arr: string[]) => arr.map(t => I18N.talentName(t)).join(" 또는 ")).join(" · ")}${sp.random ? ` · 무작위 ${sp.random}개` : ""}</p>
      ${S.speciesRolls.length === 1 && S.speciesRolls[0].name === S.species ? `<p class="fg-good">첫 무작위 결과를 받아들였습니다 — 행운 +1</p>` : ""}</div>` : ""}`;
}

function careerStep(f: Forge) {
  const S = f.S;
  if (!S.species) return `<p class="muted">먼저 종족을 고르세요.</p>`;
  const list = R.careers.filter((x: any) => E.careerAllowed(R, S, x) && !x.priest)
    .filter((x: any) => (f.cls === "all" || x.class === f.cls) && (!f.q || `${careerName(x.id)} ${x.name} ${CLASS_KO[x.class]}`.toLowerCase().includes(f.q.toLowerCase())));
  const c = career(S);
  const offer = S.careerOffer ? `<div class="fg-block"><h3>무작위 커리어 제안</h3><div class="row">${S.careerOffer.rolls.flatMap((o: any) => (o.ids || [o.id]).map((id: string) =>
      `<button class="fg-chip ${S.career === id ? "on" : ""}" data-act="fg-career" data-k="${attr(id)}">${o.roll} · ${esc(careerName(id))}</button>`)).join("")}</div>
      <p class="muted">${S.careerOffer.reward === 2 ? "첫 결과를 고르면 2단계 장비 2개를 더 받습니다." : S.careerOffer.reward === 1 ? "세 제안 중에서 고르면 2단계 장비 1개를 더 받습니다." : "다시 굴린 결과에는 추가 장비가 없습니다."} 목록에서 직접 고르면 추가 장비는 없습니다.</p></div>` : "";
  const tabs = [["all", "전체"], ...Object.entries(CLASS_KO)].map(([k, v]) => `<button class="fg-chip ${f.cls === k ? "on" : ""}" data-act="fg-class" data-k="${k}">${esc(v)}</button>`).join("");
  const cards = list.map((x: any) => `<button class="fg-career ${S.career === x.id ? "on" : ""}" data-act="fg-career" data-k="${attr(x.id)}">
      <small>${esc(CLASS_KO[x.class])} · ${status(x.levels[0])}</small><b>${esc(careerName(x.id))}</b><small class="muted">${esc(x.name)}</small>
      <span class="fg-tags">${Object.entries(x.advance).filter(([, l]) => l === 1).map(([k]) => esc(STAT_KO[k])).join(" · ")}</span></button>`).join("") || `<p class="muted">검색 결과가 없습니다.</p>`;
  return `${R.origins?.[S.species] && !S.origin ? `<p class="fg-warn">무작위 커리어를 굴리려면 종족 단계에서 출신 지역을 먼저 고르세요.</p>` : ""}
    <div class="row">${btn("roll-career", S.careerOffer ? "커리어 다시 제안받기" : "커리어 무작위 · D100", { cls: "primary" })}
      ${S.careerOffer && S.careerOffer.rolls.length === 1 ? btn("career-two", "첫 결과 거절 · 두 번 더 굴리기") : ""}</div>
    ${offer}
    ${c ? `<div class="fg-block"><h3>${esc(careerName(c.id))}</h3><p class="muted">${esc(c.summary || "")}</p>
      <div class="fg-path">${c.levels.map((l: any, i: number) => `<span class="${i === 0 ? "on" : ""}"><small>${i + 1}단계 · ${status(l)}</small>${esc(levelName(c.id, i + 1))}</span>`).join("")}</div>
      <p class="muted">1단계 성장 능력치: ${Object.entries(c.advance).filter(([, l]) => l === 1).map(([k]) => STAT_KO[k]).join(" · ")}</p></div>` : ""}
    <div class="row" style="margin:8px 0"><input data-fg="q" placeholder="커리어 이름 검색" value="${attr(f.q)}"></div>
    <div class="row">${tabs}</div>
    <div class="fg-career-grid">${cards}</div>`;
}

function statsStep(f: Forge) {
  const S = f.S, c = career(S);
  if (!S.species || !c) return `<p class="muted">먼저 종족과 커리어를 고르세요.</p>`;
  const b = E.bonusBudget(S), used = S.bonus.reduce((a: number, v: number) => a + v, 0);
  const eligible = Object.entries(c.advance).filter(([, l]) => l === 1).map(([k]) => k), v = totals(S), sp = E.speciesProfile(S);
  const mode = ({ first: "첫 굴림 유지", reorder: "첫 결과 재배치", reroll: "재굴림 후 자유 배치", point: "100점 직접 배분" } as Record<string, string>)[S.statsMode] ?? "";
  return `<p class="muted">종족 보정에 2d10을 더합니다. 첫 굴림을 그대로 쓰면 +6, 재배치하면 +3을 1단계 커리어 능력치에 나눠 줍니다. 재굴림과 100점 배분은 추가 보너스가 없습니다.</p>
    <div class="row">${btn("roll-stats", S.rolls.length ? "능력치 재굴림 · 보너스 없음" : "첫 능력치 굴림 · 2d10 × 10", { cls: "primary" })}${btn("point-stats", "100점 직접 배분")}${S.rolls.length && S.statsRollCount === 1 ? btn("reorder", "첫 결과 재배치") : ""}</div>
    ${S.statsMode ? `<p class="fg-note">${mode}${S.statsMode === "point" ? ` · 배분 합계 <b>${S.points.reduce((a: number, x: number) => a + x, 0)} / 100</b> · 각 4~16점` : S.statsMode === "first" ? " · 순서 고정" : " · 항목을 바꾸면 서로 자리를 바꿉니다"}${b ? `<br>커리어 보너스 <b>${used} / ${b}</b> · ${eligible.map(k => STAT_KO[k]).join(", ")}` : ""}</p>` : ""}
    <div class="fg-stats">${E.STATS.map((k: string, i: number) => `<div class="fg-stat ${eligible.includes(k) ? "on" : ""}">
      <span>${esc(STAT_KO[k])}</span><b>${S.statsMode ? v[i] : "—"}</b><small class="muted">종족 ${sp.mod[i]}</small>
      ${S.statsMode === "point" ? `<input type="number" min="4" max="16" value="${S.points[i]}" data-fg="point" data-i="${i}">`
        : S.statsMode && S.statsMode !== "first" ? `<select data-fg="order" data-i="${i}">${S.rolls.map((n: number, j: number) => `<option value="${j}" ${S.order[i] === j ? "selected" : ""}>${j + 1}번 · ${n}</option>`).join("")}</select>`
        : S.statsMode ? `<small class="muted">주사위 ${S.rolls[i]}</small>` : ""}
      ${b && eligible.includes(k) ? `<span class="fg-step"><button data-act="fg-bonus" data-i="${i}" data-d="-1" ${!S.bonus[i] ? "disabled" : ""}>−</button>+${S.bonus[i]}<button data-act="fg-bonus" data-i="${i}" data-d="1" ${used >= b ? "disabled" : ""}>+</button></span>` : ""}</div>`).join("")}</div>`;
}

function skillsStep(f: Forge) {
  const S = f.S, c = career(S);
  if (!S.species || !c) return `<p class="muted">먼저 종족과 커리어를 고르세요.</p>`;
  const sp = E.speciesProfile(S), spent = Object.values(S.careerSkills).reduce((a: any, b: any) => a + b, 0) as number, initial = E.careerSkillRanks(S);
  const rowSpecies = sp.skills.map((t: string) => { const on = S.speciesSkills.includes(t); return `<div class="fg-row ${on ? "on" : ""}"><span>${esc(tr(t))}</span><b>${skillScore(S, t)}</b>
      <button data-act="fg-species-skill" data-k="${attr(t)}" ${!on && S.speciesSkills.length >= 5 ? "disabled" : ""}>${on ? "선택됨" : "선택"}</button></div>`; }).join("");
  const rowCareer = c.levels[0].skills.map((t: string) => { const key = E.resolve(S, t), n = S.careerSkills[t] || 0, total = initial[key] || 0, noCh = E.base(key) === "Channelling" && !E.canChannel(S);
    return `<div class="fg-row ${n ? "on" : ""}"><span>${esc(tr(S.specials[t] || t))}</span><b>${skillScore(S, t)}</b>
      <span class="fg-step"><button data-act="fg-career-skill" data-k="${attr(t)}" data-d="-1" ${!n ? "disabled" : ""}>−</button>${n}<button data-act="fg-career-skill" data-k="${attr(t)}" data-d="1" ${spent >= 8 || total >= 3 || noCh ? "disabled" : ""}>+</button></span></div>`; }).join("");
  return `<p class="muted">종족 기술 5개에 각 +5, 1단계 커리어 기술에 성장 8회(+5씩)를 나눕니다. 한 기술에 최대 3회까지입니다.</p>
    <div class="fg-block"><h3>유창한 언어</h3><p>${sp.languages.map((l: string) => `${tr(`Language (${l})`)} ${skillScore(S, `Language (${l})`)}`).join(" · ")}</p></div>
    <div class="grid2"><div class="fg-block"><h3>종족 기술 <small class="muted">${S.speciesSkills.length} / 5</small></h3>${rowSpecies}</div>
      <div class="fg-block"><h3>커리어 기술 <small class="muted">${spent} / 8</small></h3>${rowCareer}</div></div>`;
}

function talentCard(S: any, t: string, on: boolean, button: string) {
  return `<div class="fg-talent ${on ? "on" : ""}"><b>${esc(talentLabel(S, t))}</b><small class="muted">${esc(E.resolve(S, t))}</small><p>${esc(talentSummary(t))}</p>${button}</div>`;
}

function talentsStep(f: Forge) {
  const S = f.S, c = career(S);
  if (!S.species || !c) return `<p class="muted">먼저 종족과 커리어를 고르세요.</p>`;
  const sp = E.speciesProfile(S);
  const fixed = sp.talents.filter((arr: string[]) => arr.length === 1).map((arr: string[]) => talentCard(S, arr[0], true, "")).join("");
  const pairs = sp.talents.map((arr: string[], i: number) => arr.length === 1 ? ""
    : `<div class="fg-pair"><h4>둘 중 하나</h4><div class="fg-talents">${arr.map(t => talentCard(S, t, S.speciesChoices[i] === t,
        `<button data-act="fg-species-talent" data-slot="${i}" data-k="${attr(t)}">${S.speciesChoices[i] === t ? "선택됨" : "이 재능"}</button>`)).join("")}</div></div>`).join("");
  const species = `${fixed ? `<div class="fg-talents">${fixed}</div>` : ""}${pairs}`;
  const random = sp.random ? `<div class="fg-block"><h3>무작위 재능 ${sp.random}개 ${btn("random-talents", S.randomTalents.length ? "결정됨" : "D100으로 결정", { cls: "primary", off: !!S.randomTalents.length })}</h3>
      <div class="fg-talents">${S.randomTalents.map((t: any) => talentCard(S, t.name, true, `<small class="muted">D100 ${t.roll}</small>`)).join("")}</div></div>` : "";
  const start = c.levels[0].talents.map((t: string) => {
    const on = S.startingTalent === t, bad = !on && (!E.canTalent(R, { ...S, startingTalent: null }, E.resolve(S, t)) || E.talentConflict({ ...S, startingTalent: null }, t));
    return talentCard(S, t, on, `<button data-act="fg-starting-talent" data-k="${attr(t)}" ${bad ? "disabled" : ""}>${on ? "선택됨" : "선택"}</button>`);
  }).join("");
  return `<div class="fg-block"><h3>종족 재능</h3>${species}</div>${random}
    <div class="fg-block"><h3>시작 커리어 재능 · 하나</h3><div class="fg-talents">${start}</div>${!S.startingTalent ? `<p class="fg-warn">시작 커리어 재능을 하나 골라야 완성할 수 있습니다.</p>` : ""}</div>`;
}

function gearStep(f: Forge) {
  const S = f.S, c = career(S);
  if (!S.species || !c) return `<p class="muted">먼저 종족과 커리어를 고르세요.</p>`;
  const l = c.levels[0];
  const list = (gear: string[]) => gear.map(t => `<span class="fg-gear">${esc(gearText(S.gearChoices[t] || t))}${E.templateChoices(t).length > 1 ? ` <button class="quiet" data-act="fg-gear-choice" data-k="${attr(t)}">${S.gearChoices[t] ? "변경" : "고르기"}</button>` : ""}</span>`).join("");
  const groups: [string, string[]][] = [["모든 캐릭터", ["Clothing", "Dagger", "Pouch"]], [`클래스 · ${CLASS_KO[c.class]}`, E.CLASS_GEAR[c.class]], [`커리어 · ${levelName(S.career, 1)}`, l.trappings]];
  const reward = S.careerReward ? `<div class="fg-block"><h3>무작위 커리어 보상 <small class="muted">${S.bonusGear.length} / ${S.careerReward}</small></h3><p class="muted">2단계 장비에서 ${S.careerReward}개를 고릅니다.</p>
      ${c.levels[1].trappings.map((t: string) => `<div class="fg-row"><span>${esc(gearText(S.gearChoices[t] || t))}</span><span>${E.templateChoices(t).length > 1 ? `<button class="quiet" data-act="fg-gear-choice" data-k="${attr(t)}">${S.gearChoices[t] ? "변경" : "고르기"}</button>` : ""}</span><span class="fg-step"><button data-act="fg-bonus-gear" data-k="${attr(t)}" data-d="-1" ${!S.bonusGear.includes(t) ? "disabled" : ""}>−</button>${S.bonusGear.filter((x: string) => x === t).length}<button data-act="fg-bonus-gear" data-k="${attr(t)}" data-d="1" ${S.bonusGear.length >= S.careerReward ? "disabled" : ""}>+</button></span></div>`).join("")}</div>` : "";
  const coin = l.tier === "Brass" ? "브라스 페니" : l.tier === "Silver" ? "실버 실링" : "골드 크라운";
  return `${groups.map(([n, g]) => `<div class="fg-block"><h3>${esc(n)}</h3><div class="fg-gears">${list(g)}</div></div>`).join("")}${reward}
    <div class="fg-block"><h3>시작 재산 · ${status(l)} ${btn("wealth", S.wealth === null ? "굴리기" : "결정됨", { cls: "primary", off: S.wealth !== null })}</h3>
      <p class="muted">${l.tier === "Brass" ? `20 + ${2 * l.standing}d10 브라스 페니` : l.tier === "Silver" ? `10 + ${l.standing}d10 실버 실링` : `2 + ${l.standing} 골드 크라운`}</p>
      ${S.wealth !== null ? `<p><b style="font-size:22px">${S.wealth}</b> ${coin}</p>` : ""}</div>`;
}

function backgroundStep(f: Forge, art: (sp: string) => string) {
  const S = f.S;
  if (!S.species) return `<p class="muted">먼저 종족을 고르세요.</p>`;
  const issues: string[] = E.validate(R, S);
  if (!String(S.profile.name || "").trim()) issues.unshift("이름을 정해 주세요.");
  const field = (k: string, label: string) => `<label class="fg-field">${label}<input data-fg="profile-${k}" value="${attr(S.profile[k])}" maxlength="200"></label>`;
  const gender = `<label class="fg-field">성별<select data-fg="profile-gender"><option value="male" ${S.profile.gender !== "female" ? "selected" : ""}>남성</option><option value="female" ${S.profile.gender === "female" ? "selected" : ""}>여성</option></select></label>`;   // the battle stand follows it (2026-12-10)
  return `${photoView(f, art)}<div class="fg-block"><div class="row">${field("name", "이름")}${gender}${field("age", "나이")}${field("height", "키")}${btn("appearance", "종족 기준 나이·키 굴리기")}</div>
      <div class="row">${field("eyes", "눈 색")}${field("hair", "머리 색")}${field("faith", "신앙")}</div>
      <label class="fg-field wide">개인 야망<input data-fg="profile-ambition" value="${attr(S.profile.ambition)}" maxlength="200"></label></div>
    <div class="fg-block"><h3>완성</h3>${issues.length ? `<ul class="fg-issues">${issues.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="fg-good">모든 단계를 마쳤습니다.</p>`}
      ${btn("finalize", "캐릭터 완성", { cls: "primary", off: !!issues.length })}</div>`;
}

/** Summary column: the character as it stands. */
function summary(S: any) {
  const c = career(S), v = S.statsMode ? totals(S) : null, d = E.derived(S), sp = S.species ? E.speciesProfile(S) : null;
  return `<div class="card fg-summary"><small class="muted">만드는 중</small><h3>${esc(S.profile.name || "이름 없는 모험가")}</h3>
    <p class="muted">${S.species ? esc(SP_KO[S.species]) : "종족 미선택"}${c ? ` · ${esc(careerName(c.id))}` : ""}</p>
    <div class="fg-mini">${E.STATS.map((k: string, i: number) => `<span><small>${esc(STAT_KO[k])}</small>${v ? v[i] : "—"}</span>`).join("")}</div>
    <p class="muted" style="font-size:12px">운드 ${v ? d.wounds : "—"} · 운명 ${sp ? d.fate : "—"} · 행운 ${sp ? d.fortune : "—"} · 이동 ${sp ? d.movement : "—"}</p>
    <p class="muted" style="font-size:12px">${E.difficulty(S).name} · 시작 경험치 ${E.difficulty(S).xp.toLocaleString()}</p>
    <div class="fg-progress">종족 기술 ${S.speciesSkills.length}/5 · 커리어 기술 ${Object.values(S.careerSkills).reduce((a: any, b: any) => a + b, 0)}/8 · 시작 재능 ${S.startingTalent ? "✔" : "—"}</div></div>`;
}

function pickView(p: Pick) {
  return `<div class="card fg-pick"><h3>${esc(p.title)}</h3>
    ${p.free ? `<div class="row"><input id="fg-free" placeholder="전문 분야 (룰북·GM이 허용한 것)" maxlength="100"><button class="primary" data-act="fg-pick-free">정하기</button></div>`
      : `<div class="row">${p.options.map(o => `<button class="fg-chip" data-act="fg-pick" data-k="${attr(o.value)}">${esc(o.label)}</button>`).join("")}</div>`}
    <button class="quiet" data-act="fg-pick-cancel">취소</button></div>`;
}

export function forgeView(f: Forge, head: string, art: (sp: string) => string) {
  const steps = STEPS.map(([id, label], i) => `<button class="fg-tab ${f.step === id ? "on" : ""}" data-act="fg-step" data-k="${id}">${i + 1}. ${label}</button>`).join("");
  const body = ({ species: () => speciesStep(f, art), career: () => careerStep(f), stats: () => statsStep(f), skills: () => skillsStep(f), talents: () => talentsStep(f), gear: () => gearStep(f), background: () => backgroundStep(f, art) })[f.step]();
  const idx = STEPS.findIndex(([id]) => id === f.step);
  const nav = `<div class="row" style="justify-content:space-between;margin-top:12px">
    ${idx > 0 ? `<button data-act="fg-step" data-k="${STEPS[idx - 1][0]}">← ${STEPS[idx - 1][1]}</button>` : "<span></span>"}
    ${idx < STEPS.length - 1 ? `<button class="primary" data-act="fg-step" data-k="${STEPS[idx + 1][0]}">${STEPS[idx + 1][1]} →</button>` : ""}</div>`;
  return `<div class="sheet fg">
    <div class="row" style="justify-content:space-between"><h2>${esc(head)} 만들기 <small class="muted">워해머 공방 규칙</small></h2><button class="quiet" data-act="fg-close">모험단 화면으로</button></div>
    <div class="fg-tabs">${steps}</div>
    ${f.msg ? `<p class="fg-note">${esc(f.msg)}</p>` : ""}
    ${f.pick ? pickView(f.pick) : ""}
    <div class="fg-layout"><div>${body}${nav}</div>${summary(f.S)}</div></div>`;
}
