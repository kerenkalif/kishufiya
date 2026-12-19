// What the editor reports for the conductor: dialog, next, clip, carried and 'guide-busy' (rects.js), and that a 'located' answer carries them.
//   npx jest test/unit/kishufiya-guide/rects
import {dialogBox, nextBox, closeBox, openerBoxes, readRects} from '../../../src/components/kishufiya-guide/rects-dom.js';
import {rectsOf, visibleOf, isBusy, busyEdge, frame, busyTracker} from '../../../src/components/kishufiya-guide/rects.js';
import {looked, newContract, hearWith} from '../../../src/components/kishufiya-guide/session.js';

const box = (left, top, width, height) => ({left, top, width, height, right: left + width, bottom: top + height});

describe('rectsOf', () => {
    test('only what is there: nothing in, nothing said', () => {
        expect(rectsOf({})).toEqual({});
        expect(rectsOf()).toEqual({});
        expect(rectsOf({dialog: box(0, 0, 0, 10), carried: false})).toEqual({});
    });
    test('boxes as whole pixels, carried only when true', () => {
        expect(rectsOf({dialog: box(10.4, 20.6, 100, 50), next: {left: 1, top: 2, right: 11, bottom: 22}, clip: box(0, 0, 5, 5), carried: true}))
            .toEqual({dialog: {left: 10, top: 21, width: 100, height: 50}, next: {left: 1, top: 2, width: 10, height: 20}, clip: {left: 0, top: 0, width: 5, height: 5}, carried: true});
    });
});

describe('visibleOf', () => {
    test('a container taller than the window is cut at the window', () => {
        expect(visibleOf(box(0, -100, 200, 2000), {left: 0, top: 0, right: 800, bottom: 600})).toEqual({left: 0, top: 0, width: 200, height: 600});
    });
    test('wholly off screen: none', () => {
        expect(visibleOf(box(0, 700, 200, 50), {left: 0, top: 0, right: 800, bottom: 600})).toBeNull();
        expect(visibleOf(null, {left: 0, top: 0, right: 1, bottom: 1})).toBeNull();
    });
});

describe('busy', () => {
    test('a carried block, a library with nothing in it, a dialog that moved: busy; still: not', () => {
        expect(isBusy({carried: true})).toBe(true);
        expect(isBusy({loading: true})).toBe(true);
        expect(isBusy({dialog: box(0, 0, 10, 10), lastDialog: box(0, 5, 10, 10)})).toBe(true);
        expect(isBusy({dialog: box(0, 0, 10, 10), lastDialog: null})).toBe(true);
        expect(isBusy({dialog: box(0, 0, 10, 10), lastDialog: box(0, 0, 10, 10)})).toBe(false);
        expect(isBusy({})).toBe(false);
    });
    test('one event per change, none while idle', () => {
        expect(busyEdge(false, false)).toBeNull();
        expect(busyEdge(false, true)).toEqual({type: 'guide-busy', on: true});
        expect(busyEdge(true, true)).toBeNull();
        expect(busyEdge(true, false)).toEqual({type: 'guide-busy', on: false});
    });
    test('frame ignores a box with no size', () => {
        expect(frame(box(1, 1, 0, 0))).toBeNull();
    });
});

describe('a located answer carries the rects', () => {
    test('found: dialog, next, clip, carried are in the answer; absent when the look has none', () => {
        let s = newContract();
        hearWith(s, {type: 'locate', session: 1, request: 5, want: {key: 'k', point: {ui: 'flag'}}}, next => { s = next; }, () => true, () => {});
        const rects = rectsOf({dialog: box(1, 2, 3, 4), carried: true});
        const step = looked(s, 5, {rect: {left: 0, top: 0, width: 5, height: 5}, via: 'ui', rects}, 0, 1000);
        expect(step.say).toHaveLength(1);
        expect(step.say[0]).toMatchObject({type: 'located', found: true, dialog: {left: 1, top: 2, width: 3, height: 4}, carried: true});
        expect(step.say[0]).not.toHaveProperty('next');
        const plain = looked(s, 5, {rect: {left: 0, top: 0, width: 5, height: 5}, via: 'ui'}, 0, 1000);
        expect(plain.say[0]).not.toHaveProperty('dialog');
    });
});

