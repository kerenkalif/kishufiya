// A located marking (platform K24: the bubble beside a palette block, a `locate` message) says EVERY missing reason (and the way
// when only the way is on screen).
//   npx jest test/unit/kishufiya-guide/located-reasons
import {guideOf, looked, newContract} from '../../../src/components/kishufiya-guide/session.js';

const state = () => ({...newContract(), session: 1, locates: [{request: 5, session: 1, key: 'k', target: {}, highlight: false, draw: null, told: '', found: false, since: null}]});
const REASONS = ['covered', 'hidden', 'stage-hidden', 'pane-hidden', 'typing', 'library', 'not-in-library', 'scrolling-box',
    'category', 'sprite', 'ui', 'no-anchor', 'no-connection', 'no-field', 'no-target', 'not-in-code', 'workspace', 'offscreen', 'no-game', 'unsupported'];

describe('locate: a located marking keeps every missing reason (K24)', () => {
    test('locate: a located marking keeps every missing reason (K24)', () => {
        for (const reason of REASONS) {
            // `after` 0: the wait before a reason is said is not what is checked here
            const step = looked(state(), 5, {missing: reason}, 100, 0);
            expect(step.say).toHaveLength(1);
            expect(step.say[0]).toMatchObject({type: 'located', found: false, reason});
        }
    });
    test('a located look says the way, with no reason of its own: the way is the fact (I-AT)', () => {
        const way = {kind: 'category', name: 'looks'};
        const step = looked(state(), 5, {way, via: 'category'}, 0, 500);
        expect(step.say).toHaveLength(1);
        expect(step.say[0]).toMatchObject({type: 'located', found: true, way});
        expect(step.say[0].reason).toBeUndefined();
        expect(step.say[0].reason).not.toBe('on-the-way');
    });
    test('on the way, what is said (found true) is what is kept', () => {
        const step = looked(state(), 5, {way: {kind: 'category', name: 'looks'}, via: 'category'}, 0, 500);
        expect(step.say[0].found).toBe(true);
        expect(step.state.locates[0].found).toBe(true);
    });
});

// The guide path (the 'guide' message as the editor keeps it, session.js guideOf): `draw` is the only order, no flag of the message
describe('guide: quiet on a message is ignored', () => {
    const none = {style: 'none', colour: null, arrow: false};
    const draw = {at: none, way: none};
    const target = {block: 'b'};
    test('a guide keeps no quiet, whatever the message says: what is drawn is its draw', () => {
        for (const quiet of [true, false, undefined]) {
            const guide = guideOf({type: 'guide', id: 1, target, draw, quiet}, null);
            expect('quiet' in guide).toBe(false);
            expect(guide.draw).toEqual(draw);
        }
    });
});
