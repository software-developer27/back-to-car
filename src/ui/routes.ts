// Which address shows the main screen (R17). Used before the engine starts (main.tsx) and on every
// route change (App.tsx), so both always agree.

/** True for `#/` and unknown addresses; false for History, Settings, Tips, About and the Inspector. */
export const isMainRoute = (hashOrPath: string): boolean => !/^#?\/(history|settings|tips|about|inspect)(\/|$)/.test(hashOrPath);
