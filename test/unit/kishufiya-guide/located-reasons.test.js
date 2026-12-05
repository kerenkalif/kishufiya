// A located marking (platform K24: the bubble beside a palette block, a `locate` message) and a quiet guide (levels 2-3, a `guide`
// message) both draw nothing - `draw` all none - and are told apart by the MESSAGE, never by `draw`: a locate says EVERY missing
// reason (and the way when only the way is on screen), a quiet guide only the ones of QUIET_REPORTS.
//   npx jest test/unit/kishufiya-guide/located-reasons
import {quietReports, reportsMissing} from '../../../src/components/kishufiya-guide/detect.js';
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
    test('a quiet guide tells only the reasons of QUIET_REPORTS: the other half of the difference', () => {
        const told = REASONS.filter(reason => quietReports(reason));
        expect(told.sort()).toEqual(['covered', 'hidden', 'library', 'not-in-library', 'pane-hidden', 'stage-hidden', 'typing']);
        expect(REASONS.length).toBeGreaterThan(told.length);
    });
});

// The guide path (the 'guide' message as the editor keeps it, session.js guideOf; detect.js reportsMissing): quiet is the MESSAGE's flag
describe('the guide message: quiet is the flag, never `draw` (K24)', () => {
    const none = {style: 'none', colour: null, arrow: false};
    const draw = {at: none, way: none};
    const target = {block: 'b'};
    test('a located marking with no highlight still scrolls and reports every missing reason (K24)', () => {
        const guide = guideOf({type: 'guide', id: 1, target, draw, locate: true, highlight: false}, null);
        expect(guide.quiet).toBe(false);
        for (const reason of REASONS) expect(reportsMissing(guide, reason)).toBe(true);
    });
    test('a quiet message reports only the reasons of QUIET_REPORTS, whatever its draw', () => {
        const guide = guideOf({type: 'guide', id: 1, target, draw, quiet: true}, null);
        expect(guide.quiet).toBe(true);
        expect(REASONS.filter(reason => reportsMissing(guide, reason)).sort()).toEqual(REASONS.filter(reason => quietReports(reason)).sort());
        const ring = {style: 'ring', colour: '#ff0000', arrow: true};
        expect(guideOf({type: 'guide', id: 1, target, draw: {at: ring, way: ring}, quiet: true}, null).quiet).toBe(true);
    });
});
