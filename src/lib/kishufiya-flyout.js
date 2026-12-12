// The palette (flyout) takes the editor's whole height (issue #54, EDITOR-FLYOUT-OVERLAY). scratch-blocks sizes the
// flyout from the target workspace's getMetrics().viewHeight; the guide's strips (guide.js applyReserve, detect.js
// reserveMetrics) shorten that view at the top and the bottom, so the palette, which stands at y 0 and never moves,
// ended short of the editor's bottom and cut its last blocks. Only the code area is reserved, never the palette:
// the flyout is laid out from the workspace's own, unreserved metrics.
// The height the palette gets: the view's height with no strip taken off. `own`: the workspace's own metrics.
export const flyoutHeight = (own, y = 0) => (own ? Math.max(0, own.viewHeight - y) : 0);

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
