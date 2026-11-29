// Is a pointer down on the code workspace right now (a finger or mouse on the background to scroll, two fingers to
// pinch, a block drag)? The editor never moves the child's view under it (guide.js viewIdleMs, keep-visible.js).
// Only the pointers pressed on the workspace count; a lift or a cancel anywhere ends one.
import {workspace} from './targets.js';

const down = new Set();

// -> true when the event changed what is held. `onWorkspace`: the press landed inside the workspace's svg.
export const trackPointer = (type, id, onWorkspace) => {
    if (type === 'pointerdown') {
        if (!onWorkspace) return false;
        down.add(id);
        return true;
    }
    if (type === 'pointerup' || type === 'pointercancel') return down.delete(id);
    return false;
};

export const pointerHeld = () => down.size > 0;
export const clearPointers = () => down.clear();

const onWorkspaceEl = target => {
    const ws = workspace();
    const svg = ws && ws.getParentSvg && ws.getParentSvg();
    return Boolean(svg && target && svg.contains && svg.contains(target));
};

let watching = false;
export const watchPointerHold = () => {
    if (watching) return;
    watching = true;
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
        window.addEventListener(type, e => {
            trackPointer(type, e.pointerId, onWorkspaceEl(e.target));
        }, {capture: true, passive: true});
    }
};
