// One way to bring a target into the child's view (reveal.js bringIntoView, targets.js revealTarget, guide.js 'guide-reveal'; platform
// interface guide-reveal, 04.12.2026): every scrollable ancestor scrolls so the target is centred, and the editor then answers as a fresh
// guide-at. Stand-in boxes, document and workspace (Node has no DOM, jsdom is not a dependency).
//   npx jest test/unit/kishufiya-guide/reveal
import {bringIntoView} from '../../../src/components/kishufiya-guide/reveal.js';
import {revealTarget} from '../../../src/components/kishufiya-guide/targets.js';
import {attachGuide, handleGuide} from '../../../src/components/kishufiya-guide/guide.js';

jest.mock('../../../src/components/kishufiya-guide/guide.css', () => ({
    layer: 'layer', veil: 'veil', note: 'note', ring: 'ring', flash: 'flash', bubble: 'bubble', text: 'text', arrow: 'arrow',
    pointer: 'pointer', ghost: 'ghost', louder: 'louder', soft: 'soft', point: 'point', flashing: 'flashing',
    picking: 'picking', frozen: 'frozen'
}));

// A box of the layout: `y` from its parent's content top, `scroll` when it can scroll (content `inner` tall in `height`)
let doc = null;
const box = (parent, {y = 0, height, inner = height, scroll = false, name = ''}) => {
    const el = {
        parentElement: parent, name, y, height, scrollTop: 0, scrollLeft: 0, clientHeight: height, scrollHeight: inner,
        clientWidth: 100, scrollWidth: 100, width: 100, overflowY: scroll ? 'auto' : 'visible', overflowX: 'visible', ownerDocument: doc,
        top: () => (parent ? parent.top() + y - parent.scrollTop : y),
        getBoundingClientRect: () => ({left: 0, right: 100, width: 100, top: el.top(), bottom: el.top() + height, height}),
        closest: () => null
    };
    return el;
};
const styleOf = el => ({overflowY: el.overflowY, overflowX: el.overflowX});
const middle = el => el.top() + (el.height / 2);

beforeEach(() => {
    doc = {scrollingElement: null};
});

describe('bringIntoView', () => {
    test('bring-into-view-scrolls-every-ancestor', () => {
        // a page taller than the window, a modal in it, a list in the modal, a plain wrapper in the list: the tile is far down
        const page = box(null, {height: 800, inner: 2000});
        page.tagName = 'HTML';
        doc.scrollingElement = page;
        page.ownerDocument = doc;
        const modal = box(page, {y: 100, height: 600, inner: 1200, scroll: true});
        const list = box(modal, {y: 700, height: 500, inner: 3000, scroll: true}); // below the modal's own fold
        const wrapper = box(list, {y: 0, height: 3000});
        const tile = box(wrapper, {y: 2000, height: 100});
        tile.ownerDocument = doc;
        [modal, list, wrapper].forEach(one => {
            one.ownerDocument = doc;
        });
        expect(tile.top()).toBe(2800); // far below the window's 800
        const moved = bringIntoView(tile, styleOf);
        expect(list.scrollTop).toBeGreaterThan(0); // the innermost scrolled
        expect(modal.scrollTop).toBeGreaterThan(0); // the list itself was out of the modal's view: the outer box scrolled too
        expect(moved).toBe(2);
        expect(page.scrollTop).toBe(0); // never the page itself
        expect(tile.top()).toBeGreaterThanOrEqual(0);
        expect(tile.top() + tile.height).toBeLessThanOrEqual(800);
    });
});

describe('bringIntoView in a right-to-left box', () => {
    test('scrollLeft counts 0 down to -max: the box is kept inside that', () => {
        const row = box(null, {height: 100, scroll: true});
        row.direction = 'rtl';
        row.scrollWidth = 1000;
        row.clientWidth = 100;
        const tile = box(row, {height: 50});
        tile.getBoundingClientRect = () => ({left: -700, right: -650, width: 50, top: 0, bottom: 50, height: 50});
        row.overflowX = 'auto';
        bringIntoView(tile, el => ({overflowY: el.overflowY, overflowX: el.overflowX, direction: el.direction}));
        expect(row.scrollLeft).toBeLessThanOrEqual(0);
        expect(row.scrollLeft).toBeGreaterThanOrEqual(-900);
        expect(row.scrollLeft).toBeLessThan(0);
    });
});

describe('a library tile out of view: the grid is not the scroller', () => {
    test('library-tile-out-of-view-is-revealed', () => {
        // modal body (scrolls) > grid (does not scroll: it is taller than the window) > tile in row four
        const body = box(null, {height: 700, inner: 1500, scroll: true, name: 'body'});
        const grid = box(body, {y: 40, height: 1300, name: 'grid'});
        const tile = box(grid, {y: 1000, height: 100, name: 'tile'});
        const label = {textContent: 'City at night', closest: () => tile};
        global.document = {querySelectorAll: () => [label], querySelector: () => null, activeElement: null};
        global.window = {innerHeight: 700, getComputedStyle: styleOf};
        expect(tile.top()).toBe(1040);
        expect(revealTarget({library: 'city at night'}, null)).toBe(true);
        expect(grid.scrollTop).toBe(0);
        expect(body.scrollTop).toBeGreaterThan(0);
        expect(tile.top()).toBeGreaterThanOrEqual(0);
        expect(tile.top() + tile.height).toBeLessThanOrEqual(700);
        expect(Math.abs(middle(tile) - middle(body))).toBeLessThanOrEqual(1);
    });
    test('a target no finder knows is not revealed', () => {
        global.document = {querySelectorAll: () => [], querySelector: () => null, activeElement: null};
        expect(revealTarget({library: 'nothing'}, null)).toBe(false);
        expect(revealTarget(null, null)).toBe(false);
    });
});

