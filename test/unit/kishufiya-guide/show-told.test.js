// The ring obeys the base: 'guide-show' (platform scroll-target.ts / guide-at-answer.ts) is the one rule of "seen"; the editor measures none.
//   npx jest test/unit/kishufiya-guide/show-told
import {toldOf, drawnBy, locateDrawnBy} from '../../../src/components/kishufiya-guide/show-told.js';

const LIST = {id: 'palette', top: 100, bottom: 700, scrollTop: 0, maxScrollTop: 500};

describe('no ring before the base says the target is shown', () => {
    test('a target in a scrolling box: nothing until show:true for that box', () => {
        expect(drawnBy(null, LIST)).toBe(false);
        expect(drawnBy(toldOf({container: 'palette', show: false}), LIST)).toBe(false);
        expect(drawnBy(toldOf({container: 'library', show: true}), LIST)).toBe(false); // another box's answer
        expect(drawnBy(toldOf({container: 'palette', show: true}), LIST)).toBe(true);
    });
    test('a target in no box: drawn, unless the base said show:false with no container', () => {
        expect(drawnBy(null, null)).toBe(true);
        expect(drawnBy(toldOf({show: false}), null)).toBe(false);
        expect(drawnBy(toldOf({container: null, show: false}), undefined)).toBe(false);
        expect(drawnBy(toldOf({show: true}), null)).toBe(true);
    });
    test('a no-container answer does not open a box, a box answer does not close a free target', () => {
        expect(drawnBy(toldOf({show: true}), LIST)).toBe(false);
        expect(drawnBy(toldOf({container: 'palette', show: false}), null)).toBe(true);
    });
    test('only show:true counts as shown', () => {
        expect(toldOf({container: 'palette', show: 'yes'}).show).toBe(false);
        expect(toldOf({container: 'palette'}).show).toBe(false);
    });
});

describe('a place asked for (locate): its soft mark obeys the same guide-show', () => {
    test('drawn unless the base said show:false for it', () => {
        expect(locateDrawnBy(undefined)).toBe(true); // eslint-disable-line no-undefined
        expect(locateDrawnBy(toldOf({container: null, show: true}))).toBe(true);
        expect(locateDrawnBy(toldOf({container: 'library', show: true}))).toBe(true);
        expect(locateDrawnBy(toldOf({container: 'library', show: false}))).toBe(false);
        expect(locateDrawnBy(toldOf({show: false}))).toBe(false);
    });
});
