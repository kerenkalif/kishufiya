// After the scroll position of a sprite's code is put back (containers/blocks.jsx onWorkspaceUpdate: a sprite
// switch or a refresh), the code area may show no block at all: the position was saved when the area had another
// size, or while it was hidden (iPad 29.11, "an empty code area, a refresh fixes it"). Then the view goes to the
// first script. Only the view moves, never a block. The decision is detect.js (anyRectInView, firstScriptId); this
// file reads the workspace and acts.
// The check runs after the restored transform is applied (next animation frame), and again whenever the code area
// changes size (it may be hidden or at no size when the position is put back), for WATCH_MS. A new restore (another
// sprite) or unmounting cancels the pending check: it never runs on another workspace.
import {codeArea, workspace} from './targets.js';
import {anyRectInView, firstScriptId} from './detect.js';
import {carriedNow} from './rects-dom.js';
import {pointerHeld} from './pointer-hold.js';

const RETRY_MS = 400; // one more look after the first, for a size that settles late
const WATCH_MS = 4000; // how long a size change of the code area is waited for

let pending = null; // {frame, timers, observer}

// -> true when the area could be judged (the check is over), false when there is no area yet.
const showFirstScriptIfNoneSeen = () => {
    const ws = workspace();
    if (!ws || !ws.getTopBlocks) return true;
    if (carriedNow() || pointerHeld()) return false; // the child is at it: look again later
    const tops = ws.getTopBlocks(false);
    if (!tops.length) return true;
    const area = codeArea();
    const rects = tops.map(b => b.getSvgRoot().getBoundingClientRect());
    const seen = anyRectInView(rects, area);
    if (seen === null) return false; // no area to judge by yet
    if (seen) return true;
    const rtl = Boolean(ws.RTL);
    const id = firstScriptId(tops.map(b => {
        const xy = b.getRelativeToSurfaceXY();
        return {id: b.id, x: rtl ? xy.x - b.width : xy.x, y: xy.y};
    }), rtl);
    if (id) ws.centerOnBlock(id);
    return true;
};

export const cancelKeepVisible = () => {
    if (!pending) return;
    if (pending.frame) cancelAnimationFrame(pending.frame);
    pending.timers.forEach(clearTimeout);
    if (pending.observer) pending.observer.disconnect();
    pending = null;
};

export const keepScriptsVisible = () => {
    cancelKeepVisible();
    const mine = {frame: 0, timers: [], observer: null};
    pending = mine;
    const look = () => {
        if (pending !== mine) return;
        // judged once: a later size change is the child's layout, not a restore to repair
        if (showFirstScriptIfNoneSeen()) cancelKeepVisible();
    };
    mine.frame = requestAnimationFrame(look); // after the transform is applied
    mine.timers.push(setTimeout(look, RETRY_MS));
    mine.timers.push(setTimeout(() => { if (pending === mine) cancelKeepVisible(); }, WATCH_MS));
    const ws = workspace();
    const svg = ws && ws.getParentSvg && ws.getParentSvg();
    if (svg && typeof ResizeObserver === 'function') {
        mine.observer = new ResizeObserver(look);
        mine.observer.observe(svg);
    }
};
