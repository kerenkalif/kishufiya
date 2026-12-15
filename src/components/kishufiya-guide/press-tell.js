// What the editor tells of a press (guide-clicked; platform SPEC-editor-base 3.2.1, I-PRESS). Every press on the
// element the
// page named is told - drawn or not, the target itself or the thing in the way - with `way: boolean` (true: the press
// was on the
// way to the target). The editor never decides whether it counts: that is the platform's (`clickCounts`). Pure: no DOM.

const SLACK = 4; // px around the target's rect, as the edge of a button is hit

// -> the guide-clicked message for a press at `point` {clientX, clientY}, or null when it is not on the target on show.
// `named` is {rect, via, way} - the place of the target the page named, whether it is drawn, shown or in a scrolling
// box; no other
// rule: a press anywhere in that rect is told, once per pointerdown (the start of a drag too, as that same press;
// nothing more is
// sent when the drag begins).
// `holes`: boxes inside the rect that are another control, never the target (the delete x on a tile's corner): a press there is not told.
export const pressTold = ({named, guide, point, holes = []}) => {
    if (!named || !guide || !point) return null;
    const {rect} = named;
    if (holes.some(h => point.clientX >= h.left && point.clientX <= h.right && point.clientY >= h.top && point.clientY <= h.bottom)) return null;
    const inside = point.clientX >= rect.left - SLACK && point.clientX <= rect.right + SLACK &&
        point.clientY >= rect.top - SLACK && point.clientY <= rect.bottom + SLACK;
    if (!inside) return null;
    return {type: 'guide-clicked', id: guide.id, via: named.via, way: Boolean(named.way)};
};
