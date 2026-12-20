// כישופייה: the code area scrolls only when it has to (Keren's decision, 2026-11-02; platform decision 50).
// scratch-blocks pads the scrollable area with half a screen on every side and at least a screen of content
// (getContentDimensionsBounded_), so the area always exceeds the view and both scrollbars always show. Here the padding
// is a small constant, the view itself is always part of the area (nothing can be dropped out of reach, and a view that
// is left where it was after blocks go is not stranded), and a scrollbar with nothing to scroll is hidden.
// Installed once on the scratch-blocks namespace, the way the guide wraps its prototypes: node_modules is untouched.

import {BOTTOM_BAND, COLUMNS_GROW_TOWARD, TOP_MARGIN, rightMargin} from './kishufiya-tidy-layout.js';
import {ownMetricsOf} from './kishufiya-flyout.js';

export const SCROLL_PAD = 24; // px of room past the outermost block on every side...
// ...except the top: tidy puts the first script TOP_MARGIN below the top of the view, so a bigger top pad would make the
// area taller than the view (8px at 24 vs 16) and a vertical bar would show with only a few scripts, found when run
export const SCROLL_PAD_TOP = TOP_MARGIN;

// Anything within this many px of the view does not count as overflow (sub-pixel rounding of the metrics)
export const OVERFLOW_SLACK = 1;

// Extra room past the last block on the axis that overflows (Keren, 2026-11-02): a child scrolls down (or to the far
// side) and finds space to drop a new script. With nothing overflowing there is no bar and no extra room; a drop that
// overflows brings both.
export const OVERFLOW_ROOM = 160;

const union = (content, view, pad) => {
    const left = content ? Math.min(content.left - pad.left, view.left) : view.left;
    const top = content ? Math.min(content.top - pad.top, view.top) : view.top;
    const right = content ? Math.max(content.right + pad.right, view.left + view.width) : view.left + view.width;
    const bottom = content ? Math.max(content.bottom + pad.bottom, view.top + view.height) : view.top + view.height;
    return {left, top, width: right - left, height: bottom - top};
};

// A pad is room for something to be dropped, never a reason for a bar: it never reaches farther past the content than the
// view already does on that side (blocks at the view's top edge, or a single column close to the palette, need no bar).
const limit = (pad, gap) => Math.min(pad, Math.max(0, gap));

// Pure. content: {left, top, right, bottom} of the blocks in px from the workspace origin, null with no blocks;
// view: {left, top, width, height} the visible rectangle in the same coordinates; pad: {left, right, top, bottom}
// (the side the palette covers also pads by its width, so a block at that end can be scrolled out from under it);
// farSide: 'left' or 'right', the side the columns continue to (it gets OVERFLOW_ROOM when the width overflows).
// The height overflows too when the content comes within BOTTOM_BAND of the view's bottom: tidy leaves that band free
// for the next block and its outline, so the bar and the room come exactly when it is used up.
// Returns {left, top, width, height}: the padded blocks and the view, together.
export const scrollArea = (content, view, pad, farSide = COLUMNS_GROW_TOWARD) => {
    const room = {...pad};
    if (content) {
        room.top = limit(pad.top, content.top - view.top);
        room.bottom = limit(pad.bottom, view.top + view.height - content.bottom);
    }
    const base = union(content, view, room);
    const bandEaten = Boolean(content) && content.bottom + BOTTOM_BAND > view.top + view.height;
    if (overflows(base.height, view.height) || bandEaten) room.bottom = pad.bottom + OVERFLOW_ROOM;
    if (overflows(base.width, view.width)) room[farSide] += OVERFLOW_ROOM;
    return union(content, view, room);
};

// Whether a bar has anything to scroll: the area is longer than the view
export const overflows = (areaLength, viewLength) => areaLength - viewLength > OVERFLOW_SLACK;

// The code area's columns of the workspace svg, from its own metrics: the svg spans the whole editor, the palette
// (toolbox with its flyout) stands over one side of it, and the metrics' view is what is left (absoluteLeft,
// viewWidth). Bug #111: nothing clipped the blocks to that view, so a script scrolled past its edge went on under
// the translucent palette, half hidden and faded. Nothing is shown outside this column; no block, only what is
// drawn, is touched. Pure. -> {x, width} or null (no view).
export const viewColumn = metrics => {
    if (!metrics || !(metrics.viewWidth > 0)) return null;
    return {x: metrics.absoluteLeft || 0, width: metrics.viewWidth};
};

