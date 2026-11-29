// Keeping the code in sight (detect.js anyRectInView, mayRescroll, firstScriptId, viewSignature), iPad 29.11.
//   npx jest test/unit/kishufiya-guide/keep-visible
import {anyRectInView, mayRescroll, firstScriptId, viewSignature, nextViewClock, VIEW_IDLE_MS} from '../../../src/components/kishufiya-guide/detect.js';
import {keepScriptsVisible, cancelKeepVisible} from '../../../src/components/kishufiya-guide/keep-visible.js';
import {trackPointer, pointerHeld, clearPointers} from '../../../src/components/kishufiya-guide/pointer-hold.js';
import * as targets from '../../../src/components/kishufiya-guide/targets.js';

jest.mock('../../../src/components/kishufiya-guide/targets.js', () => ({workspace: jest.fn(), codeArea: jest.fn()}));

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


// The idle clock as guide.js runs it: one tick = one look. `held`: a pointer down or a block in the hand.
describe('idle clock', () => {
    const tick = (clock, now, ws, held = false) => nextViewClock(clock, {now, sig: viewSignature(ws, area), held});
    const ws0 = {scrollX: 0, scrollY: 0, scale: 0.675};

    test('no rescroll under an active pointer, however long, and not at once after it is let go', () => {
        let c = tick({sig: '', movedAt: 0}, 0, ws0);
        for (let t = 1000; t <= 20000; t += 1000) c = tick(c, t, ws0, true);
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(false);
        c = tick(c, 20500, ws0, false);
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(false);
        c = tick(c, 20000 + VIEW_IDLE_MS, ws0, false);
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(true);
    });

    test('a zoom waits for idle: not at once, only after VIEW_IDLE_MS', () => {
        let c = tick({sig: '', movedAt: 0}, 0, ws0);
        c = tick(c, 10000, ws0);
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(true);
        c = tick(c, 10100, {...ws0, scale: 0.8});
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(false);
        c = tick(c, 10100 + VIEW_IDLE_MS, {...ws0, scale: 0.8});
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(true);
    });

    test('no loop after centerOn: our own scroll restarts the clock even when the view cannot show the target', () => {
        let c = tick({sig: '', movedAt: 0}, 0, ws0);
        c = tick(c, 5000, ws0);
        expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(true);
        c = {...c, movedAt: 5000}; // guide.js centerOn
        for (let t = 5100; t < 5000 + VIEW_IDLE_MS; t += 100) {
            c = tick(c, t, ws0);
            expect(mayRescroll({unseen: true, dragging: false, idleMs: c.idleMs})).toBe(false);
        }
    });
});

describe('pointer-hold', () => {
    afterEach(clearPointers);
    test('a press on the workspace holds until its up or cancel; two fingers hold until both are up', () => {
        expect(trackPointer('pointerdown', 1, true)).toBe(true);
        expect(trackPointer('pointerdown', 2, true)).toBe(true);
        expect(pointerHeld()).toBe(true);
        trackPointer('pointerup', 1, false);
        expect(pointerHeld()).toBe(true);
        trackPointer('pointercancel', 2, false);
        expect(pointerHeld()).toBe(false);
    });
    test('a press outside the workspace holds nothing', () => {
        expect(trackPointer('pointerdown', 3, false)).toBe(false);
        expect(pointerHeld()).toBe(false);
    });
});

describe('keepScriptsVisible (workspace read)', () => {
    let rect;
    let observers;
    const block = (id, x, y, w = 80) => ({
        id, width: w, getSvgRoot: () => ({getBoundingClientRect: () => rect(id)}),
        getRelativeToSurfaceXY: () => ({x, y})
    });
    let ws;
    beforeEach(() => {
        jest.useFakeTimers();
        observers = [];
        global.requestAnimationFrame = cb => setTimeout(cb, 16);
        global.cancelAnimationFrame = id => clearTimeout(id);
        global.ResizeObserver = class {
            constructor (cb) { this.cb = cb; this.live = true; observers.push(this); }
            observe () {}
            disconnect () { this.live = false; }
        };
        rect = () => box(5000, 5000);
        ws = {
            RTL: false, isDragging: () => false, getParentSvg: () => ({}), centerOnBlock: jest.fn(),
            getTopBlocks: () => [block('late', 300, 400), block('first', 900, 10)]
        };
        targets.workspace.mockReturnValue(ws);
        targets.codeArea.mockReturnValue(area);
    });
    afterEach(() => {
        cancelKeepVisible();
        clearPointers();
        jest.useRealTimers();
        delete global.ResizeObserver;
    });

    test('none seen: the view goes to the first script, after the next frame, never a block moved', () => {
        keepScriptsVisible();
        expect(ws.centerOnBlock).not.toHaveBeenCalled();
        jest.advanceTimersByTime(20);
        expect(ws.centerOnBlock).toHaveBeenCalledTimes(1);
        expect(ws.centerOnBlock).toHaveBeenCalledWith('first');
    });

    test('right-to-left: the first script is the right-most (xy.x - width)', () => {
        ws.RTL = true;
        ws.getTopBlocks = () => [block('a', 500, 10, 100), block('b', 450, 10, 10)];
        keepScriptsVisible();
        jest.advanceTimersByTime(20);
        expect(ws.centerOnBlock).toHaveBeenCalledWith('b'); // x = 400 and 440
    });

    test('a block in view: nothing moves', () => {
        rect = () => box(200, 100);
        keepScriptsVisible();
        jest.advanceTimersByTime(1000);
        expect(ws.centerOnBlock).not.toHaveBeenCalled();
    });

    test('the area is not there yet: re-checked when it is sized (observer), then shown', () => {
        targets.codeArea.mockReturnValue(null);
        keepScriptsVisible();
        jest.advanceTimersByTime(500);
        expect(ws.centerOnBlock).not.toHaveBeenCalled();
        targets.codeArea.mockReturnValue(area);
        observers[0].cb();
        expect(ws.centerOnBlock).toHaveBeenCalledWith('first');
        expect(observers[0].live).toBe(false); // judged: no more watching
    });

    test('a finger on the workspace: not now, shown when it is lifted', () => {
        trackPointer('pointerdown', 1, true);
        keepScriptsVisible();
        jest.advanceTimersByTime(500);
        expect(ws.centerOnBlock).not.toHaveBeenCalled();
        trackPointer('pointerup', 1, false);
        observers[0].cb();
        expect(ws.centerOnBlock).toHaveBeenCalledTimes(1);
    });

    test('cancelled on a sprite switch (a second restore) and on unmount: the old check never runs', () => {
        keepScriptsVisible();
        const first = observers[0];
        keepScriptsVisible();
        expect(first.live).toBe(false);
        cancelKeepVisible();
        jest.advanceTimersByTime(5000);
        expect(ws.centerOnBlock).not.toHaveBeenCalled();
    });
});
