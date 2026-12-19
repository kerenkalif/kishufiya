// The veil (guide.js drawVeil, the one owner of what it covers) never covers an open window: a window left open after a question
// (a library, the variable window) must keep its closer reachable in every freeze, and the gate (freeze-gate.js isWindowCloser) can only
// let a press through that reaches the closer's own element. The cut is the window's box only for the veil: the gate's holes stay as they were,
// so everything else of the window is still stopped by the gate. Pure: the document in, boxes out.
export const OPEN_WINDOW_SELECTOR = '[class*="modal_modal-content_"]';

export const openWindowRect = doc => {
    const el = doc.querySelector(OPEN_WINDOW_SELECTOR);
    const r = el && el.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? r : null;
};

// What the veil leaves uncovered. drawVeil cuts with the even-odd rule, so two cuts that overlap cancel each other and veil the overlap again:
// the cuts returned never overlap. An open window is the only cut (what is under it is not reachable anyway: a full-screen library lies over the code area and the holes);
// otherwise a question leaves its holes and a plain freeze the code area, a rect lying inside another one dropped.
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
export const veilCuts = ({spotlight, holes, code, openWindow}) => {
    if (openWindow) return [openWindow];
    const all = spotlight ? holes : code ? [code] : [];
    return all.filter((r, i) => !all.some((o, j) => j !== i && inside(r, o) && (!inside(o, r) || j < i)));
};
