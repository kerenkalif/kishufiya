// ui-names.js: a pick that asks about a BUTTON (cap 'pick-ui'). A fake element tree stands for the page.
//   npx jest test/unit/kishufiya-guide/ui-names
import {nameOfElement, uiPickStep, pickMode, ASKED_UI, withPickUiCap, PICK_UI_CAPS, buttonsOnScreen, pressableNames, pressableToTell, RESEND_TICKS} from '../../../src/components/kishufiya-guide/ui-names.js';
import {addButtonsDimmed} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import fs from 'fs';
import contract from '../../../src/components/kishufiya-guide/freeze-contract.cases.json';
import path from 'path';


// an element that `matches` the css strings in `marks`, inside `parentElement`
const el = (marks, parentElement = null) => ({marks, parentElement, matches: css => marks.includes(css)});
const CSS = {
    'green-flag': 'flag-css', 'add-backdrop': 'addbd-css', 'stage-tile': 'tile-css', stage: 'stage-css', 'costume-list': 'list-css',
    'sound-list': 'list-css', 'costume-tile': 'ctile-css', 'add-sprite': 'addsp-css'
};
const ctx = (over = {}) => ({selectorOf: name => CSS[name] || null, tabOpen: () => true, onSprite: () => false, ...over});
const FLAG = el([CSS['green-flag']]);
const STAGE = el([CSS.stage]);
const CANVAS = el([], STAGE);
const at = {x: 10, y: 10};

// a whole click on `target`: press, release, then what the editor's own handler would still have seen
const click = (target, c = ctx(), release = at) => {
    const down = uiPickStep(null, 'press', target, at, c);
    const up = uiPickStep(down.press, 'release', target, release, c);
    return {told: up.tell, swallowed: down.swallow && up.swallow};
};

describe('a pick that asks about a button', () => {
    test('a press on a named button says picked {ui}, and the press does not run', () => {
        expect(click(FLAG)).toEqual({told: 'green-flag', swallowed: true});
    });
    test('a press on a part inside a named part names the inner one (add-backdrop inside the stage tile)', () => {
        const add = el([CSS['add-backdrop']], el([CSS['stage-tile']]));
        expect(click(add).told).toBe('add-backdrop');
        expect(click(el([], el([CSS['stage-tile']]))).told).toBe('stage-tile');
    });
    test('a press elsewhere says nothing, and nothing runs', () => {
        const other = el(['something-else'], el([]));
        expect(nameOfElement(other, ctx())).toBeNull();
        expect(click(other)).toEqual({told: null, swallowed: true});
    });
    test('a press that moved away is no pick', () => {
        expect(click(FLAG, ctx(), {x: 60, y: 10}).told).toBeNull();
    });
    test('a press alone tells nothing', () => {
        expect(uiPickStep(null, 'press', FLAG, at, ctx()).tell).toBeNull();
    });
    test('the code area background pans: it is not swallowed', () => {
        expect(uiPickStep(null, 'press', el([]), at, ctx(), true).swallow).toBe(false);
    });
    test('a sprite on the stage is the sprite, not stage; the stage alone is stage', () => {
        expect(click(CANVAS, ctx({onSprite: () => true}))).toEqual({told: null, swallowed: true});
        expect(click(CANVAS, ctx({onSprite: () => false})).told).toBe('stage');
    });
    test('costume-list and sound-list share an element: the open tab says which', () => {
        const list = el([CSS['costume-list']]);
        expect(nameOfElement(list, ctx({tabOpen: tab => tab === 'costumes-tab'}))).toBe('costume-list');
        expect(nameOfElement(list, ctx({tabOpen: tab => tab === 'sounds-tab'}))).toBe('sound-list');
        expect(nameOfElement(el([CSS['costume-tile']], list), ctx())).toBe('costume-tile');
    });
    test('a button with no selector in this editor is not named', () => {
        for (const no of ['add-asset', 'make-block', 'block-ok', 'category', 'add-page']) expect(ASKED_UI).not.toContain(no);
    });
});

describe('without ui the block pick is as it was', () => {
    test('pick {on: true} asks blocks only', () => {
        expect(pickMode({type: 'pick', on: true})).toEqual({picking: true, ui: false});
        expect(pickMode({type: 'pick', on: true, ui: false}).ui).toBe(false);
    });
    test('pick {on: true, ui: true} asks buttons; off ends both', () => {
        expect(pickMode({type: 'pick', on: true, ui: true})).toEqual({picking: true, ui: true});
        expect(pickMode({type: 'pick', on: false, ui: true})).toEqual({picking: false, ui: false});
    });
});

