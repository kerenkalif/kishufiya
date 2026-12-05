// What the editor tells of a press (guide-clicked; platform SPEC-editor-base 3.2.1, I-PRESS). Every press on the
// element the
// page named is told - drawn or not, the target itself or the thing in the way - with `way: boolean` (true: the press
// was on the
// way to the target). The editor never decides whether it counts: that is the platform's (`clickCounts`). Pure: no DOM.

const SLACK = 4; // px around the target's rect, as the edge of a button is hit

// -> the guide-clicked message for a press at `point` {clientX, clientY}, or null when it is not on the target on show.
// `shown` is {rect, via, input, way} - what guide.js drew or reported for the guide; `input`: a box to type in, never a
// press.
export const pressTold = ({shown, guide, point}) => {
    if (!shown || !guide || !point || shown.input) return null;
    const {rect} = shown;
    const inside = point.clientX >= rect.left - SLACK && point.clientX <= rect.right + SLACK &&
        point.clientY >= rect.top - SLACK && point.clientY <= rect.bottom + SLACK;
    if (!inside) return null;
    return {type: 'guide-clicked', id: guide.id, via: shown.via, way: Boolean(shown.way)};
};
