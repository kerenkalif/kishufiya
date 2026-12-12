import {viewInsets, clipPathOf, rectsOverlap} from '../../../src/addons/addons/hide-flyout/geometry.js';
import {flyoutHeight, installFlyoutPolicy} from '../../../src/lib/kishufiya-flyout.js';
import {reserveMetrics} from '../../../src/components/kishufiya-guide/detect.js';

// #54: the open palette and the code area never share area, and the palette is as tall as the editor
const SVG = {width: 1000, height: 600};
const frames = rtl => {
    const own = {absoluteLeft: rtl ? 0 : 310, absoluteTop: 0, viewWidth: SVG.width - 310, viewHeight: SVG.height};
    const insets = viewInsets(own, SVG.width);
    const view = {left: insets.left, right: SVG.width - insets.right, top: 0, bottom: SVG.height};
    const flyout = rtl ? {left: view.right, right: SVG.width, top: 0, bottom: SVG.height} : {left: 0, right: 310, top: 0, bottom: SVG.height};
    return {insets, view, flyout};
};

describe('palette and code area (#54)', () => {
    test.each([false, true])('the drawn code area does not overlap the palette (rtl %s)', rtl => {
        const {view, flyout} = frames(rtl);
        expect(rectsOverlap(view, flyout)).toBe(false);
    });
    test('the cut is on the palette side only', () => {
        expect(clipPathOf(viewInsets({absoluteLeft: 310, viewWidth: 690}, 1000))).toBe('inset(0 0px 0 310px)');
        expect(clipPathOf(viewInsets({absoluteLeft: 0, viewWidth: 690}, 1000))).toBe('inset(0 310px 0 0px)');
        expect(clipPathOf(viewInsets({absoluteLeft: 0, viewWidth: 1000}, 1000))).toBe('');
        expect(viewInsets(null, 1000)).toBe(null);
    });
    test('the palette keeps the full height with strips reserved at the top and the bottom', () => {
        const own = {absoluteTop: 0, viewHeight: 600};
        const reserved = reserveMetrics(own, 90, 40);
        expect(reserved.viewHeight).toBe(470);
        expect(flyoutHeight(own)).toBe(600);
        expect(flyoutHeight(own)).toBeLessThanOrEqual(own.viewHeight);
    });
    test('position() lays the palette out from the unreserved metrics and gives the reserved ones back', () => {
        const seen = [];
        const SB = {VerticalFlyout: {prototype: {position() { seen.push(this.targetWorkspace_.getMetrics().viewHeight); }}}};
        installFlyoutPolicy(SB);
        installFlyoutPolicy(SB);
        const own = function () { return {viewHeight: 600}; };
        const reservedFn = () => reserveMetrics({viewHeight: 600, absoluteTop: 0}, 90, 40);
        const ws = {kishufiyaOwnMetrics: own, getMetrics: reservedFn};
        SB.VerticalFlyout.prototype.position.call({targetWorkspace_: ws});
        expect(seen).toEqual([600]);
        expect(ws.getMetrics).toBe(reservedFn);
        SB.VerticalFlyout.prototype.position.call({targetWorkspace_: {getMetrics: reservedFn}});
        expect(seen).toEqual([600, 470]);
    });
});
