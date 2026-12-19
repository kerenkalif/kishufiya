import contract from './freeze-contract.cases.json';

// While the editor is frozen (the page's `freeze` message) the child can do nothing in it: this is the one place that says which input
// is stopped, and the lists of events are read from freeze-contract.cases.json (the same file, byte for byte, in the platform and in
// kishufonet: no second list here). guide.js installs it once, first, on the window in the capture phase, so no handler of the
// editor sees the event.
// Pure, so jest tests it without a browser. The picture stays on the screen: only input is stopped. A bubble with a check mark at
// guide level 1 is blocking: until it is pressed only the page's own messages reach the editor.
export const FROZEN_EVENTS = Object.freeze([...contract.frozen]);

// A spotlight (a question: pick a block) is a click, not a drag: the pointer going over the code moves no block (Keren 05.12). What may
// still move is a pan of the code area (viewing only, to reach a block): a press that began on the code background or the scroll bar,
// touch included. The wheel is a pointer event: it passes in a hole.
const MOVING = new Set(contract.moving);
const PAN = new Set(contract.panEvents);
const SCROLL = new Set(contract.view.scrollEvents); // the wheel
const PRESSES = new Set(contract.pointer.filter(type => /down$|start$/.test(type))); // pointerdown, mousedown, touchstart

const POINTER = new Set(contract.pointer);
const ESCAPE_EVENTS = new Set(contract.windowClose.escape.events); // keydown, keyup

// A question about a BUTTON (pick-ui) draws a full veil that only draws (pointer-events none, guide.js drawVeil; decision 0221) and lets the pick-ui events through this gate: the press is classified where it lands (guide.js pickUiEvent, ui-names.js uiPickStep: a
// named button, a name the platform allowed, or "not a button"), swallowed there unless allowed, and told. These are the events that handler listens to (guide.js installs it on exactly this list: one list); a move, the wheel and the keys stay
// as every freeze has them (a veil that took the press would make the button asked about unpressable and would have to replay the press into the editor).
export const PICK_UI_EVENTS = Object.freeze([...contract.pickUi.events]);
const PICK_UI = new Set(PICK_UI_EVENTS);

const inRect = (point, r) => point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom;

// Viewing passes in EVERY freeze (freeze-contract.cases.json `view`, Keren 13.12): the code area scrolls (the wheel in it, a pan of its
// background), the zoom controls and the clean-up item of its context menu work. Nothing here changes the code; the rest stays stopped.
// A view control is told from its target: the zoom group, or the open context menu's item that does what `cleanUpText` says (the
// word of the editor's own language, read from the editor, never a position or a second spelling here).
export const isViewControl = (target, cleanUpText) => {
    if (!target || !target.closest) return false;
    if (target.closest('.blocklyZoom')) return true;
    if (target.closest('[data-guide="tidy-blocks"]')) return true; // the menu bar's own clean-up button (menu-bar.jsx data-guide)
    const item = target.closest('.blocklyContextMenu .goog-menuitem');
    return Boolean(item && cleanUpText && String(item.textContent).trim() === cleanUpText);
};

// A window can always be left, in EVERY freeze (freeze-contract.cases.json `windowClose`): the closer of an open window (guide.js passes the selector of the pickUi name `window-close`: the X or back
// of a library, the cancel and OK of the variable window) passes a press, a lift and a click, and Escape passes while a window is open. A window left open after a question is never a trap.
export const isWindowCloser = (target, closerSelector) => Boolean(target && target.closest && closerSelector && target.closest(closerSelector));
export const isEscapeInWindow = (e, windowOpen) => Boolean(windowOpen && e.key === contract.windowClose.escape.key && ESCAPE_EVENTS.has(e.type));

// frozen: null or {spotlight}; where: {point: {x, y} | null, holes: [rect], inNotOpen: boolean (add and delete buttons, their menus),
// pickUi: the page asks about a button (pick-ui), panning: the press now held began on the code background or its scroll bar, pressOn: what this event's target is (block | background |
// other), inCode: the point is in the code area, view: the target is a view control, closer: the target is the closer of an open window, escapeInWindow: Escape while a window is open}
// A spotlight leaves open the pointer in its holes (a pick, a look at the code); never the keyboard, never an add or a delete.
export const blockedInFreeze = (frozen, type, where) => {
    if (!frozen || !FROZEN_EVENTS.includes(type)) return false;
    if (where) {
        if (where.view && POINTER.has(type) && !MOVING.has(type)) return false; // zoom, clean up: a press, a lift, a click
        if (where.closer && POINTER.has(type) && !MOVING.has(type)) return false; // the closer of an open window: a press, a lift, a click (every freeze)
        if (where.escapeInWindow && ESCAPE_EVENTS.has(type)) return false; // Escape closes the window that is open
        if (SCROLL.has(type) && where.inCode) return false; // the code area scrolls
        if (where.panning && PAN.has(type)) return false; // a pan of the background held now: its moves (a lift outside the code area is stopped and let go of)
        if (where.pressOn === 'background' && !where.inNotOpen && POINTER.has(type) && !MOVING.has(type)) return false; // its press
    }
    if (frozen.spotlight && MOVING.has(type)) return true;
    if (frozen.spotlight && where && where.pickUi && PICK_UI.has(type)) return false; // asking about a button: the press is judged by what it landed on, not by a hole
    if (frozen.spotlight && POINTER.has(type) && where && where.point && !where.inNotOpen) {
        return !where.holes.some(r => inRect(where.point, r));
    }
    return true;
};

