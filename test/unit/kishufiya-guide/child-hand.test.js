// The child's hand: a drag of a sprite or tile, a press in the paint editor or the recorder is busy, a tap is not; every on has its off (same rule as scratchjr-web).
import {trackHand, handHeld, clearHand, DRAG_THRESHOLD_PX} from '../../../src/components/kishufiya-guide/child-hand.js';
import {isBusy, busyTracker} from '../../../src/components/kishufiya-guide/rects.js';

describe('child hand', () => {
    beforeEach(() => clearHand());
    test('a tap on a sprite is not busy, a drag is; its lift or cancel ends it', () => {
        expect(trackHand('pointerdown', 1, false, 0, 0)).toBe(false);
        expect(trackHand('pointermove', 1, false, 50, 50)).toBe(false); // a press elsewhere holds nothing
        expect(handHeld()).toBe(false);
        trackHand('pointerdown', 2, 'drag', 10, 10);
        expect(handHeld()).toBe(false);
        trackHand('pointermove', 2, false, 12, 11); // a slide inside the threshold is still a tap
        expect(handHeld()).toBe(false);
        trackHand('pointerup', 2, false, 12, 11);
        expect(handHeld()).toBe(false);
        trackHand('pointerdown', 3, 'drag', 10, 10);
        expect(trackHand('pointermove', 3, false, 10 + DRAG_THRESHOLD_PX, 10)).toBe(true);
        expect(handHeld()).toBe(true);
        expect(trackHand('pointerup', 3, false, 0, 0)).toBe(true);
        expect(handHeld()).toBe(false);
        trackHand('pointerdown', 4, 'drag', 0, 0);
        trackHand('pointermove', 4, false, 100, 0);
        trackHand('pointercancel', 4, false, 0, 0);
        expect(handHeld()).toBe(false);
    });
    test('a press in the paint editor or the recorder is busy at once, until its lift', () => {
        expect(trackHand('pointerdown', 5, 'window', 0, 0)).toBe(true);
        expect(handHeld()).toBe(true);
        trackHand('pointerup', 5, false, 0, 0);
        expect(handHeld()).toBe(false);
    });
    test('a drag is busy, its lift ends busy, and a stop mid-drag sends the off', () => {
        expect(isBusy({dragging: true})).toBe(true);
        const t = busyTracker();
        expect(t.look({dragging: true})).toEqual({type: 'guide-busy', on: true});
        expect(t.look({dragging: false})).toEqual({type: 'guide-busy', on: false});
        t.look({dragging: true});
        expect(t.stop()).toEqual({type: 'guide-busy', on: false});
    });
});
