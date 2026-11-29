// After the scroll position of a sprite's code is put back (containers/blocks.jsx onWorkspaceUpdate: a sprite
// switch, a refresh, the tab shown again), the code area may show no block at all: the position was saved when
// the area had another size, or hidden (iPad 29.11, "an empty code area, a refresh fixes it"). Then the view goes
// to the first script. Only the view moves, never a block. The decision is detect.js (anyRectInView,
// firstScriptId); this file reads the workspace and acts.
import {codeArea, workspace} from './targets.js';
import {anyRectInView, firstScriptId} from './detect.js';

const RETRY_MS = 400; // the area may still be hidden or at no size when the position is put back: looked at once more

const showFirstScriptIfNoneSeen = () => {
    const ws = workspace();
    if (!ws || !ws.getTopBlocks || (ws.isDragging && ws.isDragging())) return;
    const tops = ws.getTopBlocks(false);
    if (!tops.length) return;
    const area = codeArea();
    const rects = tops.map(b => b.getSvgRoot().getBoundingClientRect());
    const seen = anyRectInView(rects, area);
    if (seen !== false) return; // seen, or no area to judge by yet
    const rtl = Boolean(ws.RTL);
    const id = firstScriptId(tops.map(b => {
        const xy = b.getRelativeToSurfaceXY();
        return {id: b.id, x: rtl ? xy.x - b.width : xy.x, y: xy.y};
    }), rtl);
    if (id) ws.centerOnBlock(id);
};

export const keepScriptsVisible = () => {
    showFirstScriptIfNoneSeen();
    setTimeout(showFirstScriptIfNoneSeen, RETRY_MS);
};
