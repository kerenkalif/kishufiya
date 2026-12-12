import fs from 'fs';
import path from 'path';
import {flyoutHeight, installFlyoutPolicy} from '../../../src/lib/kishufiya-flyout.js';
import {reserveMetrics} from '../../../src/components/kishufiya-guide/detect.js';
import columns from '../../../src/addons/addons/columns/userscript.js';

// #54: the palette keeps its full height while the guide's strips are reserved. Every test goes through production code
// (flyoutHeight, installFlyoutPolicy, the columns addon's wrapper); on 6c44ed4 (height from the reserved metrics) each fails.
const OWN = {viewHeight: 600, viewWidth: 700, absoluteTop: 0};
const reservedWs = (top = 90, bottom = 40) => {
    const ws = {kishufiyaOwnMetrics: function () { return OWN; }};
    ws.getMetrics = function () { return reserveMetrics(OWN, top, bottom); };
    return ws;
};

describe('palette keeps its full height under reserve (#54)', () => {
    test('the reserved metrics are shorter, the palette height is not', () => {
        const ws = reservedWs();
        expect(ws.getMetrics().viewHeight).toBe(470);
        expect(flyoutHeight(ws)).toBe(600);
        expect(flyoutHeight(ws, 50)).toBe(550);
    });
    test('no guide wrapper: the workspace metrics are used; no workspace: 0', () => {
        expect(flyoutHeight({getMetrics: () => ({viewHeight: 300})}, 20)).toBe(280);
        expect(flyoutHeight(null)).toBe(0);
        expect(flyoutHeight({getMetrics: () => null})).toBe(0);
    });
    test('position() lays the palette out from the unreserved metrics and gives the reserved ones back', () => {
        const seen = [];
        const SB = {VerticalFlyout: {prototype: {position () { seen.push(this.targetWorkspace_.getMetrics().viewHeight); }}}};
        installFlyoutPolicy(SB);
        installFlyoutPolicy(SB);
        const ws = reservedWs();
        const reserved = ws.getMetrics;
        SB.VerticalFlyout.prototype.position.call({targetWorkspace_: ws});
        expect(seen).toEqual([600]);
        expect(ws.getMetrics).toBe(reserved);
    });
    test('the columns addon, a second wrapper of position(), sizes the palette through flyoutHeight', async () => {
        const proto = {position () {}, getWidth () { return 100; }, isVisible: () => true};
        const Blockly = {
            VerticalFlyout: {prototype: proto},
            Toolbox: {prototype: {position () {}}, CategoryMenu: {prototype: {createDom () {}, populate () {}, dispose () {}}}},
            TOOLBOX_AT_RIGHT: 1, utils: {setCssTransform () {}}, getMainWorkspace: () => ({getToolbox: () => null})
        };
        const noop = () => {};
        global.document = {body: {classList: {add: noop, remove: noop}}};
        const attrs = {};
        const el = {setAttribute: (k, v) => { attrs[k] = v; }, closest: () => ({style: {setProperty: noop}, parentElement: {style: {setProperty: noop}}})};
        const addon = {
            self: {disabled: false, addEventListener: noop},
            tab: {traps: {getBlockly: async () => Blockly}, waitForElement: () => new Promise(noop)}
        };
        columns({addon, msg: noop, console}); // ends in a wait that never returns; everything before it has run after one tick
        await new Promise(resolve => setImmediate(resolve));
        const ws = reservedWs();
        proto.position.call({
            targetWorkspace_: ws, parentToolbox_: {HtmlDiv: {offsetHeight: 50}, getWidth: () => 310}, toolboxPosition_: 0,
            isVisible: () => true, setBackgroundPath_: noop, svgGroup_: el, scrollbar_: null, getWidth: () => 310
        });
        expect(attrs.height).toBe(550);
    });
    test('the columns addon keeps no copy of the height rule, and pull.js re-applies the rewrite', () => {
        const src = rel => fs.readFileSync(path.join(__dirname, '../../../src', rel), 'utf8');
        expect(src('addons/addons/columns/userscript.js')).not.toMatch(/viewHeight\s*-/);
        expect(src('addons/pull.js')).toContain('rewriteFlyoutHeight(id, contents)');
    });
});
