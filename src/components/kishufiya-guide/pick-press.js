// A pick (the child clicks a block the lesson asked about) is a click: it is told when the press is let go over the same block and has
// not moved, not when it begins, so a press that starts on a block and then moves (a drag) picks nothing. Pure: guide.js hands in the
// place of each event. The platform hears 'picked' once and never the press itself, so the later moment changes nothing for it.
import {DRAG_THRESHOLD_PX} from './child-hand.js';

// → what a press remembers
export const pressOn = (block, point) => ({block, point});

// Does the release at `point` over `block` finish a click on the press's block? A release with no place (a touch that lost it) counts
// as not moved: the press began on the block and nothing said it went away.
export const isPick = (press, block, point) => {
    if (!press || !block || press.block !== block) return false;
    if (!press.point || !point) return true;
    return Math.hypot(point.x - press.point.x, point.y - press.point.y) < DRAG_THRESHOLD_PX;
};
