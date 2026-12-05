// The open tab, told (platform I-TAB, SPEC-editor-base 3.2.1): `{type: 'tab', open: 'code' | 'costumes' | 'sounds'}` on load and on
// every change of the open tab; sent from the tab switch (the tab list's selected tab), never from a pointer event. Pure: tab-fact.js.
//   npx jest test/unit/kishufiya-guide/tab-fact
import {readFileSync} from 'fs';
import {join} from 'path';
import {CAPS} from '../../../src/components/kishufiya-guide/session.js';
import {openTabOf, tabToTell} from '../../../src/components/kishufiya-guide/tab-fact.js';

const classes = selected => [0, 1, 2].map(i => (i === selected ? 'gui_tab_x react-tabs__tab is-selected' : 'gui_tab_x'));

describe('tab: the open tab is told on load and on change', () => {
    test('tab: the open tab is told on load and on change', () => {
        let last = null;
        const told = [];
        for (const open of [0, 0, 1, 1, 2, 0]) {
            const step = tabToTell(last, openTabOf(classes(open)));
            last = step.last;
            if (step.message) told.push(step.message);
        }
        expect(told).toEqual([
            {type: 'tab', open: 'code'},
            {type: 'tab', open: 'costumes'},
            {type: 'tab', open: 'sounds'},
            {type: 'tab', open: 'code'}
        ]);
    });
    test('no tab list yet (the page is loading): nothing told, and the first look after it is the load', () => {
        expect(openTabOf([])).toBeNull();
        expect(tabToTell(null, null)).toEqual({last: null, message: null});
        expect(tabToTell(null, 'code').message).toEqual({type: 'tab', open: 'code'});
    });
    test('a tab list with none selected says nothing (a switch in the middle)', () => {
        expect(openTabOf(['a', 'b', 'c'])).toBeNull();
    });
    test('every message is one the platform accepts (the cases of kind tab)', () => {
        const file = JSON.parse(readFileSync(join(__dirname, 'draw-contract.cases.json'), 'utf8'));
        const accepted = file.cases.filter(one => one.kind === 'tab' && one.expect).map(one => one.message);
        const told = [0, 1, 2].map(i => tabToTell(null, openTabOf(classes(i))).message);
        expect(told).toEqual(accepted);
        for (const one of file.cases.filter(c => c.kind === 'tab' && !c.expect)) expect(told).not.toContainEqual(one.message);
    });
    test('the build says it sends tab: cap tab', () => {
        expect(CAPS).toContain('tab');
    });
});