describe('guide-reveal in the guide', () => {
    const told = [];
    const guideAts = () => told.filter(msg => msg.type === 'guide-at');
    let body = null;
    let tile = null;
    const elements = [];
    const element = () => {
        const classes = new Set();
        const attributes = new Map();
        const el = {
            style: {}, children: [], textContent: '', offsetWidth: 0, offsetHeight: 0,
            classList: {add: n => classes.add(n), remove: n => classes.delete(n), contains: n => classes.has(n), toggle: (n, on) => (on ? classes.add(n) : classes.delete(n))},
            setAttribute: (n, v) => attributes.set(n, String(v)), getAttribute: n => (attributes.has(n) ? attributes.get(n) : null),
            removeAttribute: n => attributes.delete(n), hasAttribute: n => attributes.has(n), appendChild: c => c
        };
        Object.defineProperty(el, 'className', {get: () => [...classes].join(' '), set: v => { classes.clear(); String(v).split(' ').filter(Boolean).forEach(n => classes.add(n)); }});
        elements.push(el);
        return el;
    };
    const vm = {editingTarget: {getName: () => 'Cat'}, on: () => {}, runtime: {on: () => {}, startHats: () => [], ioDevices: {}, getTargetForStage: () => null}};

    beforeAll(() => {
        jest.useFakeTimers();
        global.requestAnimationFrame = callback => setTimeout(() => callback(Date.now()), 16);
        global.MutationObserver = class {
            observe () {}
        };
        body = box(null, {height: 700, inner: 1500, scroll: true, name: 'body'});
        const grid = box(body, {y: 40, height: 1300, name: 'grid'});
        tile = box(grid, {y: 1000, height: 100, name: 'tile'});
        tile.closest = selector => (/scroll-grid/.test(selector) ? grid : null);
        const label = {textContent: 'City at night', closest: () => tile};
        const ws = {getParentSvg: () => null, getFlyout: () => null, getToolbox: () => null, getBlockById: () => null};
        global.window = {innerWidth: 1280, innerHeight: 700, addEventListener: () => {}, getComputedStyle: styleOf, ScratchBlocks: {getMainWorkspace: () => ws}};
        global.document = {
            body: element(), createElement: () => element(), querySelector: () => null,
            querySelectorAll: selector => (/library-item_library-item-name_/.test(selector) ? [label] : []), activeElement: null
        };
        attachGuide(vm, msg => told.push(msg));
    });
    afterAll(() => {
        handleGuide({type: 'guide-clear'});
        jest.advanceTimersByTime(200);
        jest.useRealTimers();
    });

    test('guide-reveal-re-answers-like-guide-at', () => {
        handleGuide({type: 'guide', id: 7, target: {library: 'City at night'}, draw: {at: {style: 'ring', colour: '#e53935', arrow: true}, way: {style: 'ring', colour: '#e53935', arrow: false}}});
        jest.advanceTimersByTime(250);
        const before = guideAts();
        expect(before.length).toBeGreaterThan(0);
        jest.advanceTimersByTime(1000);
        expect(guideAts().length).toBe(before.length); // unchanged: nothing is told again
        const first = before[before.length - 1];
        expect(first.rect.top).toBe(1040); // below the window
        handleGuide({type: 'guide-reveal', id: 7, target: {library: 'City at night'}});
        jest.advanceTimersByTime(250);
        const after = guideAts();
        expect(body.scrollTop).toBeGreaterThan(0); // brought into view
        expect(after.length).toBeGreaterThan(before.length); // answered again
        const answer = after[after.length - 1];
        expect(answer).toMatchObject({type: 'guide-at', id: 7, via: 'library'}); // the same message as the first answer
        expect(Object.keys(answer).sort()).toEqual(Object.keys(first).sort());
        expect(answer.rect.top).toBe(tile.top());
        expect(answer.rect.top + answer.rect.height).toBeLessThanOrEqual(700);
        // a reveal that finds nothing to scroll to is still answered as a fresh guide-at
        const found = guideAts().length;
        handleGuide({type: 'guide-reveal', id: 7, target: {library: 'No such tile'}});
        jest.advanceTimersByTime(250);
        expect(guideAts().length).toBeGreaterThan(found);
        // a reveal for another guide does nothing
        const count = guideAts().length;
        handleGuide({type: 'guide-reveal', id: 99, target: {library: 'City at night'}});
        jest.advanceTimersByTime(500);
        expect(guideAts().length).toBe(count);
    });
});
