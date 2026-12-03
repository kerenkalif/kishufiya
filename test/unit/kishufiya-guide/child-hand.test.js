// The child's hand on a sprite, the paint editor or the recorder is busy, and every on has its off (same rule as scratchjr-web).
import {trackHand, handHeld, clearHand} from '../../../src/components/kishufiya-guide/child-hand.js';
import {isBusy, busyTracker} from '../../../src/components/kishufiya-guide/rects.js';

describe('child hand', () => {
    beforeEach(() => clearHand());
    test('a press on a surface holds until its lift or cancel; a press elsewhere holds nothing', () => {
        expect(trackHand('pointerdown', 1, false)).toBe(false);
        expect(handHeld()).toBe(false);
        expect(trackHand('pointerdown', 1, true)).toBe(true);
        expect(handHeld()).toBe(true);
        expect(trackHand('pointerup', 1, false)).toBe(true);
        expect(handHeld()).toBe(false);
        trackHand('pointerdown', 2, true);
        trackHand('pointercancel', 2, false);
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
