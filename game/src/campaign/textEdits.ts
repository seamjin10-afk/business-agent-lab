/** The user's own text edits (data/text-edits.json, from the dialogue editor page): applied last, at load, over every
 *  generated table, so rebuilding events.json never loses them. Key: "<table>|<JSON path>", value: the new text. */
import TE from "./data/text-edits.json";

export function applyTextEdits(table: string, root: any): void {
  for (const [k, v] of Object.entries<string>((TE as any).edits || {})) {
    const i = k.indexOf("|");
    if (k.slice(0, i) !== table) continue;
    let path: (string | number)[];
    try { path = JSON.parse(k.slice(i + 1)); } catch { continue; }
    let t = root;
    for (const p of path.slice(0, -1)) t = t?.[p];
    const last = path[path.length - 1];
    if (t && typeof t[last] === "string") t[last] = v;
  }
}
/** Events and endings are lists: the first path step is the id. */
export function applyTextEditsById(table: string, list: any[]): void {
  applyTextEdits(table, Object.fromEntries(list.map(x => [x.id, x])));
}
