// ui-names.js: a pick that asks about a BUTTON (cap 'pick-ui'). A fake element tree stands for the page.
//   npx jest test/unit/kishufiya-guide/ui-names
import {nameOfElement, uiPickStep, pickMode, ASKED_UI, NAVIGATION_UI, withPickUiCap, PICK_UI_CAPS} from '../../../src/components/kishufiya-guide/ui-names.js';
import {addButtonsDimmed} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import fs from 'fs';
import contract from '../../../src/components/kishufiya-guide/freeze-contract.cases.json';
import path from 'path';


// an element that `matches` the css strings in `marks`, inside `parentElement`
const el = (marks, parentElement = null) => ({marks, parentElement, matches: css => marks.includes(css)});
const CSS = {
    'green-flag': 'flag-css', 'add-backdrop': 'addbd-css', 'stage-tile': 'tile-css', stage: 'stage-css', 'costume-list': 'list-css',
    'sound-list': 'list-css', 'costume-tile': 'ctile-css', 'add-sprite': 'addsp-css', 'costumes-tab': 'ctab-css', 'sounds-tab': 'stab-css', 'code-tab': 'codetab-css',
    'make-variable': 'mv-css', category: 'cat-css', 'add-extension': 'addext-css',
    'window-close': 'close-css', 'add-menu-item': 'menu-css', 'variable-kept': 'kept-css'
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

describe('a tab is navigation: the way to a button of a shut tab (Keren 19.12, a button question is like a block question)', () => {
    test('a click on a tab is told as any button and is NEVER swallowed: the editor opens the tab; any other button is swallowed', () => {
        expect(NAVIGATION_UI).toEqual(contract.pickUi.navigation);
        for (const name of NAVIGATION_UI) expect([name, click(el([CSS[name]]), ctx({selectorOf: n => CSS[n] || null}))]).toEqual([name, {told: name, swallowed: false}]);
        expect(click(FLAG)).toEqual({told: 'green-flag', swallowed: true});
    });
    test('every navigation name is a name the editor asks, but the contract\'s neverAsked (category, window-close)', () => {
        for (const name of NAVIGATION_UI.filter(one => !contract.pickUi.neverAsked.includes(one))) expect(ASKED_UI).toContain(name);
        for (const name of contract.pickUi.neverAsked) {
            expect(ASKED_UI).not.toContain(name);
            expect(NAVIGATION_UI).toContain(name);
        }
    });
});

// THE NEVER (Keren 19.12, a stuck child): a window opened during a question closes on a press - the opener works, the closer works, nothing inside stops the way back.
describe('a window opened during a question closes on a press', () => {
    const selectorOf = n => CSS[n] || null;
    test('every opener and the closer of its window are never swallowed, and each is told as picked {ui}', () => {
        for (const opener of contract.pickUi.reachedBy['window-close']) expect([opener, click(el([CSS[opener]]), ctx({selectorOf}))]).toEqual([opener, {told: opener, swallowed: false}]);
        expect(click(el(['x'], el([CSS['window-close']])), ctx({selectorOf}))).toEqual({told: 'window-close', swallowed: false});
    });
    test('the fan menu items inside the add button are inert: swallowed, said as "not a button", never an answer', () => {
        const item = el(['paint'], el([CSS['add-menu-item']], el([CSS['add-sprite']])));
        const down = uiPickStep(null, 'press', item, at, ctx({selectorOf}));
        const up = uiPickStep(down.press, 'release', item, at, ctx({selectorOf}));
        expect([down.swallow, up.swallow, up.tell, up.notButton]).toEqual([true, true, null, true]);
        expect(click(el([CSS['variable-kept']]), ctx({selectorOf})).told).toBeNull();
    });
});

describe('a question about a button has no screen fact: the editor says no ui-pressable and the gate never takes a button away (19.12 donuts)', () => {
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
    test('no rule of the stylesheet takes pointer-events from an add or a delete button: what a freeze dims is still pressable (a button is always reachable)', () => {
        const css = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.css'), 'utf8');
        const rule = css.match(/\.dimsAdd[^{]*\{[^}]*\}/);
        expect(rule).not.toBeNull();
        expect(rule[0]).not.toMatch(/pointer-events/);
        expect(css).not.toMatch(/(add-button_|delete-button)[^{]*\{[^}]*pointer-events:\s*none/);
        expect(Object.keys(contract.pickUi).filter(key => /pressable/i.test(key))).toEqual([]);
    });
});
