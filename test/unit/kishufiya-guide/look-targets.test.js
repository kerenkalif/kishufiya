// Node has no DOM and jsdom is not a dependency: a stand-in document that knows the two selector shapes UI uses,
// '[class*="x"]' and '[class*="x"] > li:nth-child(n)', is enough to resolve a target.
//   npx jest test/unit/kishufiya-guide/look-targets
import {resolve} from '../../../src/components/kishufiya-guide/targets.js';

const all = [];
const matches = (el, part) => {
    const tile = /^\[data-guide="([^"]+)"\]\[data-index="(\d+)"\]$/.exec(part);
    if (tile) return el.guide === tile[1] && el.index === Number(tile[2]);
    const g = /^\[data-guide="([^"]+)"\]$/.exec(part);
    if (g) return el.guide === g[1];
    const m = /^\[class\*="([^"]+)"\]$/.exec(part);
    return Boolean(m) && el.className.includes(m[1]);
};
const find = selector => {
    const [first, rest] = selector.split(' > ');
    const parents = all.filter(el => matches(el, first));
    if (!rest) return parents[0] || null;
    const n = Number(/nth-child\((\d)\)/.exec(rest)[1]);
    return parents.length ? parents[0].children[n - 1] || null : null;
};
global.document = {
    querySelector: selector => selector.split(', ').map(find)
        .find(Boolean) || null,
    activeElement: null
};

const box = (parent, className, height) => {
    const el = {className, children: [], getBoundingClientRect: () => ({left: 0, right: 50, top: 0, bottom: height, width: 50, height})};
    if (parent) parent.children.push(el);
    all.push(el);
    return el;
};

// heights: code tab 10, costumes tab 11, sounds tab 12, the asset list 300, the sprite list 400
const editor = selectedTab => {
    all.length = 0;
    const tabs = box(null, 'gui_tab-list_ab12', 99);
    ['code', 'costumes', 'sounds'].forEach((name, i) => {
        box(tabs, name === selectedTab ? 'react-tabs_tab is-selected' : 'react-tabs_tab', 10 + i);
    });
    box(null, 'selector_list-area_cd34', 300);
    box(null, 'sprite-selector_items-wrapper_ef56', 400);
    // three costumes, two of them with the same name: only the place tells them apart (heights 21, 22, 23)
    if (selectedTab === 'costumes') [21, 22, 23].forEach((h, i) => Object.assign(box(null, 'sprite-selector-item_x', h), {guide: 'costume-tile', index: i, name: 'a'}));
    // the menu bar's tidy button is there on the code tab only (menu-bar.jsx isCodeTab)
    if (selectedTab === 'code') box(null, 'menu-bar_item', 33).guide = 'tidy-blocks';
};

describe('look targets', () => {
    test('the tidy button: rung on the code tab; from the costumes or sounds tab the code tab first', () => {
        editor('code');
        expect(resolve({ui: 'tidy-blocks'}, null)).toMatchObject({via: 'ui', rect: {height: 33}});
        editor('costumes');
        expect(resolve({ui: 'tidy-blocks'}, null)).toMatchObject({via: 'ui', rect: {height: 10}});
        editor('sounds');
        expect(resolve({ui: 'tidy-blocks'}, null)).toMatchObject({via: 'ui', rect: {height: 10}});
    });
    test('the costume list with the costumes tab open: the whole list', () => {
        editor('costumes');
        expect(resolve({ui: 'costume-list'}, null)).toMatchObject({via: 'ui', rect: {height: 300}});
    });
    test('the costume list while the code or sounds tab is open: the costumes tab first', () => {
        editor('code');
        expect(resolve({ui: 'costume-list'}, null)).toMatchObject({via: 'ui', rect: {height: 11}});
        editor('sounds');
        expect(resolve({ui: 'costume-list'}, null)).toMatchObject({via: 'ui', rect: {height: 11}});
    });
    test('the sound list: the list when the sounds tab is open, its tab otherwise', () => {
        editor('sounds');
        expect(resolve({ui: 'sound-list'}, null)).toMatchObject({via: 'ui', rect: {height: 300}});
        editor('costumes');
        expect(resolve({ui: 'sound-list'}, null)).toMatchObject({via: 'ui', rect: {height: 12}});
    });
    test('the sprite list is there on any tab; a list that is not on the screen is missing', () => {
        editor('code');
        expect(resolve({ui: 'sprite-list'}, null)).toMatchObject({via: 'ui', rect: {height: 400}});
        editor('costumes');
        expect(resolve({ui: 'sprite-list'}, null)).toMatchObject({rect: {height: 400}});
        all.length = 0;
        expect(resolve({ui: 'sprite-list'}, null)).toEqual({missing: 'ui'});
    });
});

describe('costume-tile target', () => {
    test('a tile of the open costumes list resolves by its index, also when copies share a name', () => {
        editor('costumes');
        expect(resolve({ui: 'costume-tile', costume: 0}, null)).toMatchObject({via: 'ui', rect: {height: 21}});
        expect(resolve({ui: 'costume-tile', costume: 2}, null)).toMatchObject({via: 'ui', rect: {height: 23}});
    });
    test('another tab open: the costumes tab first', () => {
        editor('code');
        expect(resolve({ui: 'costume-tile', costume: 1}, null)).toMatchObject({via: 'ui', rect: {height: 11}});
        editor('sounds');
        expect(resolve({ui: 'costume-tile', costume: 1}, null)).toMatchObject({via: 'ui', rect: {height: 11}});
    });
    test('an index with no tile is missing, never another tile', () => {
        editor('costumes');
        for (const costume of [3, -1, 1.5, undefined, '1']) {
            expect(resolve({ui: 'costume-tile', costume}, null)).toEqual({missing: 'ui'});
        }
    });
});

describe('the add-extension button', () => {
    test('is found by its own class, not by the container around it', () => {
        all.length = 0;
        box(null, 'gui_extension-button-container_aa11', 77);
        expect(resolve({ui: 'add-extension'}, null)).not.toMatchObject({via: 'ui'});
        box(null, 'gui_extension-button_bb22', 33);
        expect(resolve({ui: 'add-extension'}, null)).toMatchObject({via: 'ui', rect: {height: 33}});
    });
});
