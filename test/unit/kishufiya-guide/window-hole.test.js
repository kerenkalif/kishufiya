// window-hole.js: an open window is a hole in every veil, so its closer is reachable (a window left open after a question closes in the next freeze)
//   npx jest test/unit/kishufiya-guide/window-hole
import {openWindowRect, veilCuts} from '../../../src/components/kishufiya-guide/window-hole.js';
import {blockedInFreeze, isWindowCloser} from '../../../src/components/kishufiya-guide/freeze-gate.js';

const WINDOW = {left: 100, top: 50, right: 700, bottom: 500, width: 600, height: 450};
const CODE = {left: 300, top: 100, right: 800, bottom: 600, width: 500, height: 500};
const doc = rect => ({querySelector: () => (rect ? {getBoundingClientRect: () => rect} : null)});

describe('an open window is a hole in every veil', () => {
    test('the open window is read from the page, and none open is none', () => {
        expect(openWindowRect(doc(WINDOW))).toBe(WINDOW);
        expect(openWindowRect(doc(null))).toBeNull();
        expect(openWindowRect(doc({...WINDOW, width: 0}))).toBeNull();
    });
    test('a question, a card and a plain freeze all leave the window uncovered; with no window the cuts are as they were', () => {
        expect(veilCuts({spotlight: true, holes: [CODE], code: CODE, openWindow: WINDOW})).toEqual([CODE, WINDOW]);
        expect(veilCuts({spotlight: false, holes: [], code: CODE, openWindow: WINDOW})).toEqual([CODE, WINDOW]);
        expect(veilCuts({spotlight: false, holes: [], code: null, openWindow: WINDOW})).toEqual([WINDOW]);
        expect(veilCuts({spotlight: true, holes: [CODE], code: CODE, openWindow: null})).toEqual([CODE]);
        expect(veilCuts({spotlight: false, holes: [], code: CODE, openWindow: null})).toEqual([CODE]);
    });
    test('a press the veil leaves reaches the real closer: the gate lets it through and still stops the rest of the window', () => {
        const closerCss = '[class*="modal_header-item-close_"]';
        const target = matching => ({closest: css => (css === closerCss && matching ? {} : null)});
        const where = el => ({point: {x: 650, y: 60}, holes: [], pickUi: false, inNotOpen: false, pressOn: 'other', inCode: false, view: false, closer: isWindowCloser(el, closerCss)});
        for (const frozen of [{spotlight: true}, {spotlight: false}]) {
            expect(blockedInFreeze(frozen, 'mousedown', where(target(true)))).toBe(false);
            expect(blockedInFreeze(frozen, 'mousedown', where(target(false)))).toBe(true);
        }
    });
});
