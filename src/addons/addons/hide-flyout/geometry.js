// Pure geometry of the palette (flyout) and the code area (issue #54, EDITOR-FLYOUT-OVERLAY).
// The code area is the workspace's view: from `absoluteLeft` for `viewWidth` px inside the editor's svg. The flyout's own
// column (and the category strip) sit outside it; scripts scrolled out of the view must not show through the open palette.

// The px to cut off each side of the editor's svg so that only the view is drawn. `m`: the workspace's own getMetrics(),
// `svgWidth`: the svg's width in px. Never negative.
export const viewInsets = (m, svgWidth) => {
    if (!m || !(svgWidth > 0)) return null;
    const left = Math.max(0, m.absoluteLeft || 0);
    const right = Math.max(0, svgWidth - left - (m.viewWidth || 0));
    return {left, right};
};

// CSS clip-path for those insets; '' (no clip) when there is nothing to cut.
export const clipPathOf = insets => (insets && (insets.left || insets.right) ? `inset(0 ${insets.right}px 0 ${insets.left}px)` : '');

// Whether two rects {left, right, top, bottom} share area (touching edges do not count).
export const rectsOverlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
