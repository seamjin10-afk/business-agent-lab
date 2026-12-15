// Small inline icons for the resource bar (drawn here instead of requesting art).
const svg = (body: string, fill = "currentColor") =>
  `<svg class="ico" viewBox="0 0 24 24" fill="${fill}" stroke="#000" stroke-width="1.2" aria-hidden="true">${body}</svg>`;

export const ICON = {
  gold: svg(`<ellipse cx="12" cy="16" rx="8" ry="3.5"/><ellipse cx="12" cy="12" rx="8" ry="3.5"/><ellipse cx="12" cy="8" rx="8" ry="3.5" fill="#f3d27a"/>`, "#c9a24a"),
  // Empire: a two-headed eagle silhouette
  human: svg(`<path d="M12 6c-1-2-4-3-6-2 1 1 1 2 0 3-2 0-4 1-5 3 3 0 5 1 6 3l1 6 2-2 2 2 2-2 2 2 1-6c1-2 3-3 6-3-1-2-3-3-5-3-1-1-1-2 0-3-2-1-5 0-6 2z"/>`, "#cfc6b6"),
  // Dwarfs: hammer over an anvil
  dwarf: svg(`<rect x="4" y="16" width="16" height="4" rx="1"/><rect x="7" y="13" width="10" height="3"/><rect x="11" y="3" width="2.5" height="10"/><rect x="7" y="2" width="10" height="4" rx="1"/>`, "#c98a5a"),
  // Elves: phoenix
  elf: svg(`<path d="M12 21c-2-3-2-6 0-8-3 1-6 0-9-4 3 0 5 0 7 1-2-2-3-5-2-8 2 2 4 4 4 7 0-3 2-5 4-7 1 3 0 6-2 8 2-1 4-1 7-1-3 4-6 5-9 4 2 2 2 5 0 8z"/>`, "#8fc2e8"),
  // Doom: cracked skull
  doom: svg(`<path d="M12 3c-5 0-8 3-8 7 0 3 1 4 3 5v3h10v-3c2-1 3-2 3-5 0-4-3-7-8-7z"/><circle cx="9" cy="11" r="2" fill="#000"/><circle cx="15" cy="11" r="2" fill="#000"/><path d="M12 3l-1 3 2 2-1 3" fill="none" stroke="#000" stroke-width="1.4"/>`, "#b89ad8"),
  // Fame: laurel wreath
  fame: svg(`<path d="M7 19c-3-3-4-8-2-12M17 19c3-3 4-8 2-12" fill="none" stroke="#d5b878" stroke-width="2.2"/><circle cx="12" cy="19" r="2"/>`, "#d5b878"),
};