test('the cap pick-ui is announced on the welcome, once, and on nothing else', () => {
    expect(PICK_UI_CAPS).toEqual(['pick-ui']);
    const welcome = {type: 'engine-welcome', caps: ['session'], session: 0};
    expect(withPickUiCap(welcome).caps).toEqual(['session', 'pick-ui']);
    expect(withPickUiCap(withPickUiCap(welcome)).caps).toEqual(['session', 'pick-ui']);
    expect(withPickUiCap({type: 'other'})).toEqual({type: 'other'});
});

// what is on the screen now: fake elements with a rect, found by css
const box = (left, top, w = 40, h = 20) => ({left, top, right: left + w, bottom: top + h, width: w, height: h});
const part = (css, rect, inside = []) => ({css, rect, contains: other => inside.includes(other), getBoundingClientRect: () => rect});
// elementFromPoint: the LAST part whose rect holds the point is on top (a covering part listed after the covered one); `covers` are parts that are on top and are no named button
const rootOf = (parts, covers = []) => ({
    querySelectorAll: css => parts.filter(one => one.css === css),
    elementFromPoint: (x, y) => [...parts, ...covers].filter(one => x >= one.rect.left && x <= one.rect.right && y >= one.rect.top && y <= one.rect.bottom).pop() || null
});
const screen = (over = {}) => ({selectorOf: name => CSS[name] || null, tabOpen: () => true, modal: () => null, view: () => ({width: 800, height: 600}), makeVariableRect: () => null, ...over});

describe('which buttons are on the screen now (the fact the page asks a question from)', () => {
    test('a part that is drawn, inside the window and in the open tab is on the screen once, in the contract\'s order', () => {
        const parts = [part(CSS['add-sprite'], box(10, 10)), part(CSS['green-flag'], box(60, 10))];
        expect(pressableNames(buttonsOnScreen(screen(), rootOf(parts)))).toEqual(['green-flag', 'add-sprite']);
    });
    test('a part with no size, outside the window or in another tab is not', () => {
        const parts = [part(CSS['green-flag'], box(0, 0, 0, 0)), part(CSS['add-sprite'], box(900, 10)), part(CSS['costume-list'], box(10, 10))];
        expect(buttonsOnScreen(screen({tabOpen: () => false}), rootOf(parts))).toEqual([]);
        expect(pressableNames(buttonsOnScreen(screen({tabOpen: tab => tab === 'costumes-tab'}), rootOf(parts)))).toEqual(['costume-list']);
    });
    test('the palette\'s make-variable button is on the screen only while the palette shows it', () => {
        const button = {css: null, rect: box(5, 5), contains: () => false, getBoundingClientRect: () => box(5, 5)};
        const shown = screen({makeVariableRect: () => box(5, 5), buttonOf: el => (el === button ? 'make-variable' : null)});
        expect(pressableNames(buttonsOnScreen(shown, rootOf([button])))).toEqual(['make-variable']);
        expect(pressableNames(buttonsOnScreen(screen(), rootOf([])))).toEqual([]);
    });
    test('behind a window of the editor only what is inside the window can be pressed', () => {
        const inside = part(CSS['add-sprite'], box(10, 10));
        const outside = part(CSS['green-flag'], box(60, 10));
        const modal = {contains: other => other === inside};
        expect(pressableNames(buttonsOnScreen(screen({modal: () => modal, makeVariableRect: () => box(5, 5)}), rootOf([inside, outside])))).toEqual(['add-sprite']);
    });
    test('a part under another thing is on the screen but cannot be pressed, so it is not told: a full-screen stage, a recording window, a menu, a keyboard', () => {
        const parts = [part(CSS['add-sprite'], box(10, 10)), part(CSS['green-flag'], box(100, 10))];
        const cover = {css: null, rect: box(0, 0, 90, 60), contains: () => false, getBoundingClientRect: () => box(0, 0, 90, 60)};
        expect(pressableNames(buttonsOnScreen(screen(), rootOf(parts, [cover])))).toEqual(['green-flag']);
        // covered only at the edge: the middle of the rectangle is what a press lands on
        const edge = {css: null, rect: box(40, 0, 20, 60), contains: () => false, getBoundingClientRect: () => box(40, 0, 20, 60)};
        expect(pressableNames(buttonsOnScreen(screen(), rootOf([parts[0]], [edge])))).toEqual(['add-sprite']);
        // something inside the part on top of its middle (its own label) is still the part
        const label = {css: null, rect: box(20, 15, 10, 10), contains: () => false, getBoundingClientRect: () => box(20, 15, 10, 10)};
        const inner = part(CSS['add-sprite'], box(10, 10), [label]);
        expect(pressableNames(buttonsOnScreen(screen(), rootOf([inner], [label])))).toEqual(['add-sprite']);
    });
    test('make-variable is told only when what is on top of its rectangle is the palette button', () => {
        const button = {css: null, rect: box(5, 5), contains: () => false, getBoundingClientRect: () => box(5, 5)};
        const cover = {css: null, rect: box(0, 0, 100, 100), contains: () => false, getBoundingClientRect: () => box(0, 0, 100, 100)};
        const on = screen({makeVariableRect: () => box(5, 5), buttonOf: el => (el === button ? 'make-variable' : null)});
        expect(pressableNames(buttonsOnScreen(on, rootOf([button])))).toEqual(['make-variable']);
        expect(pressableNames(buttonsOnScreen(on, rootOf([button], [cover])))).toEqual([]);
    });
    test('told on load, on a change, and again after a while, never in between', () => {
        let step = pressableToTell(null, ['green-flag']);
        expect(step.message).toEqual({type: 'ui-pressable', names: ['green-flag']});
        for (let tick = 1; tick < RESEND_TICKS; tick += 1) {
            step = pressableToTell(step.last, ['green-flag']);
            expect(step.message).toBeNull();
        }
        step = pressableToTell(step.last, ['green-flag']);
        expect(step.message).not.toBeNull();
        expect(pressableToTell(step.last, ['green-flag', 'stop']).message.names).toEqual(['green-flag', 'stop']);
    });
});