// A freeze dims the add and delete buttons (a look: opacity only; the gate above stops every press that is not told). While the page asks about a BUTTON they
// stay as they are: they are what is asked. The dimming never touches what a press can reach (no pointer-events), so the button asked about is pressed in a button question (the press is swallowed by the target).
export const addButtonsDimmed = (frozen, pickingUi) => Boolean(frozen) && !pickingUi;

// The lock cue (freeze-contract.cases.json lockCue): a press that the gate stops shows the lock, a press that passes in a hole does not. One
// decision, read by the gate below and by the contract test; the drawing is guide.js showLockCue.
export const lockCueAt = (frozen, type, where) => PRESSES.has(type) && blockedInFreeze(frozen, type, where);

// A finger lifted is in changedTouches (touches no longer holds it, and with two fingers holds the other one).
export const pointOf = e => {
    const lifted = e.type === 'touchend' || e.type === 'touchcancel';
    const [first, second] = lifted ? [e.changedTouches, e.touches] : [e.touches, e.changedTouches];
    const p = (first && first[0]) || (second && second[0]) || e;
    return typeof p.clientX === 'number' ? {x: p.clientX, y: p.clientY} : null;
};

const LIFTS = new Set(['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup']);

// What a press began on, from its target: 'block' (a block of the code), 'background' (the code area outside every block, its scroll bar
// included) or 'other' (a tile, a button, anything outside the code area). `inCode`: whether the press point is in the code area.
export const pressKindOf = (target, inCode) => {
    if (!inCode || !target || !target.closest) return 'other';
    if (!target.closest('.blocklySvg')) return 'other'; // a menu, a dropdown or a text field that opens over the code area is not its background
    return target.closest('.blocklyDraggable') ? 'block' : 'background';
};

// → the handler. `getFrozen`, `whereOf(e)` are read at every event, so `freeze off` takes nothing off. `whereOf(e).pressOn` is read at a
// press only: a move passes in a question only when the press that is held began on the background. `onLift(e)`: a lift the gate
// stopped (the pointer-hold and hand watchers sit behind the gate, so they never see it): told, so nothing is left held.
// `whereOf(e)` is read for every frozen event, with a question or without (viewing passes in both). `onCue(point)`: a press the gate stopped, told with where it was, so the editor shows the lock there.
// HOVER: the add and delete buttons open their add menu on a hover (the editor's action-menu: onMouseEnter), in every freeze. The look of a freeze is opacity only
// (no pointer-events: the platform's own gate must never take a press from a button), so the hover is stopped here, before the editor's handlers see it. Not part of
// the shared contract's event list: it is no press, and a hover anywhere else still passes.
export const HOVER_EVENTS = Object.freeze(['mouseover', 'pointerover']);
export const ADD_DELETE_PARTS = '[class*="_add-button_"], [class*="delete-button"], [class*="action-menu_"]';
export const blocksHover = (frozen, type, overAddOrDelete) => Boolean(frozen) && HOVER_EVENTS.includes(type) && overAddOrDelete;

export const installFreezeGate = (win, getFrozen, whereOf, onLift = null, onCue = null) => {
    const hover = e => {
        const target = e.target;
        if (blocksHover(getFrozen(), e.type, Boolean(target && target.closest && target.closest(ADD_DELETE_PARTS)))) e.stopImmediatePropagation();
    };
    for (const type of HOVER_EVENTS) win.addEventListener(type, hover, {capture: true, passive: true});
    let panning = false; // the press held now began on the code background or its scroll bar
    const gate = e => {
        const frozen = getFrozen();
        const where = frozen ? whereOf(e) : null;
        if (!where) panning = false;
        else if (PRESSES.has(e.type)) panning = where.pressOn === 'background' && !where.inNotOpen;
        const stopped = frozen && blockedInFreeze(frozen, e.type, where && {...where, panning});
        if (LIFTS.has(e.type)) panning = false; // a lift ends the press, stopped or not
        if (!stopped) return;
        if (onCue && PRESSES.has(e.type)) onCue(pointOf(e));
        e.preventDefault();
        e.stopImmediatePropagation();
        if (onLift && LIFTS.has(e.type)) onLift(e);
    };
    for (const type of FROZEN_EVENTS) win.addEventListener(type, gate, {capture: true, passive: false});
    return gate;
};

// A drag that was going on when the freeze began ends here, once, by putting the block back where it came from (the gate stops its
// pointerup, so nothing else would end it). `hand`: {inHand(): is something being dragged, putBack(): ends it back at its place}.
// → true when a drag was ended.
export const endDragForFreeze = hand => {
    if (!hand.inHand()) return false;
    hand.putBack();
    return true;
};
