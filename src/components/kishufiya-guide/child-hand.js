// Is the child's hand on something that is half done: a sprite in the stage or the sprite list, the paint editor, a sound being
// recorded? Every press on those surfaces is busy until its lift, cancel or the window losing focus (so an "on" always has its "off").
// The same rule scratchjr-web has (guide-busy on every child drag; SPEC-editor-base section 7).
const SURFACES = [
    '[class*="stage_stage"]', // a sprite dragged on the stage
    '[class*="sprite-selector-item"]', // a sprite or a costume tile dragged in a list
    '[class*="paint-editor"]', // the paint editor
    '[class*="record-modal"]', // the sound recorder
    '[class*="sound-editor"]',
];
export const HAND_SELECTOR = SURFACES.join(',');

const down = new Set();

// -> true when the event changed what is held. `onSurface`: the press landed on one of the surfaces.
export const trackHand = (type, id, onSurface) => {
    if (type === 'pointerdown') {
        if (!onSurface) return false;
        down.add(id);
        return true;
    }
    if (type === 'pointerup' || type === 'pointercancel') return down.delete(id);
    return false;
};

export const handHeld = () => down.size > 0;
export const clearHand = () => down.clear();

let watching = false;
export const watchHand = () => {
    if (watching) return;
    watching = true;
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
        window.addEventListener(type, e => {
            const t = e.target;
            trackHand(type, e.pointerId, Boolean(t && t.closest && t.closest(HAND_SELECTOR)));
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
