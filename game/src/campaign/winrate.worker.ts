/** The pre-fight auto win rate, off the page's thread (user 2026-12-13: a boss's entrance stuttered while 40 mock
 *  battles ran beside it; one boss battle takes 0.1-0.8 s). Gets a saved run and the fight, answers after each battle. */
import * as G from "./engine";
import { autoBattle } from "./battle";

self.onmessage = (e: MessageEvent) => {
  const { key, json, anvil, fight, n } = e.data as { key: string; json: string; anvil: unknown; fight: G.FightRequest; n: number };
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const sim = G.load(json); (sim as any).anvilSupport = anvil;
    try { if (autoBattle(sim, fight, (i + 1) * 2654435761 >>> 0).winner === "allies") wins++; } catch { /* a failed sim counts as a loss */ }
    (self as any).postMessage({ key, wins, n: i + 1 });
  }
};
