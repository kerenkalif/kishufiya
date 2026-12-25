import {FROZEN_EVENTS, blockedInFreeze, lockCueAt, nextPanning} from './veil-gate.js';

// While the editor is frozen (the page's `freeze` message) the child can do nothing in it. THE DECISION (which input is stopped, what a window closer and Escape and a pan of the code background let through, the lock cue) is veil-gate.js,
// the one module of the platform (decision 0262, copied byte for byte): this file only says the FACTS of an event to it and does what it answers (preventDefault, stopImmediatePropagation, the lock icon, the held press).
// guide.js installs it once, first, on the window in the capture phase, so no handler of the editor sees the event. Pure, so jest tests it without a browser. The picture stays on the screen: only input is stopped.

// Viewing passes in EVERY freeze (freeze-contract.cases.json `view`, Keren 13.12): the code area scrolls, the zoom controls and the clean-up item of its context menu work.
// A view control is told from its target: the zoom group, or the open context menu's item that does what `cleanUpText` says (the word of the editor's own language, read from the editor, never a position or a second spelling here).
export const isViewControl = (target, cleanUpText) => {
    if (!target || !target.closest) return false;
    if (target.closest('.blocklyZoom')) return true;
    if (target.closest('[data-guide="tidy-blocks"]')) return true; // the menu bar's own clean-up button (menu-bar.jsx data-guide)
    const item = target.closest('.blocklyContextMenu .goog-menuitem');
    return Boolean(item && cleanUpText && String(item.textContent).trim() === cleanUpText);
};

// Is the target the closer of an open window (guide.js passes the selector of the pickUi name `window-close`: the X or back of a library, the cancel and OK of the variable window)? A fact; veil-gate.js decides what it passes.
export const isWindowCloser = (target, closerSelector) => Boolean(target && target.closest && closerSelector && target.closest(closerSelector));

const inRect = (point, r) => point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom;
// Is the point in one of the holes a question left open (rectangles of the editor's screen)? A fact for the gate: no point, or the add and delete parts, is no hole.
export const inHoleOf = (point, holes, inNotOpen) => Boolean(point && !inNotOpen && holes.some(r => inRect(point, r)));

// A freeze dims the add and delete buttons (a look: opacity only; the gate above stops every press that is not told). While the page asks about a BUTTON they
// stay as they are: they are what is asked. The dimming never touches what a press can reach (no pointer-events), so the button asked about is pressed in a button question (the press is swallowed by the target).
export const addButtonsDimmed = (frozen, pickingUi) => Boolean(frozen) && !pickingUi;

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

// → the handler. `getFrozen`, `factsOf(e)` are read at every event, so `freeze off` takes nothing off. `factsOf(e)` says the facts of GateFacts (veil-gate.js: where the event landed, what the press is on, whether the target is a view control or the
// closer of an open window, whether a window is open): never a decision. veil-gate.js says whether the event is stopped and whether a lock is shown; the held pan is the one value this file keeps (the module hands it back, nextPanning).
// `onLift(e)`: a lift the gate stopped (the pointer-hold and hand watchers sit behind the gate, so they never see it): told, so nothing is left held. `onCue(point)`: a press the gate stopped, told with where it was, so the editor shows the lock there.
// HOVER: the add and delete buttons open their add menu on a hover (the editor's action-menu: onMouseEnter), in every freeze. The look of a freeze is opacity only
// (no pointer-events: the platform's own gate must never take a press from a button), so the hover is stopped here, before the editor's handlers see it. Not part of
// the shared contract's event list: it is no press, and a hover anywhere else still passes.
export const HOVER_EVENTS = Object.freeze(['mouseover', 'pointerover']);
export const ADD_DELETE_PARTS = '[class*="_add-button_"], [class*="delete-button"], [class*="action-menu_"]';
export const blocksHover = (frozen, type, overAddOrDelete) => Boolean(frozen) && HOVER_EVENTS.includes(type) && overAddOrDelete;

export const installFreezeGate = (win, getFrozen, factsOf, onLift = null, onCue = null) => {
    const hover = e => {
        const target = e.target;
        if (blocksHover(getFrozen(), e.type, Boolean(target && target.closest && target.closest(ADD_DELETE_PARTS)))) e.stopImmediatePropagation();
    };
    for (const type of HOVER_EVENTS) win.addEventListener(type, hover, {capture: true, passive: true});
    let panning = false; // the press held now began on the code background or its scroll bar (veil-gate.js nextPanning)
    const gate = e => {
        const frozen = getFrozen();
        const facts = frozen ? {type: e.type, key: typeof e.key === 'string' ? e.key : null, ...factsOf(e)} : {type: e.type};
        panning = nextPanning(panning, frozen, facts);
        const stopped = blockedInFreeze(frozen, {...facts, panning});
        if (!stopped) return;
        if (onCue && lockCueAt(frozen, {...facts, panning})) onCue(pointOf(e));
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
