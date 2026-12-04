// The one way a target is brought into the child's view (platform interface guide-reveal, 04.12.2026): every scrollable ancestor of the
// element is scrolled so that the element is centred in it, the innermost first. The editor holds no rule of "seen" (the base decides,
// show-told.js); this only moves boxes. A list whose scroller is not the box the target sits in (the library's grid inside its modal,
// a costume list inside the tab) is no special case: whichever ancestor can scroll is scrolled. Pure over the element's own methods.

const SCROLLS = /auto|scroll|overlay/;

// One axis: where `box` must scroll to so that `el`'s centre is `box`'s centre, kept inside what the box can scroll
const centred = (box, el, axis, rtl) => {
    const [start, size, scroll, extent, client] = axis === 'y' ?
        ['top', 'height', 'scrollTop', 'scrollHeight', 'clientHeight'] :
        ['left', 'width', 'scrollLeft', 'scrollWidth', 'clientWidth'];
    const outer = box.getBoundingClientRect();
    const inner = el.getBoundingClientRect();
    const want = (box[scroll] || 0) + ((inner[start] + (inner[size] / 2)) - (outer[start] + (outer[size] / 2)));
    const most = box[extent] - box[client];
    // Chrome counts scrollLeft from the right edge in a right-to-left box: 0 down to -most
    return rtl && axis === 'x' ? Math.max(-most, Math.min(want, 0)) : Math.max(0, Math.min(want, most));
};

// A box that scrolls on an axis: it overflows there and its style lets it scroll. Never the page itself (html, body): scrolling it shifts
// the editor's layout and the stage, and the base's frame measurement with them - only the boxes of the editor's own panes.
const scrolls = (box, axis, styleOf) => {
    const [extent, client, overflow] = axis === 'y' ? ['scrollHeight', 'clientHeight', 'overflowY'] : ['scrollWidth', 'clientWidth', 'overflowX'];
    const page = box.tagName === 'HTML' || box.tagName === 'BODY' || (Boolean(box.ownerDocument) && box === box.ownerDocument.scrollingElement);
    return !page && box[extent] > box[client] + 1 && SCROLLS.test(styleOf(box)[overflow] || '');
};

// → how many boxes were scrolled
export const bringIntoView = (el, styleOf = box => window.getComputedStyle(box)) => {
    if (!el || !el.getBoundingClientRect) return 0;
    let moved = 0;
    for (let box = el.parentElement; box; box = box.parentElement) {
        let did = false;
        if (scrolls(box, 'y', styleOf)) {
            const top = centred(box, el, 'y');
            did = top !== box.scrollTop;
            box.scrollTop = top;
        }
        if (scrolls(box, 'x', styleOf)) {
            const left = centred(box, el, 'x', styleOf(box).direction === 'rtl');
            did = did || left !== box.scrollLeft;
            box.scrollLeft = left;
        }
        if (did) moved++;
    }
    return moved;
};