describe('a button question never changes the editor\'s answer about its own button (19.12 donuts, the 400 ms loop)', () => {
    const own = {css: null, rect: box(0, 0, 800, 600), contains: () => false, getBoundingClientRect: () => box(0, 0, 800, 600)};
    const layered = (parts, overlays) => ({
        ...rootOf(parts, overlays),
        elementsFromPoint: (x, y) => [...parts, ...overlays].filter(one => x >= one.rect.left && x <= one.rect.right && y >= one.rect.top && y <= one.rect.bottom).reverse()
    });
    test('the page\'s own veil over a button does not make it unpressable', () => {
        const parts = [part(CSS['add-sprite'], box(10, 10))];
        expect(pressableNames(buttonsOnScreen(screen({isOwn: el => el === own}), layered(parts, [own])))).toEqual(['add-sprite']);
    });
    test('a thing of the editor over a button still does', () => {
        const parts = [part(CSS['add-sprite'], box(10, 10))];
        const menu = {css: null, rect: box(0, 0, 90, 60), contains: () => false, getBoundingClientRect: () => box(0, 0, 90, 60)};
        expect(buttonsOnScreen(screen({isOwn: el => el === own}), layered(parts, [own, menu]))).toEqual([]);
    });
    test('the freeze does not dim the add buttons while a button is asked, and does when it is not', () => {
        expect(addButtonsDimmed({spotlight: true}, true)).toBe(false);
        expect(addButtonsDimmed({spotlight: true}, false)).toBe(true);
        expect(addButtonsDimmed(null, false)).toBe(false);
    });
    test('the stylesheet dims by that class, never by the bare frozen class', () => {
        const css = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.css'), 'utf8');
        expect(css).not.toMatch(/\.frozen\b/);
        expect(css).toMatch(/\.dimsAdd :global\(\[class\*="_add-button_"\]\)/);
    });
    test('the platform\'s own gate never enters ui-pressable: no rule of the stylesheet takes pointer-events from an add or a delete button (contract pickUi.pressableNever)', () => {
        const css = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.css'), 'utf8');
        const rule = css.match(/\.dimsAdd[^{]*\{[^}]*\}/);
        expect(rule).not.toBeNull();
        expect(rule[0]).not.toMatch(/pointer-events/);
        expect(css).not.toMatch(/(add-button_|delete-button)[^{]*\{[^}]*pointer-events:\s*none/);
        expect(typeof contract.pickUi.pressableNever).toBe('string');
    });
});
