// The `running` fact of guide-at and located (platform decision 0227): a stage sprite while the game runs; the ring holds its rest look.
//   npx jest test/unit/kishufiya-guide/running-fact
import {runningTold, ringFoundOf} from '../../../src/components/kishufiya-guide/running-fact.js';
import {looked, newContract} from '../../../src/components/kishufiya-guide/session.js';

const state = () => ({...newContract(), session: 1, locates: [{request: 5, session: 1, key: 'k', target: {}, highlight: false, draw: null, told: '', found: false, since: null}]});
const stage = {left: 10, top: 20, width: 480, height: 360};
const rect = {left: 1, top: 2, width: 3, height: 4};

describe('running fact (decision 0227)', () => {
    test('the game runs: said for any target, never at rest', () => {
        expect(runningTold(true)).toBe(true);
        expect(runningTold(false)).toBe(false);
        expect(runningTold(undefined)).toBe(false);
    });
    test('a located answer says running whenever the look says it: with a stage box or not, found or not', () => {
        expect(looked(state(), 5, {rect, via: 'stage-sprite', stage, running: true}, 0, 0).say[0].running).toBe(true);
        expect('running' in looked(state(), 5, {rect, via: 'stage-sprite', stage}, 0, 0).say[0]).toBe(false);
        expect(looked(state(), 5, {rect, via: 'ui', running: true}, 0, 0).say[0].running).toBe(true);
        expect(looked(state(), 5, {missing: 'no-game', running: true}, 0, 0).say[0].running).toBe(true);
    });
    test('the ring holds the rest look of the same guide while the game runs, and follows at rest', () => {
        const rest = {id: 'g', found: {rect: 'rest'}};
        const now = {rect: 'fallen'};
        expect(ringFoundOf(rest, 'g', now, true)).toBe(rest.found);
        expect(ringFoundOf(rest, 'g', now, false)).toBe(now);
        expect(ringFoundOf(rest, 'other', now, true)).toBe(now);
        expect(ringFoundOf(null, 'g', now, true)).toBe(now);
    });
});
