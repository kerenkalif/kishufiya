// The palette (flyout) takes the editor's whole height (issue #54, EDITOR-FLYOUT-OVERLAY). scratch-blocks sizes the
// flyout from the target workspace's getMetrics().viewHeight; the guide's strips (guide.js applyReserve, detect.js
// reserveMetrics) shorten that view at the top and the bottom, so the palette, which stands at y 0 and never moves,
// ended short of the editor's bottom and cut its last blocks. Only the code area is reserved, never the palette:
// the flyout is laid out from the workspace's own, unreserved metrics. This file is the one owner of that rule:
// every wrapper of VerticalFlyout.position (the columns addon, src/addons/pull.js rewrites it) asks flyoutHeight.

// The workspace's metrics with no strip taken off (the reserved ones when the guide has not wrapped it).
export const ownMetricsOf = ws => {
    if (!ws) return null;
    return ws.kishufiyaOwnMetrics ? ws.kishufiyaOwnMetrics.call(ws) : ws.getMetrics();
};

// The height the palette gets: the view's height with no strip taken off, less `y` (the category strip above it).
export const flyoutHeight = (ws, y = 0) => {
    const own = ownMetricsOf(ws);
    return own ? Math.max(0, own.viewHeight - y) : 0;
};

export const installFlyoutPolicy = SB => {
    const Flyout = SB.VerticalFlyout;
    if (!Flyout || Flyout.prototype.position.isKishufiya) return;
    const position = Flyout.prototype.position;
    Flyout.prototype.position = function () {
        const ws = this.targetWorkspace_;
        const own = ws && ws.kishufiyaOwnMetrics;
        if (!own) return position.call(this);
        const reserved = ws.getMetrics;
        ws.getMetrics = function () {
            return own.call(this);
        };
        try {
            return position.call(this);
        } finally {
            ws.getMetrics = reserved;
        }
    };
    Flyout.prototype.position.isKishufiya = true;
};