describe('busy never stays on after the guide stops', () => {
    test('busy told, then the guide stops: one on:false, and the next guide starts clean', () => {
        const t = busyTracker();
        expect(t.look({carried: true})).toEqual({type: 'guide-busy', on: true});
        expect(t.stop()).toEqual({type: 'guide-busy', on: false});
        expect(t.stop()).toBeNull();
        // a new guide, the same still dialog: it is not "moved" from the last guide's dialog beyond the first look
        expect(t.look({dialog: box(0, 0, 10, 10)})).toEqual({type: 'guide-busy', on: true});
        expect(t.look({dialog: box(0, 0, 10, 10)})).toEqual({type: 'guide-busy', on: false});
    });
    test('never told busy: stopping says nothing', () => {
        expect(busyTracker().stop()).toBeNull();
    });
});

describe('the dialog is never the full-screen overlay', () => {
    const rect = {left: 0, top: 0, width: 1000, height: 800};
    const doc = parts => ({querySelectorAll: () => [], querySelector: sel => (Object.keys(parts).find(k => sel.includes(k)) ? parts[Object.keys(parts).find(k => sel.includes(k))] : null)});
    test('only the overlay found: no dialog reported', () => {
        const overlay = {getBoundingClientRect: () => rect, querySelector: () => null};
        expect(dialogBox(doc({'modal_modal-overlay': overlay}))).toBeNull();
        expect(nextBox(doc({'modal_modal-overlay': overlay}))).toBeNull();
    });
});

// #107 part 2: the closer of an open window and the openers on the way are their own fields, never `next`
describe('the closer and the openers are reported as their own fields', () => {
    const modalRect = box(100, 50, 800, 600);
    const closer = {getBoundingClientRect: () => box(850, 55, 40, 40)};
    const nothing = {getBoundingClientRect: () => box(0, 0, 0, 0)};
    const modal = {getBoundingClientRect: () => modalRect, querySelector: () => null, querySelectorAll: sel => (sel.includes('modal_header-item-close_') ? [closer, nothing] : [])};
    const docWith = (parts, all = {}) => ({
        querySelector: sel => (sel.includes('modal_modal-content') ? parts.modal || null : null),
        querySelectorAll: sel => Object.keys(all).filter(k => sel.includes(k)).flatMap(k => all[k]),
    });
    test('rectsOf: close is whole pixels, openers a list, both absent when none', () => {
        expect(rectsOf({close: box(850.4, 55, 40, 40), openers: [box(1, 2, 3, 4), box(0, 0, 0, 0)]}))
            .toEqual({close: {left: 850, top: 55, width: 40, height: 40}, openers: [{left: 1, top: 2, width: 3, height: 4}]});
        expect(rectsOf({close: null, openers: []})).toEqual({});
    });
    test('a library open with no OK: close is its X and next stays absent', () => {
        const doc = docWith({modal});
        expect(closeBox(doc)).toMatchObject({left: 850, top: 55});
        expect(nextBox(doc)).toBeNull();
        expect(readRects(doc, null, null)).toMatchObject({dialog: {left: 100, top: 50, width: 800, height: 600}, close: {left: 850, top: 55, width: 40, height: 40}});
        expect(readRects(doc, null, null)).not.toHaveProperty('next');
    });
    test('no window open: no closer', () => {
        expect(closeBox(docWith({}))).toBeNull();
        expect(readRects(docWith({}), null, null)).not.toHaveProperty('close');
    });
    test('openers: only while the platform let names through; the closer is not one of them; a name off screen is left out', () => {
        const tab = {getBoundingClientRect: () => box(10, 20, 100, 30)};
        const doc = docWith({}, {'nth-child(1)': [tab]});
        expect(openerBoxes(doc, ['code-tab', 'window-close', 'costumes-tab'])).toHaveLength(1);
        expect(readRects(doc, null, null)).not.toHaveProperty('openers');
        expect(readRects(doc, null, null, ['code-tab'])).toMatchObject({openers: [{left: 10, top: 20, width: 100, height: 30}]});
        expect(readRects(doc, null, null, [])).not.toHaveProperty('openers');
    });
});
