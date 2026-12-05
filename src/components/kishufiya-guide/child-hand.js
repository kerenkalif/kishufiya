// Is the child's hand on something that is half done? One rule for both editors (SPEC-editor-base section 7): a DRAG past the
// threshold (a sprite on the stage, a sprite or a costume tile in a list), a stroke in the paint editor, the sound recorder. A tap
// on a sprite or a tile is NOT busy (it would delay every "press the sprite" step by the settle window). Every "on" has its "off":
// lift, cancel or the window losing focus.
const DRAG_SURFACES = [
    '[class*="stage_stage"]', // a sprite dragged on the stage
    '[class*="sprite-selector-item"]', // a sprite or a costume tile dragged in a list
];
const WINDOW_SURFACES = [
    '[class*="paint-editor"]', // the paint editor: a press there is a stroke
    '[class*="record-modal"]', // the sound recorder
    '[class*="sound-editor"]',
];
export const DRAG_SELECTOR = DRAG_SURFACES.join(',');
export const WINDOW_SELECTOR = WINDOW_SURFACES.join(',');
export const HAND_SELECTOR = DRAG_SURFACES.concat(WINDOW_SURFACES).join(',');
// How far (px) a press on a drag surface moves before it is a drag and not a tap (the same idea as kishufonet's drag threshold).
export const DRAG_THRESHOLD_PX = 8;

const down = new Set(); // presses that are busy now
const dragDown = new Set(); // of them, the ones that began on a drag surface and moved: a sprite, a tile in a list (a freeze puts these back)
const pending = new Map(); // presses on a drag surface that have not moved far enough yet: id -> {x, y}

// -> true when the event changed what is held. `kind`: where the press landed: 'drag' (a drag surface), 'window' (paint editor,
// recorder: busy at once) or falsy (elsewhere: nothing). `x`, `y`: the pointer's place (needed for 'drag' and for 'pointermove').
export const trackHand = (type, id, kind, x, y) => {
    if (type === 'pointerdown') {
        if (kind === 'window') {
            down.add(id);
            return true;
        }
        if (kind === 'drag') pending.set(id, {x, y});
        return false;
    }
    if (type === 'pointermove') {
        const p = pending.get(id);
        if (!p || Math.hypot(x - p.x, y - p.y) < DRAG_THRESHOLD_PX) return false;
        pending.delete(id);
        down.add(id);
        dragDown.add(id);
        return true;
    }
    if (type === 'pointerup' || type === 'pointercancel') {
        pending.delete(id);
        dragDown.delete(id);
        return down.delete(id);
    }
    return false;
};

export const handHeld = () => down.size > 0;
export const surfaceDragHeld = () => dragDown.size > 0;
export const clearHand = () => {
    down.clear();
    dragDown.clear();
    pending.clear();
};

let watching = false;
export const watchHand = () => {
    if (watching) return;
    watching = true;
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
        window.addEventListener(type, e => {
            const t = e.target;
            const closest = sel => Boolean(t && t.closest && t.closest(sel));
            const kind = type !== 'pointerdown' ? false : closest(WINDOW_SELECTOR) ? 'window' : closest(DRAG_SELECTOR) ? 'drag' : false;
            trackHand(type, e.pointerId, kind, e.clientX, e.clientY);
        }, {capture: true, passive: true});
    }
    window.addEventListener('blur', clearHand); // a lift outside the window never arrives
};

// The editor boxes that are open windows for the busy look only: the paint editor and the text field of an "ask" on the stage
// (the sound recorder is a modal, already the dialog). Opening or moving one is an operation half done.
export const openWindowBox = doc => {
    const el = doc.querySelector('[class*="paint-editor_editor-container"]') || doc.querySelector('[class*="question_question-container"]');
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return r && r.width > 0 && r.height > 0 ? r : null;
};
