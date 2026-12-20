// Bug #111 (Keren, 20.12): no script rests under the blocks flyout. The workspace svg spans the whole editor and the palette
// stands over one side of it; the view (the metrics' absoluteLeft and viewWidth) is what is left. Everything drawn in the
// workspace is clipped to that view, so a script scrolled past its edge is cut there and never goes on under the palette.
//   npx jest test/unit/kishufiya-flyout/flyout-clear.test.js
import {installScrollPolicy, viewColumn} from '../../../src/lib/kishufiya-scroll.js';

const element = name => {
    const attrs = {};
    return {name, attrs, children: [], setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; }};
};

const fakeNamespace = () => {
    const created = [];
    const WorkspaceSvg = function () {};
    WorkspaceSvg.getContentDimensionsBounded_ = () => ({});
    WorkspaceSvg.prototype.resize = () => {};
    const Scrollbar = function () {};
    Scrollbar.prototype.resizeContentHorizontal = () => {};
    Scrollbar.prototype.resizeContentVertical = () => {};
    const ScrollbarPair = function () {};
    ScrollbarPair.prototype.resize = () => {};
    const utils = {
        createSvgElement: (name, attrs, parent) => {
            const el = element(name);
            Object.keys(attrs).forEach(k => el.setAttribute(k, attrs[k]));
            if (parent) parent.children.push(el);
            created.push(el);
            return el;
        }
    };
    return {SB: {WorkspaceSvg, Scrollbar, ScrollbarPair, utils}, created};
};

// svg 1310 wide, the palette 310: in a right-to-left editor it stands over the right side (the view is x 0..1000), in a
// left-to-right one over the left (the view is x 310..1310)
const SVG = 1310;
const PALETTE = 310;
const editor = rtl => {
    const {SB, created} = fakeNamespace();
    installScrollPolicy(SB);
    const ws = new SB.WorkspaceSvg();
    ws.toolbox_ = {};
    ws.scrollbar = {};
    ws.svgGroup_ = element('g');
    ws.getMetrics = () => ({absoluteLeft: rtl ? 0 : PALETTE, viewWidth: SVG - PALETTE});
    ws.resize();
    const rect = created.find(el => el.name === 'rect');
    return {ws, rect, created};
};

describe('no script rests under the blocks flyout', () => {
    test.each([['right-to-left', true, [0, SVG - PALETTE], [SVG - PALETTE, SVG]], ['left-to-right', false, [PALETTE, SVG], [0, PALETTE]]])(
        '%s: what the workspace shows starts and ends beside the palette',
        (name, rtl, view, palette) => {
            const {ws, rect} = editor(rtl);
            expect(ws.svgGroup_.attrs['clip-path']).toMatch(/^url\(#kishufiyaViewClip\d+\)$/);
            const left = Number(rect.attrs.x);
            const right = left + Number(rect.attrs.width);
            expect([left, right]).toEqual(view);
            // a script that sits across the palette's edge is cut at it: nothing of the shown strip is inside the palette
            expect(Math.max(left, palette[0]) >= Math.min(right, palette[1])).toBe(true);
        }
    );
    test('a resize to another width moves the clip, it does not add another', () => {
        const {ws, rect, created} = editor(true);
        ws.getMetrics = () => ({absoluteLeft: 0, viewWidth: 700});
        ws.resize();
        expect(Number(rect.attrs.width)).toBe(700);
        expect(created.filter(el => el.name === 'clipPath')).toHaveLength(1);
    });
    test('a hidden workspace (no metrics) shows with no clip', () => {
        const {ws} = editor(true);
        ws.getMetrics = () => null;
        ws.resize();
        expect(ws.svgGroup_.attrs['clip-path']).toBeUndefined();
    });
    test('the flyout\'s own workspace (no toolbox, no scrollbar) is never clipped', () => {
        const {SB, created} = fakeNamespace();
        installScrollPolicy(SB);
        const flyoutWs = new SB.WorkspaceSvg();
        flyoutWs.svgGroup_ = element('g');
        flyoutWs.getMetrics = () => ({absoluteLeft: 0, viewWidth: 250});
        flyoutWs.resize();
        expect(flyoutWs.svgGroup_.attrs['clip-path']).toBeUndefined();
        expect(created).toHaveLength(0);
    });
    test('installing the policy twice wraps resize once: one clip, not two', () => {
        const {SB, created} = fakeNamespace();
        installScrollPolicy(SB);
        installScrollPolicy(SB);
        const ws = new SB.WorkspaceSvg();
        ws.toolbox_ = {};
        ws.scrollbar = {};
        ws.svgGroup_ = element('g');
        ws.getMetrics = () => ({absoluteLeft: 0, viewWidth: 1000});
        ws.resize();
        expect(created.filter(el => el.name === 'clipPath')).toHaveLength(1);
    });
    test('viewColumn: the view\'s own columns, none without a view', () => {
        expect(viewColumn({absoluteLeft: 310, viewWidth: 1000})).toEqual({x: 310, width: 1000});
        expect(viewColumn({viewWidth: 640})).toEqual({x: 0, width: 640});
        expect(viewColumn(null)).toBeNull();
        expect(viewColumn({absoluteLeft: 0, viewWidth: 0})).toBeNull();
    });
});
