// Keeping the code in sight (detect.js anyRectInView, mayRescroll, firstScriptId, viewSignature), iPad 29.11.
//   npx jest test/unit/kishufiya-guide/keep-visible
import {anyRectInView, mayRescroll, firstScriptId, viewSignature, VIEW_IDLE_MS} from '../../../src/components/kishufiya-guide/detect.js';

const area = {left: 100, top: 50, right: 700, bottom: 500};
const box = (left, top, w = 80, h = 40) => ({left, top, right: left + w, bottom: top + h});

describe('anyRectInView', () => {
    test('a block inside, or only partly inside, is seen', () => {
        expect(anyRectInView([box(200, 100)], area)).toBe(true);
        expect(anyRectInView([box(660, 480)], area)).toBe(true);
    });
    test('every block far away or only touching the edge: none seen', () => {
        expect(anyRectInView([box(2000, 100), box(200, -900)], area)).toBe(false);
        expect(anyRectInView([box(700, 100)], area)).toBe(false);
    });
    test('one block of several is enough', () => {
        expect(anyRectInView([box(2000, 100), box(300, 300)], area)).toBe(true);
    });
    test('no code area yet: not judged (null), so nothing is moved', () => {
        expect(anyRectInView([box(0, 0)], null)).toBe(null);
    });
});

describe('mayRescroll', () => {
    test('out of view, nothing in hand, view still long enough: yes', () => {
        expect(mayRescroll({unseen: true, dragging: false, idleMs: VIEW_IDLE_MS})).toBe(true);
    });
    test('the child scrolled a moment ago: no (it must not fight their search)', () => {
        expect(mayRescroll({unseen: true, dragging: false, idleMs: VIEW_IDLE_MS - 1})).toBe(false);
    });
    test('a block in the hand: no, however long the view stood still', () => {
        expect(mayRescroll({unseen: true, dragging: true, idleMs: 60000})).toBe(false);
    });
    test('in view: nothing to do', () => {
        expect(mayRescroll({unseen: false, dragging: false, idleMs: 60000})).toBe(false);
    });
});

describe('firstScriptId', () => {
    const blocks = [{id: 'b', x: 300, y: 10}, {id: 'a', x: 50, y: 10}, {id: 'c', x: 0, y: 200}];
    test('top first, then the side the code begins on', () => {
        expect(firstScriptId(blocks, false)).toBe('a');
        expect(firstScriptId(blocks, true)).toBe('b');
    });
    test('no scripts: null', () => {
        expect(firstScriptId([], false)).toBe(null);
    });
});

describe('viewSignature', () => {
    test('changes with a scroll, a zoom or another area, not with noise under a pixel', () => {
        const a = viewSignature({scrollX: 10.2, scrollY: 5, scale: 0.675}, area);
        expect(viewSignature({scrollX: 10.4, scrollY: 5, scale: 0.675}, area)).toBe(a);
        expect(viewSignature({scrollX: 40, scrollY: 5, scale: 0.675}, area)).not.toBe(a);
        expect(viewSignature({scrollX: 10.2, scrollY: 5, scale: 0.8}, area)).not.toBe(a);
        expect(viewSignature({scrollX: 10.2, scrollY: 5, scale: 0.675}, {...area, bottom: 400})).not.toBe(a);
    });
});
