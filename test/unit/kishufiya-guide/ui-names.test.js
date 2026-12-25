// ui-names.js: a pick that asks about a BUTTON (cap 'pick-ui'). A fake element tree stands for the page.
//   npx jest test/unit/kishufiya-guide/ui-names
import {nameOfElement, ASKED_UI, withPickUiCap, PICK_UI_CAPS} from '../../../src/components/kishufiya-guide/ui-names.js';
import {pickMode} from '../../../src/components/kishufiya-guide/veil-gate.js';
import {uiPickStep} from './gate-facts.js';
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
const click = (target, c = ctx(), release = at, allow = []) => {
    const down = uiPickStep(null, 'press', target, at, c, false, allow);
    const up = uiPickStep(down.press, 'release', target, release, c, false, allow);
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
    test('a category on the way is told by its name (picked {ui: "category"}), swallowed, never as "not a button"', () => {
        const category = el([CSS.category], el(['palette']));
        expect(nameOfElement(category, ctx())).toBe('category');
        expect(click(category)).toEqual({told: 'category', swallowed: true});
        const down = uiPickStep(null, 'press', category, at, ctx());
        expect(uiPickStep(down.press, 'release', category, at, ctx()).notButton).toBe(false);
    });
    test('a button with no selector in this editor is not named', () => {
        for (const no of ['add-asset', 'make-block', 'block-ok', 'category', 'add-page']) expect(ASKED_UI).not.toContain(no);
    });
});

describe('without ui the block pick is as it was', () => {
    test('pick {on: true} asks blocks only', () => {
        expect(pickMode({type: 'pick', on: true})).toEqual({picking: true, ui: false, allow: [], asked: ''});
        expect(pickMode({type: 'pick', on: true, ui: false}).ui).toBe(false);
    });
    test('pick {on: true, ui: true} asks buttons; off ends both', () => {
        expect(pickMode({type: 'pick', on: true, ui: true, allow: ['code-tab']})).toEqual({picking: true, ui: true, allow: ['code-tab', 'window-close'], asked: ''});
        expect(pickMode({type: 'pick', on: true, ui: true})).toEqual({picking: true, ui: true, allow: ['window-close'], asked: ''}); // a window's closer always passes, also from a page that sent no list
        expect(pickMode({type: 'pick', on: false, ui: true})).toEqual({picking: false, ui: false, allow: [], asked: ''});
    });
});

test('the cap pick-ui is announced on the welcome, once, and on nothing else', () => {
    expect(PICK_UI_CAPS).toEqual(['pick-ui']);
    const welcome = {type: 'engine-welcome', caps: ['session'], session: 0};
    expect(withPickUiCap(welcome).caps).toEqual(['session', 'pick-ui']);
    expect(withPickUiCap(withPickUiCap(welcome)).caps).toEqual(['session', 'pick-ui']);
    expect(withPickUiCap({type: 'other'})).toEqual({type: 'other'});
});

describe('the veil of a button question: only what the platform allows reaches the editor (decision 0221)', () => {
    const selectorOf = n => CSS[n] || null;
    test('a press in a button question never runs anything under the veil except the openers on the way and a window\'s closer: a name outside `allow` is swallowed, a name in it is told and NOT swallowed', () => {
        const allow = ['code-tab', 'window-close'];
        expect(click(el([CSS['code-tab']]), ctx({selectorOf}), at, allow)).toEqual({told: 'code-tab', swallowed: false});
        expect(click(el(['x'], el([CSS['window-close']])), ctx({selectorOf}), at, allow)).toEqual({told: null, swallowed: false}); // expectation-changed: a closer is never told (decision 0262: it is no button that is asked and no answer)
        for (const name of ['costumes-tab', 'sounds-tab', 'add-backdrop', 'add-sprite', 'make-variable', 'green-flag']) expect([name, click(el([CSS[name]]), ctx({selectorOf}), at, allow)]).toEqual([name, {told: name, swallowed: true}]);
        expect(click(FLAG, ctx(), at, allow)).toEqual({told: 'green-flag', swallowed: true}); // the right answer is told and not run either
        expect(click(el([]), ctx(), at, allow).swallowed).toBe(true); // no button: nothing runs
    });
    test('with no list nothing passes: every press is swallowed and told, the editor has no list of its own', () => {
        for (const name of ['code-tab', 'add-backdrop']) expect([name, click(el([CSS[name]]), ctx({selectorOf}))]).toEqual([name, {told: name, swallowed: true}]);
        expect(click(el([CSS['window-close']]), ctx({selectorOf}))).toEqual({told: null, swallowed: false}); // the closer of a window passes with no list too, and is never told (decision 0262)
    });
    test('the contract has no question-blind navigation list any more; the way names are all names the editor can name', () => {
        expect('navigation' in contract.pickUi).toBe(false);
        for (const name of contract.pickUi.neverAsked) expect(ASKED_UI).not.toContain(name);
        for (const opener of Object.values(contract.pickUi.reachedBy).flat()) expect([...ASKED_UI, ...contract.pickUi.neverAsked]).toContain(opener);
    });
});

// THE NEVER (Keren 19.12, a stuck child): a window opened during a question closes on a press - the opener works, the closer works, nothing inside stops the way back.
describe('a window opened during a question closes on a press', () => {
    const selectorOf = n => CSS[n] || null;
    test('every opener allowed on the way and the closer of its window are never swallowed; an opener is told as picked {ui}, the closer is told nothing', () => {
        const allow = [...contract.pickUi.reachedBy['window-close'], 'window-close'];
        for (const opener of contract.pickUi.reachedBy['window-close']) expect([opener, click(el([CSS[opener]]), ctx({selectorOf}), at, allow)]).toEqual([opener, {told: opener, swallowed: false}]);
        expect(click(el(['x'], el([CSS['window-close']])), ctx({selectorOf}), at, allow)).toEqual({told: null, swallowed: false}); // the closer passes and is never told: no answer (decision 0262)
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
