// While the editor is frozen (the page's `freeze` message) the child can do nothing in it: this is the one place that says which input
// is stopped (guide.js installs it once, first, on the window in the capture phase, so no handler of the editor sees the event).
// Pure, so jest tests it without a browser. The picture stays on the screen: only input is stopped. A bubble with a check mark at
// guide level 1 is blocking: until it is pressed only the page's own messages reach the editor.
export const FROZEN_EVENTS = Object.freeze([
    'pointerdown', 'pointermove', 'pointerup', 'pointercancel',
    'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu',
    'touchstart', 'touchmove', 'touchend', 'touchcancel',
    'wheel',
    'keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'paste', 'cut', 'copy',
    'dragstart', 'drop'
]);

// A spotlight (a question: pick a block) is a click, not a drag: the pointer going over the code moves nothing, so a press that
// slides out carries no block and no scroll of the code area (Keren 05.12).
const MOVING = new Set(['pointermove', 'mousemove', 'touchmove', 'dragstart']);

const POINTER = /^(pointer|mouse|touch|click|dblclick|contextmenu|wheel)/;

const inRect = (point, r) => point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom;

// frozen: null or {spotlight}; where: {point: {x, y} | null, holes: [rect], inNotOpen: boolean (add and delete buttons, their menus)}
// A spotlight leaves open the pointer in its holes (a pick, a look at the code); never the keyboard, never an add or a delete.
export const blockedInFreeze = (frozen, type, where) => {
    if (!frozen || !FROZEN_EVENTS.includes(type)) return false;
    if (frozen.spotlight && MOVING.has(type)) return true;
    if (frozen.spotlight && POINTER.test(type) && where && where.point && !where.inNotOpen) {
        return !where.holes.some(r => inRect(where.point, r));
    }
    return true;
};

export const pointOf = e => {
    const p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    return typeof p.clientX === 'number' ? {x: p.clientX, y: p.clientY} : null;
};

// → the handler. `getFrozen`, `whereOf(e)` are read at every event, so `freeze off` takes nothing off.
export const installFreezeGate = (win, getFrozen, whereOf) => {
    const gate = e => {
        const frozen = getFrozen();
        if (!frozen || !blockedInFreeze(frozen, e.type, frozen.spotlight ? whereOf(e) : null)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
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
