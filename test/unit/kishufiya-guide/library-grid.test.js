// The library (sprite, backdrop, costume, sound: one window) is never taller than the visible window, so its grid is the scroller and
// the scroll reaches every tile (targets.js libraryItem / scrollerOf / spanOf agree; reveal.js brings the tile into sight).
// The grid's height is read from the real CSS (library.css, then the editor-compact userstyle that overrides it) by a small resolver, and
// laid out in a stand-in box: Node has no layout engine. The window's header and filter bar are taller than their nominal heights here
// (a larger font, a wrapped tag row): a grid sized as a percentage of the window minus fixed rems then overflows the window.
//   npx jest test/unit/kishufiya-guide/library-grid
import fs from 'fs';
import path from 'path';
import {bringIntoView} from '../../../src/components/kishufiya-guide/reveal.js';
import {revealTarget} from '../../../src/components/kishufiya-guide/targets.js';

const root = path.join(__dirname, '..', '..', '..', 'src');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const REM = 16;
const UNITS = {'$library-header-height': 3.125, '$library-filter-bar-height': 2.5};

// the declarations that apply to the grid (with the filter bar), later files and rules overriding earlier ones
const gridDeclarations = () => {
    const merged = {};
    for (const file of ['components/library/library.css', 'addons/addons/editor-compact/userstyle.css']) {
        const pattern = /([^{}]+)\{([^{}]*)\}/g;
        const css = read(file);
        pattern.lastIndex = 0;
        let match = pattern.exec(css);
        while (match) {
            const selector = match[1].trim();
            if (/library-scroll-grid/i.test(selector) && !/::/.test(selector)) {
                for (const line of match[2].split(';')) {
                    const [name, ...value] = line.split(':');
                    if (name.trim() && value.length) merged[name.trim()] = value.join(':').trim();
                }
            }
            match = pattern.exec(css);
        }
    }
    return merged;
};

// the grid's height in px inside a window `room` px tall, under a header and a filter bar `taken` px tall together
const gridHeight = (css, room, taken) => {
    const grows = /^\s*[1-9]/.test(css.flex || '') && /^0(px)?$/.test(css['min-height'] || '');
    if (grows) return room - taken;
    const calc = /calc\(100%\s*-\s*([^)]+)\)/.exec(css.height || '');
    if (!calc) return room - taken;
    const rems = calc[1].split(/\s*-\s*/).reduce((sum, part) => {
        const unit = UNITS[part.trim()];
        return sum + (unit !== undefined ? unit : parseFloat(part));
    }, 0);
    return room - (rems * REM);
};

let doc = null;
const box = (parent, {y = 0, height, inner = height, scroll = false}) => {
    const el = {
        parentElement: parent, y, height, scrollTop: 0, scrollLeft: 0, clientHeight: height, scrollHeight: inner,
        clientWidth: 100, scrollWidth: 100, width: 100, overflowY: scroll ? 'auto' : 'visible', overflowX: 'visible', ownerDocument: doc,
        top: () => (parent ? parent.top() + y - parent.scrollTop : y),
        getBoundingClientRect: () => ({left: 0, right: 100, width: 100, top: el.top(), bottom: el.top() + height, height}),
        closest: () => null
    };
    return el;
};
const styleOf = el => ({overflowY: el.overflowY, overflowX: el.overflowX});

describe('a library taller than the window', () => {
    test('a tile below the fold has a scroller inside the window and reveal brings it into sight', () => {
        doc = {scrollingElement: null};
        const windowHeight = 700;
        const menu = 48;
        const room = windowHeight - menu; // the modal fills the window under the menu bar
        const taken = 120; // header + filter bar, as drawn with a larger font: 20px more than nominal
        const css = gridHeight(gridDeclarations(), room, taken);
        // the modal: it scrolls itself only when its content is taller than it (the page is never scrolled)
        const content = taken + css;
        const modal = box(null, {y: menu, height: room, inner: Math.max(room, content), scroll: true});
        const grid = box(modal, {y: taken, height: css, inner: 101 * 60, scroll: true});
        const tile = box(grid, {y: 45 * 60, height: 60});
        const label = {textContent: 'City at night', closest: () => tile};
        global.document = {querySelectorAll: () => [label], querySelector: () => null, activeElement: null};
        global.window = {innerHeight: windowHeight, getComputedStyle: styleOf};

        // the library fits the window: nothing of it, so nothing of the grid, lies below the window
        expect(grid.getBoundingClientRect().bottom).toBeLessThanOrEqual(windowHeight);
        expect(modal.scrollHeight).toBeLessThanOrEqual(modal.clientHeight);
        expect(revealTarget({library: 'city at night'}, null)).toBe(true);
        expect(grid.scrollTop).toBeGreaterThan(0); // the grid is the scroller
        expect(modal.scrollTop).toBe(0);
        expect(tile.top()).toBeGreaterThanOrEqual(0);
        expect(tile.top() + tile.height).toBeLessThanOrEqual(windowHeight);
        expect(bringIntoView(tile, styleOf)).toBe(0); // already in sight: nothing left to move
    });
});
