// The editor's tests keep asking the gate the old way (an event type and a `where` of what the page saw); this turns that into the facts of veil-gate.js (GateFacts) and asks the module.
// The decision is the module's (veil-gate.js, decision 0262); nothing here decides. Test helper, not shipped.
import {blockedInFreeze as moduleBlocked, lockCueAt as moduleCue, veilStep} from '../../../src/components/kishufiya-guide/veil-gate.js';
import {inHoleOf} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {nameOfElement} from '../../../src/components/kishufiya-guide/ui-names.js';

// the facts of one event from a `where` ({point, holes, inNotOpen, pressOn, inCode, view, closer, panning, pickUi, escapeInWindow}); the type is added when given
export const factsOfWhere = (where, type) => {
    const w = where || {};
    const facts = {
        key: w.escapeInWindow ? 'Escape' : null,
        point: w.point || null,
        inHole: inHoleOf(w.point || null, w.holes || [], Boolean(w.inNotOpen)),
        pressOn: w.pressOn || 'other',
        inCode: Boolean(w.inCode),
        view: Boolean(w.view),
        closer: Boolean(w.closer),
        windowOpen: Boolean(w.escapeInWindow),
        inNotOpen: Boolean(w.inNotOpen),
        pickUi: Boolean(w.pickUi),
        panning: Boolean(w.panning)
    };
    if (type) facts.type = type;
    return facts;
};
export const blockedInFreeze = (frozen, type, where) => moduleBlocked(frozen, factsOfWhere(where, type));
export const lockCueAt = (frozen, type, where) => moduleCue(frozen, factsOfWhere(where, type));

// one event of a press that asks about a button: the name of the part is read from the element, then the module decides (what guide.js pickUiEvent does)
export const uiPickStep = (press, phase, el, point, ctx, viewOnly = false, allow = []) =>
    veilStep(press, phase, {name: nameOfElement(el, ctx), viewOnly, closer: false, windowOpen: false, point}, allow);
