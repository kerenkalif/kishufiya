// The `running` fact of guide-at and located (platform decision 0227): the game runs and the target is a sprite on the stage.
// A fact only: the platform does not take the sprite's moving rect again while it holds. Never for a target outside the stage, never at rest.
export const runningTold = (stageBox, gameRuns) => Boolean(stageBox) && gameRuns === true;

// The target the ring is drawn at: while the game runs, a sprite on the stage keeps the ring where it was drawn at rest (the last non-running
// look of the same guide), so the ring does not fall with the sprite. \`held\` {id, found} is that last look; none (or another guide): the look as it is.
export const ringFoundOf = (held, id, found, runs) => (runs && held && held.id === id ? held.found : found);
