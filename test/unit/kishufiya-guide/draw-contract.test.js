// The draw contract (platform SPEC-editor-base 3.2.1, decision 0124), run against this editor: the editor draws what `draw` says,
// reports the `way` it found (guide-at, located) and the mark it `drawn`, and decides nothing of it. The cases are
// draw-contract.cases.json: the same file, byte for byte, in the platform, in כישופייה and in כישופונת - a behaviour is changed in the
// cases, never here.
//   npx jest test/unit/kishufiya-guide/draw-contract
//
// Every kind of the file runs: draw, locate, unsupported, drawn, and press and tab (the editor's reports of a press and of the open
// tab, built from the editor's real press-tell.js and tab-fact.js; whether a press counts is the platform's).
import {readFileSync} from 'fs';
import {join} from 'path';
import {arrowScaleOf, drawnOf, drawPlan, growScale, locateMarkFor, louderOn, markFor, NO_MARK} from '../../../src/components/kishufiya-guide/draw-mark.js';
import {CAPS, heard, looked, newContract} from '../../../src/components/kishufiya-guide/session.js';
import {resolve} from '../../../src/components/kishufiya-guide/targets.js';
import {pressTold} from '../../../src/components/kishufiya-guide/press-tell.js';
import {openTabOf, TABS, tabToTell} from '../../../src/components/kishufiya-guide/tab-fact.js';

const contract = JSON.parse(readFileSync(join(__dirname, 'draw-contract.cases.json'), 'utf8'));
const RUN_KINDS = ['draw', 'locate', 'unsupported', 'drawn', 'press', 'tab', 'curve', 'louder'];
const of = kind => contract.cases.filter(one => one.kind === kind);

// The cases of kind `draw` name the marking, not the message the editor hears: the message is `draw`, which the platform's drawOrder
// makes of the marking. What the editor is given is read from the cases themselves - `at` is what the case says of the target in
// sight, `way` what it says of any way to it (the same for every kind of way, checked below) - so the editor's part is run alone.
const keyOf = one => JSON.stringify([one.marking, one.target, one.options]);
const drawOfGroup = key => {
    const group = of('draw').filter(one => keyOf(one) === key);
    const inSight = group.find(one => one.way === null);
    const onTheWay = group.find(one => one.way !== null);
    // a target that is never on a way (a script of the code) has no case of a way: its `way` is never drawn
    return {at: inSight.expect, way: onTheWay ? onTheWay.expect : NO_MARK};
};

// A palette block of a closed category, as the editor sees it: the toolbox has another category open, and the block is not in view
const closedCategory = () => {
    const rect = (top, bottom) => ({left: 0, right: 200, top, bottom, width: 200, height: bottom - top});
    const area = rect(100, 700);
    const block = {
        type: 'looks_show',
        getSvgRoot: () => ({getBoundingClientRect: () => rect(720, 760)}),
        nextConnection: null,
        previousConnection: {}
    };
    const flyout = {
        scrollTarget: null,
        svgGroup_: {getBoundingClientRect: () => area},
        getWorkspace: () => ({
            getTopBlocks: () => [block],
            getMetrics: () => ({contentHeight: 3000, viewHeight: 600}),
            scrollY: -500,
            scale: 0.5
        })
    };
    const ws = {
        getFlyout: () => flyout,
        getToolbox: () => ({getSelectedItem: () => ({id_: 'motion'})}),
        getParentSvg: () => ({getBoundingClientRect: () => area})
    };
    global.window = {ScratchBlocks: {getMainWorkspace: () => ws}, innerHeight: 900};
    global.document = {querySelector: () => ({getBoundingClientRect: () => rect(0, 50)}), activeElement: null};
};

