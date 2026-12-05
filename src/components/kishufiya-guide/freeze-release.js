// What the pointer trackers (pointer-hold.js: a press on the code; child-hand.js: a drag or a stroke) are told when a freeze begins or
// ends. Their listeners sit behind the freeze gate, so a lift the gate stops never reaches them and they would stay "held" for good
// (touch has no later click to heal it): no scroll to a target, no settle, afterwards. The gate tells them of each lift it stops, and a
// freeze that begins or ends lets go of whatever is left.
import {trackPointer, clearPointers} from './pointer-hold.js';
import {trackHand, clearHand} from './child-hand.js';

// a lift or a cancel of one pointer that the gate stopped
export const letGoOfLift = e => {
    trackPointer('pointerup', e.pointerId, false);
    trackHand('pointerup', e.pointerId, false);
};

export const letGoOfAll = () => {
    clearPointers();
    clearHand();
};
