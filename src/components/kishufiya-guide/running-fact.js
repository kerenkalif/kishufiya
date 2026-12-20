// The `running` fact of guide-at, located and guide-missing (platform decision 0227): the game runs. A fact of the game for any target, found or not;
// the platform decides what it freezes (a sprite on the stage, place.ts runsOnStage; a stage sprite the game hides for a while is held).
export const runningTold = gameRuns => gameRuns === true;

// The target the ring is drawn at: while the game runs, a sprite on the stage keeps the ring where it was drawn at rest (the last non-running
// look of the same guide), so the ring does not fall with the sprite. \`held\` {id, found} is that last look; none (or another guide): the look as it is.
// `runs` is whether the game runs AND the target is a sprite on the stage (`found.stage`): the one rule of this editor's own ring.
export const ringFoundOf = (held, id, found, runs) => (runs && held && held.id === id ? held.found : found);