describe('draw-contract (kishufiya)', () => {
    test('a soft mark whose block is in a closed category rings the category in the colour of draw.way', () => {
        closedCategory();
        const found = resolve({block: 'looks_show', in: 'palette'}, null);
        expect(found).toMatchObject({via: 'category', category: 'looks'});
        expect(found.way).toEqual({kind: 'category', name: 'looks'});
        const draw = drawOfGroup(keyOf({marking: 'highlight', target: 'block', options: {bare: false, script: false}}));
        expect(draw.at.style).toBe('soft');
        const mark = markFor(draw, found.way);
        expect(mark).toEqual(draw.way);
        expect(mark).toMatchObject({style: 'ring', colour: '#e53935'});
    });

    test('this build says the cap draw', () => {
        expect(CAPS).toContain('draw');
        expect(heard(newContract(), {type: 'engine-hello'}).say[0].caps).toContain('draw');
    });

    test('every kind of the cases file is run here', () => {
        const kinds = [...new Set(contract.cases.map(one => one.kind))].sort();
        expect(kinds).toEqual([...RUN_KINDS].sort());
        expect(Object.keys(contract.kinds).sort()).toEqual(kinds);
    });

    test('the way mark does not depend on the kind of way: the editor chooses between at and way, nothing more', () => {
        for (const key of new Set(of('draw').map(keyOf))) {
            const ways = of('draw').filter(one => keyOf(one) === key && one.way !== null).map(one => JSON.stringify(one.expect));
            expect([key, Math.min(new Set(ways).size, 1)]).toEqual([key, ways.length ? 1 : 0]);
            expect([key, new Set(ways).size <= 1]).toEqual([key, true]);
        }
    });

    describe('draw: the mark drawn is draw.at in sight and draw.way on the way', () => {
        for (const one of of('draw')) {
            test(one.name + ` [${one.marking}, ${one.target}, ${JSON.stringify(one.options)}]`, () => {
                const draw = drawOfGroup(keyOf(one));
                expect(markFor(draw, one.way)).toEqual(one.expect);
            });
        }
    });

    // The arrow and the louder ring are drawn as `draw` says: the numbers are the mark's (grow, louderAfterMs), the editor keeps none.
    // The numbers are changed here on purpose, so a number of the editor's own cannot pass for the platform's.
    describe('the arrow and the louder ring come from draw', () => {
        const ringAt = () => of('draw').find(one => one.way === null && one.expect.style === 'ring' && one.expect.arrow).expect;
        const plain = () => of('draw').find(one => one.way === null && one.expect.style === 'none').expect;

        test('draw-contract (kishufiya): a press ring at the target draws the arrow and grows it as draw says', () => {
            const mark = ringAt();
            expect(mark.arrow).toBe(true);
            expect(mark.grow).toEqual(expect.objectContaining({afterMs: expect.any(Number), overMs: expect.any(Number), scale: expect.any(Number)}));
            const {afterMs, overMs, scale} = mark.grow;
            expect(arrowScaleOf(mark, 0)).toBe(1);
            expect(arrowScaleOf(mark, afterMs)).toBe(1);
            expect(arrowScaleOf(mark, afterMs + (overMs / 2))).toBeCloseTo(1 + ((scale - 1) / 2), 10);
            expect(arrowScaleOf(mark, afterMs + overMs)).toBeCloseTo(scale, 10);
            expect(arrowScaleOf(mark, afterMs + overMs + 99999)).toBeCloseTo(scale, 10);
            // other numbers in draw: the arrow follows them, not a number of the editor's
            const other = {...mark, grow: {afterMs: 1234, overMs: 500, scale: 3}};
            expect(arrowScaleOf(other, 1234)).toBe(1);
            expect(arrowScaleOf(other, 1484)).toBeCloseTo(2, 10);
            expect(arrowScaleOf(other, 5000)).toBeCloseTo(3, 10);
            // no arrow, or no growth in draw: the arrow keeps its size
            expect(arrowScaleOf({...mark, grow: null}, 99999)).toBe(1);
            expect(arrowScaleOf(plain(), 99999)).toBe(1);
            // an arrow on the way (draw.way) is read the same way
            const way = of('draw').find(one => one.way !== null && one.expect.arrow);
            if (way) expect(markFor({at: mark, way: way.expect}, way.way).arrow).toBe(true);
        });

        test("draw-contract (kishufiya): the ring grows louder after draw's louderAfterMs, never by its own number", () => {
            const mark = ringAt();
            expect(typeof mark.louderAfterMs).toBe('number');
            expect(louderOn(mark, mark.louderAfterMs - 1)).toBe(false);
            expect(louderOn(mark, mark.louderAfterMs)).toBe(true);
            // held (a card, a question): the page sends no louderAfterMs, so there is nothing to hold here
            // other numbers in draw: the ring follows them
            expect(louderOn({...mark, louderAfterMs: 777}, 776)).toBe(false);
            expect(louderOn({...mark, louderAfterMs: 777}, 777)).toBe(true);
            expect(louderOn({...mark, louderAfterMs: 90000}, 5000)).toBe(false);
            // draw says none: never louder
            expect(louderOn({...mark, louderAfterMs: null}, 99999)).toBe(false);
            expect(louderOn(plain(), 99999)).toBe(false);
            // a ring without an arrow (a whole script) is louder too, when draw says so
            const noArrow = of('draw').find(one => one.expect.style === 'ring' && !one.expect.arrow && one.expect.louderAfterMs !== null);
            if (noArrow) expect(louderOn(noArrow.expect, noArrow.expect.louderAfterMs)).toBe(true);
        });
    });

    // THE ONE CURVE (platform decision 0124): the arrow's growth and the louder threshold are the cases', the same ones the platform and the other editor pass.
    describe('draw-contract (kishufiya): the curve cases', () => {
        test('every curve case: the arrow scale', () => {
            expect(of('curve').length).toBeGreaterThanOrEqual(10);
            for (const one of of('curve')) {
                expect([one.name, growScale(one.grow, one.elapsedMs)]).toEqual([one.name, one.expect]);
                expect([one.name, arrowScaleOf({arrow: true, grow: one.grow}, one.elapsedMs)]).toEqual([one.name, one.expect]);
            }
        });

        test('every louder case: the ring is louder from louderAfterMs on', () => {
            expect(of('louder').length).toBeGreaterThanOrEqual(3);
            for (const one of of('louder')) {
                expect([one.name, louderOn({louderAfterMs: one.louderAfterMs}, one.elapsedMs)]).toEqual([one.name, one.expect]);
            }
        });
    });

    describe('locate: a located ask draws the place alone', () => {
        for (const one of of('locate')) {
            test(one.name, () => {
                expect(locateMarkFor(one.expect, null)).toEqual(one.expect.at);
                for (const way of [{kind: 'category', name: 'looks'}, {kind: 'sprite', name: 'Cat'}, {kind: 'tab', name: 'code'}, {kind: 'search', name: 'library'}]) {
                    expect(locateMarkFor(one.expect, way)).toEqual(one.expect.way);
                    expect(locateMarkFor(one.expect, way)).toEqual(NO_MARK);
                }
            });
        }
    });

    describe('unsupported: an unknown style draws nothing and says guide-missing unsupported', () => {
        for (const one of of('unsupported')) {
            test(one.name, () => {
                expect(drawPlan(one.draw, null)).toMatchObject(one.expect);
                expect(drawPlan(one.draw, {kind: 'category', name: 'looks'})).toMatchObject(one.expect);
            });
        }
        test('a draw that is sent whole is drawn', () => {
            const draw = {at: {style: 'ring', colour: '#e53935', arrow: true, grow: null, louderAfterMs: null}, way: {style: 'ring', colour: '#e53935', arrow: false, grow: null, louderAfterMs: null}};
            expect(drawPlan(draw, null)).toMatchObject({draws: true, mark: draw.at});
            expect(drawPlan(undefined, null)).toMatchObject({draws: false, answer: 'guide-missing', reason: 'unsupported'});
        });
    });

    describe('drawn: guide-at says the mark actually drawn', () => {
        for (const one of of('drawn')) {
            test(one.name, () => {
                expect(drawnOf(one.draw, one.way)).toEqual(one.expect);
            });
        }
    });

    // A row of kind press names what is on show and the press event; the editor tells EVERY press on the named target, with `way`, and
    // never decides whether it counts (the platform's `clickCounts`). The helper only turns the row into what the editor is given.
    describe('press: the editor tells every press on the target, with the way, whatever is drawn', () => {
        const rect = {left: 100, right: 200, top: 100, bottom: 160};
        for (const one of of('press')) {
            test(one.name, () => {
                const told = pressTold({
                    named: {rect, via: 'ui', way: one.event.way},
                    guide: {id: one.event.id, ask: null, locate: false, draw: null},
                    point: {clientX: 150, clientY: 130}
                });
                expect(told).toEqual({type: 'guide-clicked', id: one.event.id, via: 'ui', way: one.event.way});
            });
        }
    });

    // A row of kind tab: the editor says the message of the open tab it reads from the tab list (tab-fact.js). An accepted message is
    // one it says; a refused one is a message no tab list of the editor can make.
    describe('tab: the editor says the open tab as the platform accepts it', () => {
        const made = TABS.map((_, open) => tabToTell(null, openTabOf([0, 1, 2].map(i => (i === open ? 'is-selected' : 'x')))).message);
        for (const one of of('tab')) {
            test(one.name, () => {
                expect(made.some(message => JSON.stringify(message) === JSON.stringify(one.message))).toBe(one.expect);
            });
        }
    });

    describe('way: resolve says it where it is known (guide-at way, I-AT)', () => {
        test('a block of a closed category: the way is the category, and none once the target itself is in view', () => {
            closedCategory();
            expect(resolve({block: 'looks_show', in: 'palette'}, null).way).toEqual({kind: 'category', name: 'looks'});
            const found = resolve({category: 'looks'}, null);
            expect(found.way).toBeUndefined();
        });
        test('a missing target says no way', () => {
            expect(resolve(null, null)).toEqual({missing: 'no-target'});
        });
        test('a located look on the way carries the way, and one in sight carries none', () => {
            const state = {...newContract(), session: 1, locates: [{request: 5, session: 1, key: 'k', target: {}, highlight: true, told: '', found: false, since: null}]};
            const way = {kind: 'category', name: 'looks'};
            const onWay = looked(state, 5, {via: 'category', way}, 0, 500);
            expect(onWay.say[0]).toMatchObject({found: true, way});
            expect(onWay.say[0].reason).toBeUndefined();
            const inSight = looked(state, 5, {rect: {left: 0, top: 0, width: 1, height: 1}, via: 'block'}, 0, 500);
            expect(inSight.say[0].way).toBeUndefined();
        });
    });
});