// the clip is for the sides only: the strips the guide reserves at the top and bottom stay as they were
const CLIP_HALF_HEIGHT = 100000;
let clipCount = 0;

// Clips the main workspace's group (the blocks, their bubbles, the scrollbars, the trash and zoom, all inside the
// view) to the view's columns. The group has no transform of its own, so its user space is the svg's.
export const clipToView = (SB, ws) => {
    if (!ws || !ws.toolbox_ || !ws.scrollbar || !ws.svgGroup_) return;
    const column = viewColumn(ownMetricsOf(ws));
    if (!column) {
        ws.svgGroup_.removeAttribute('clip-path');
        return;
    }
    if (!ws.kishufiyaViewClip) {
        const id = `kishufiyaViewClip${clipCount++}`;
        const path = SB.utils.createSvgElement('clipPath', {id, clipPathUnits: 'userSpaceOnUse'}, ws.svgGroup_);
        ws.kishufiyaViewClip = {rect: SB.utils.createSvgElement('rect', {}, path), id};
    }
    const {rect, id} = ws.kishufiyaViewClip;
    rect.setAttribute('x', column.x);
    rect.setAttribute('y', -CLIP_HALF_HEIGHT);
    rect.setAttribute('width', column.width);
    rect.setAttribute('height', 2 * CLIP_HALF_HEIGHT);
    ws.svgGroup_.setAttribute('clip-path', `url(#${id})`);
};

export const installScrollPolicy = SB => {
    const WorkspaceSvg = SB.WorkspaceSvg;
    const Scrollbar = SB.Scrollbar;
    const ScrollbarPair = SB.ScrollbarPair;
    if (WorkspaceSvg.getContentDimensionsBounded_.isKishufiya) return;

    WorkspaceSvg.getContentDimensionsBounded_ = (ws, svgSize) => {
        const box = WorkspaceSvg.getContentDimensionsExact_(ws);
        const empty = box.width === 0 && box.height === 0;
        const flyoutWidth = ws.flyout_ && ws.flyout_.width_ ? ws.flyout_.width_ : 0;
        return scrollArea(
            empty ? null : box,
            {left: -ws.scrollX, top: -ws.scrollY, width: svgSize.width, height: svgSize.height},
            {
                left: SCROLL_PAD + (ws.RTL ? 0 : flyoutWidth),
                right: Math.min(SCROLL_PAD, rightMargin(svgSize.width)) + (ws.RTL ? flyoutWidth : 0),
                top: SCROLL_PAD_TOP,
                bottom: SCROLL_PAD
            },
            COLUMNS_GROW_TOWARD
        );
    };
    WorkspaceSvg.getContentDimensionsBounded_.isKishufiya = true;

    // every resize (a window change, a sprite's workspace put back) re-measures the view: the clip follows it
    const resizeWorkspace = WorkspaceSvg.prototype.resize;
    WorkspaceSvg.prototype.resize = function () {
        resizeWorkspace.call(this);
        clipToView(SB, this);
    };

    // A pair of bars (the main workspace's) never hid one in scratch-blocks (setVisible refuses); they do now.
    const show = (bar, visible) => {
        if (bar.isVisible_ === visible) return;
        bar.isVisible_ = visible;
        bar.updateDisplay_();
    };
    const resizeContentHorizontal = Scrollbar.prototype.resizeContentHorizontal;
    Scrollbar.prototype.resizeContentHorizontal = function (metrics) {
        resizeContentHorizontal.call(this, metrics);
        if (this.pair_) show(this, overflows(metrics.contentWidth, metrics.viewWidth));
    };
    const resizeContentVertical = Scrollbar.prototype.resizeContentVertical;
    Scrollbar.prototype.resizeContentVertical = function (metrics) {
        resizeContentVertical.call(this, metrics);
        if (this.pair_) show(this, overflows(metrics.contentHeight, metrics.viewHeight));
    };
    // the square where the two meet is only wanted when both are there
    const resize = ScrollbarPair.prototype.resize;
    ScrollbarPair.prototype.resize = function () {
        resize.call(this);
        if (this.corner_) {
            this.corner_.setAttribute('display', this.hScroll.isVisible_ && this.vScroll.isVisible_ ? 'block' : 'none');
        }
    };
};
