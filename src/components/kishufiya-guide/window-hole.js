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

// What the veil leaves uncovered: a question its holes, a plain freeze the code area, and in every freeze the open window.
export const veilCuts = ({spotlight, holes, code, openWindow}) => [...(spotlight ? holes : code ? [code] : []), ...(openWindow ? [openWindow] : [])];
