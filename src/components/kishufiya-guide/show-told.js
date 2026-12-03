// Whether the base said a target is shown (platform SPEC-editor-base 3.3 item 7, scroll-target.ts / guide-at-answer.ts): the rule of
// "seen" is the base's alone. The editor tells where the target is and obeys 'guide-show' {id, container, show}: nothing (ring, arrow,
// frame) is drawn at a target in a scrolling list until the base said show:true for that list, and nothing at any target the base said
// show:false for with no `container` (out of the child's sight, no list to scroll). Same rule as scratchjr-web's WebGuide.js. Pure.

// What 'guide-show' says, kept for the guide it answers: {container: string|null, show: boolean}
export const toldOf = msg => ({container: typeof msg.container === 'string' ? msg.container : null, show: msg.show === true});

// May the target be drawn? `scroller`: the scrolling box the target is in (guide-at `scroller`), none for a target in no list.
export const drawnBy = (told, scroller) => {
    if (scroller) return Boolean(told) && told.container === scroller.id && told.show;
    return !(told && told.container === null && !told.show);
};

// A place the page asked for ('locate', session.js): its soft mark is drawn unless the base said show:false for that request (the base
// answers 'guide-show' {id: request}); a place is not held for want of an answer, as the page's own guide is in a scrolling box.
export const locateDrawnBy = told => !(told && !told.show);
