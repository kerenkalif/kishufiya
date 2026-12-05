// What the editor tells of a press on the target (guide-clicked, platform I-PRESS, SPEC-editor-base 3.2.1): EVERY press on the
// element the page named - drawn or not, on the target or on the way - with `way: boolean`. Whether it counts is the platform's
// (`clickCounts`), never decided here. Pure: press-tell.js.
//   npx jest test/unit/kishufiya-guide/press-tell
import {readFileSync} from 'fs';
import {join} from 'path';
import {pressTold} from '../../../src/components/kishufiya-guide/press-tell.js';

const rect = {left: 100, right: 200, top: 100, bottom: 160};
const guide = {id: 7, ask: null, locate: false, draw: null};
const at = (x, y) => ({clientX: x, clientY: y});

describe('guide-clicked: every press on the target is told, the editor decides nothing', () => {
    test('guide-clicked: a press on the way is told with way true', () => {
        const named = {rect, via: 'category', input: false, way: true};
        expect(pressTold({named, guide, point: at(150, 130)})).toEqual({type: 'guide-clicked', id: 7, via: 'category', way: true});
    });
    test('guide-clicked: a press on the target with no mark drawn is told', () => {
        // a guide whose `draw` is all none (a quiet guide, a window's own words): the press is still told, with way false
        const quiet = {...guide, draw: {at: {style: 'none', colour: null, arrow: false}, way: {style: 'none', colour: null, arrow: false}}};
        const named = {rect, via: 'ui', input: false, way: false};
        expect(pressTold({named, guide: quiet, point: at(150, 130)})).toEqual({type: 'guide-clicked', id: 7, via: 'ui', way: false});
    });
    test('a press on a target the page marked as a soft mark, or located, is told too', () => {
        const named = {rect, via: 'sprite', input: false, way: false};
        expect(pressTold({named, guide: {...guide, locate: true}, point: at(150, 130)})).toMatchObject({way: false, via: 'sprite'});
    });
    test('every kind of place counts as a target: a block, a field, a stage point', () => {
        for (const via of ['block', 'field', 'stage-point', 'category', 'sprite', 'ui', 'library', 'search', 'script']) {
            expect(pressTold({named: {rect, via, input: false, way: false}, guide, point: at(110, 110)})).toMatchObject({via, way: false});
        }
    });
    test('a press on the named target is told whatever the editor shows of it: a box to type in, a target in a scrolling box', () => {
        // no rule of the editor's own (I-PRESS): the platform's clickCounts decides; the message is the one a drag's first pointerdown sends
        expect(pressTold({named: {rect, via: 'field', input: true, way: false}, guide, point: at(150, 130)})).toEqual({type: 'guide-clicked', id: 7, via: 'field', way: false});
        expect(pressTold({named: {rect, via: 'library', way: false}, guide, point: at(150, 130)})).toMatchObject({via: 'library', way: false});
    });
    test('a press outside the target (4px of slack) is not told', () => {
        const named = {rect, via: 'ui', input: false, way: false};
        expect(pressTold({named, guide, point: at(96, 130)})).not.toBeNull();
        expect(pressTold({named, guide, point: at(95, 130)})).toBeNull();
        expect(pressTold({named, guide, point: at(150, 165)})).toBeNull();
    });
    test('no place named, or no guide: nothing told', () => {
        expect(pressTold({named: null, guide, point: at(150, 130)})).toBeNull();
        expect(pressTold({named: {rect, via: 'ui', input: false, way: false}, guide: null, point: at(150, 130)})).toBeNull();
    });
    test('the editor holds no rule on which mark counts: the cases of kind press are the platform\'s, and this build never reads them', () => {
        const file = JSON.parse(readFileSync(join(__dirname, 'draw-contract.cases.json'), 'utf8'));
        expect(file.cases.filter(one => one.kind === 'press').length).toBeGreaterThan(0);
        const source = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/press-tell.js'), 'utf8');
        expect(source).not.toMatch(/style|colour|marking/);
    });
});
