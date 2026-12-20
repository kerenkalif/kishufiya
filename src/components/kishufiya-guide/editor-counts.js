// How often the editor does its heavy things, told to the platform as COUNTS (facts only), not as every event
// (platform bug #112, the flicker: the black box needs how many times the code area was resized and the game
// serialized, not when). One message on the editor -> lesson channel, every COUNT_WINDOW (ms) and only when non-zero:
//   editor-counts {windowMs, reserves, resizes, resizeFailures, projectJsons, projectSends, workspaceUpdates}
//   reserves: a change of the reserved strips (guide.js applyReserve) put on the workspace
//   resizes: ws.resize() calls made for it; resizeFailures: those that threw (the next area tick tries again)
//   projectJsons: vm.toJSON() runs for the lesson's `project` (kishufiya.jsx sendProject)
//   projectSends: `project` messages posted
//   workspaceUpdates: the vm's 'workspaceUpdate' (a sprite opened or a project loaded into the code area)
// Counting changes no behaviour: a count is added to, nothing reads it but the timer here.
export const COUNT_WINDOW = 10000;
const KINDS = ['reserves', 'resizes', 'resizeFailures', 'projectJsons', 'projectSends', 'workspaceUpdates'];
const zero = () => Object.fromEntries(KINDS.map(kind => [kind, 0]));
let counts = zero();

export const count = kind => {
    if (kind in counts) counts[kind]++;
};

// The message for what was counted since the last one, and the counts start again; null when nothing was counted.
export const takeCounts = (windowMs = COUNT_WINDOW) => {
    const taken = counts;
    counts = zero();
    if (!KINDS.some(kind => taken[kind] > 0)) return null;
    return {type: 'editor-counts', windowMs, ...taken};
};

let timer = null;
export const watchCounts = (send, setTimer = setInterval) => {
    if (timer) return;
    timer = setTimer(() => {
        const msg = takeCounts();
        if (msg) send(msg);
    }, COUNT_WINDOW);
};
