// A located marking (platform K24: the bubble beside a palette block, a `locate` message) and a quiet guide (levels 2-3, a `guide`
// message) both draw nothing - `draw` all none - and are told apart by the MESSAGE, never by `draw`: a locate says EVERY missing
// reason (and the way when only the way is on screen), a quiet guide only the ones of QUIET_REPORTS.
//   npx jest test/unit/kishufiya-guide/located-reasons
import {quietReports} from '../../../src/components/kishufiya-guide/detect.js';
import {looked, newContract} from '../../../src/components/kishufiya-guide/session.js';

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
        expect(step.say[0]).toMatchObject({type: 'located', found: false, way});
        expect(step.say[0].reason).toBeUndefined();
        expect(step.say[0].reason).not.toBe('on-the-way');
    });
    test('a quiet guide tells only the reasons of QUIET_REPORTS: the other half of the difference', () => {
        const told = REASONS.filter(reason => quietReports(reason));
        expect(told.sort()).toEqual(['covered', 'hidden', 'library', 'not-in-library', 'pane-hidden', 'stage-hidden', 'typing']);
        expect(REASONS.length).toBeGreaterThan(told.length);
    });
});
