// What goes in a ringed field, drawn from the base's signs (platform decision 0055): the value to type in a tag by the field, the
// choice to pick ringed in the field's open menu. The editor decides neither: it reads `target.signs`.
//   npx jest test/unit/kishufiya-guide/value-mark
import fs from 'fs';
import path from 'path';
import {signTagOf, signShownAt, keyLabelOf, valueTagOf, tagPlace, TAG_GAP, choiceOf, choiceIndex, openMenuItems, MENU_ITEM, tileEndOf, tilePlace, paletteEndOf} from
    '../../../src/components/kishufiya-guide/value-mark.js';

const rect = (left, top, right, bottom) => ({left, top, right, bottom, width: right - left, height: bottom - top});
const view = {width: 1200, height: 800};
const size = {width: 50, height: 44};

describe('valueTagOf', () => {
    test('the value of a guide that asks to type one', () => {
        expect(valueTagOf({act: 'type', value: '10'})).toBe('10');
        expect(valueTagOf({act: 'type', value: '-240'})).toBe('-240');
        expect(valueTagOf({act: 'type', value: 'חיים'})).toBe('חיים');
    });
    test('every value sent is drawn, whatever the act: the base decides when there is one', () => {
        expect(valueTagOf({value: '7'})).toBe('7');
    });
    test('words of the child own, a choice, a key, a drag and no signs at all: no tag', () => {
        expect(valueTagOf({act: 'type'})).toBe(null);
        expect(valueTagOf({act: 'type', value: ''})).toBe(null);
        expect(valueTagOf({act: 'pick', choice: {label: 'חץ ימינה', raw: 'right arrow'}})).toBe(null);
        expect(valueTagOf({act: 'press', key: 'space'})).toBe(null);
        expect(valueTagOf({act: 'drag', ghost: true})).toBe(null);
        expect(valueTagOf(null)).toBe(null);
        expect(valueTagOf()).toBe(null);
    });
});

describe('signTagOf: one tag for a value, a key and a choice', () => {
    test('a value to type', () => {
        expect(signTagOf({act: 'type', value: '10'})).toEqual({text: '10', kind: 'value'});
    });
    test('a key to press: the base label when sent, else the key as sent', () => {
        expect(signTagOf({act: 'press', key: 'space', keyLabel: 'רווח'})).toEqual({text: 'רווח', kind: 'key'});
        expect(signTagOf({act: 'press', key: 'right arrow'})).toEqual({text: 'right arrow', kind: 'key'});
        expect(keyLabelOf({key: 'a', keyLabel: ''})).toBe('a');
        expect(keyLabelOf({key: 5})).toBe(null);
    });
    test('a choice from a menu is drawn by the menu text', () => {
        expect(signTagOf({act: 'pick', choice: {label: 'חץ ימינה', raw: 'right arrow'}})).toEqual({text: 'חץ ימינה', kind: 'pick'});
    });
    test('a value wins over a key, a key over a choice; nothing to say: no tag', () => {
        expect(signTagOf({value: '3', key: 'space'}).kind).toBe('value');
        expect(signTagOf({key: 'space', choice: {label: 'x'}}).kind).toBe('key');
        for (const none of [null, undefined, {}, {act: 'drag', ghost: true}, {act: 'press'}, {act: 'press', key: ''},
            {act: 'pick', choice: {label: ''}}, {act: 'type', key: 'space'}]) {
            expect(signTagOf(none)).toBe(null);
        }
    });
});

describe('signShownAt: which tag is drawn where', () => {
    const tag = kind => ({text: 'x', kind});
    test('a key is drawn wherever it is pressed', () => {
        expect(signShownAt(tag('key'), {via: 'stage'})).toEqual(tag('key'));
    });
    test('a choice only by its field', () => {
        expect(signShownAt(tag('pick'), {via: 'field'})).toEqual(tag('pick'));
        expect(signShownAt(tag('pick'), {via: 'block', input: true})).toBe(null);
    });
    test('a value by a field or a box, never on the way to it', () => {
        expect(signShownAt(tag('value'), {via: 'field'})).toEqual(tag('value'));
        expect(signShownAt(tag('value'), {via: 'block', input: {}})).toEqual(tag('value'));
        expect(signShownAt(tag('value'), {via: 'category'})).toBe(null);
    });
    test('no sign, no tag', () => {
        expect(signShownAt(null, {via: 'field'})).toBe(null);
    });
});

describe('tagPlace', () => {
    test('over the field, centred, never on it', () => {
        const field = rect(400, 300, 440, 330);
        const at = tagPlace(field, size, view);
        expect(at).toEqual({left: 395, top: 300 - TAG_GAP - 44, right: 445, bottom: 300 - TAG_GAP});
        expect(at.bottom).toBeLessThanOrEqual(field.top);
    });
    test('no room over it: under it', () => {
        const field = rect(400, 20, 440, 50);
        expect(tagPlace(field, size, view).top).toBe(50 + TAG_GAP);
    });
    test('a box with its own words over it: under the box, and over it only at the bottom of the window', () => {
        const box = rect(400, 300, 460, 330);
        expect(tagPlace(box, size, view, true).top).toBe(330 + TAG_GAP);
        const low = rect(400, 760, 460, 790);
        expect(tagPlace(low, size, view, true).top).toBe(760 - TAG_GAP - 44);
    });
    test('held inside the window', () => {
        expect(tagPlace(rect(0, 300, 20, 330), size, view).left).toBe(0);
        expect(tagPlace(rect(1190, 300, 1200, 330), size, view).left).toBe(1150);
        const at = tagPlace(rect(400, 5, 440, 795), size, view);
        expect(at.top).toBeGreaterThanOrEqual(0);
        expect(at.bottom).toBeLessThanOrEqual(view.height);
    });
});

describe('the choice of a menu', () => {
    test('only a pick with a label has one', () => {
        expect(choiceOf({act: 'pick', choice: {label: 'חֵץ יָמִינָה', raw: 'right arrow'}})).toBe('חֵץ יָמִינָה');
        expect(choiceOf({act: 'pick'})).toBe(null);
        expect(choiceOf({act: 'type', value: '10'})).toBe(null);
        expect(choiceOf(null)).toBe(null);
    });
    test('found by the text the menu shows, with its niqqud', () => {
        const menu = ['רווח', 'חֵץ לְמַעְלָה', 'חֵץ יָמִינָה', 'a'];
        expect(choiceIndex(menu, 'חֵץ יָמִינָה')).toBe(2);
        expect(choiceIndex(menu, ' רווח ')).toBe(0);
    });
    test('a menu drawn plain, or a label sent plain: found without the niqqud', () => {
        expect(choiceIndex(['חץ למעלה', 'חץ ימינה'], 'חֵץ יָמִינָה')).toBe(1);
        expect(choiceIndex(['חֵץ לְמַעְלָה', 'חֵץ יָמִינָה'], 'חץ ימינה')).toBe(1);
    });
    test('the exact text wins over a plain look-alike before it', () => {
        expect(choiceIndex(['אדם', 'אָדֹם'], 'אָדֹם')).toBe(1);
    });
    test('another field has its menu open: nothing is ringed', () => {
        expect(choiceIndex(['1', '2', '3'], 'חֵץ יָמִינָה')).toBe(-1);
        expect(choiceIndex([], 'x')).toBe(-1);
        expect(choiceIndex(['', ' '], '')).toBe(-1);
        expect(choiceIndex(['a'], null)).toBe(-1);
    });
});

describe('openMenuItems', () => {
    const item = (text, r, content = true) => ({
        textContent: `✓${text}`,
        querySelector: () => (content ? {textContent: text} : null),
        getBoundingClientRect: () => r
    });
    test('the rows of the open menu with the text each shows; a row with no size is not there', () => {
        const rows = [item('רווח', rect(0, 0, 80, 20)), item('a', rect(0, 20, 80, 40)), item('hidden', rect(0, 0, 0, 0))];
        const doc = {querySelectorAll: selector => (selector === MENU_ITEM ? rows : [])};
        expect(openMenuItems(doc).map(one => one.text)).toEqual(['רווח', 'a']);
        expect(openMenuItems({querySelectorAll: () => []})).toEqual([]);
    });
    test('a row with no content element: its own text', () => {
        const doc = {querySelectorAll: () => [item('x', rect(0, 0, 80, 20), false)]};
        expect(openMenuItems(doc)[0].text).toBe('✓x');
    });
});

describe('the guide draws from the signs and decides nothing', () => {
    const guide = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
    test('guide.js asks value-mark.js for the tag and the choice', () => {
        for (const name of ['signTagOf', 'tagPlace', 'choiceOf', 'choiceIndex', 'openMenuItems']) {
            expect(guide).toContain(`${name}(`);
        }
        expect(guide).toContain('signShownAt(');
        expect(guide).toContain('state.guide.target.signs');
    });
});

describe('the trash sign and the tile end of a drag (platform decision 0055, review K-B B1 and B4)', () => {
    test('a block to delete is the trash sign: a picture, no text, shown by whatever is ringed', () => {
        const tag = signTagOf({act: 'delete'});
        expect(tag).toEqual({text: '', kind: 'delete'});
        expect(signShownAt(tag, {via: 'block'})).toEqual(tag);
    });
    test('the trash only at a ring on a block: not on a sprite tile, a category, a button, or nothing', () => {
        const tag = signTagOf({act: 'delete'});
        for (const via of ['sprite', 'category', 'ui', 'stage', 'field', undefined]) expect(signShownAt(tag, {via})).toBe(null);
        expect(signShownAt(tag, null)).toBe(null);
    });
    test('the trash wins over any other tag; no delete, no trash', () => {
        expect(signTagOf({act: 'delete', value: '5', key: 'space'}).kind).toBe('delete');
        expect(signTagOf({act: 'press'})).toBe(null);
    });
    test('the css draws it (data-kind delete)', () => {
        const css = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.css'), 'utf8');
        expect(css).toMatch(/\.value-tag\[data-kind='delete'\]/);
    });
    test('the tile a block is let go on: the sprite of the own toTile place of the target, else none', () => {
        expect(tileEndOf({blockId: 'b', toTile: {sprite: 'כדור', spriteKey: 'k2'}})).toBe('כדור');
        expect(tileEndOf({blockId: 'b', signs: {act: 'drag'}})).toBe(null);
        expect(tileEndOf({toTile: {spriteKey: 'k2'}})).toBe(null);
        expect(tileEndOf(null)).toBe(null);
    });
    test('the tile is the place: centre = drop point, frame = its box, accepted only in the sprite list visible box', () => {
        const tile = {left: 10, top: 300, right: 70, bottom: 380};
        const list = {left: 0, top: 100, right: 80, bottom: 320};
        expect(tilePlace(tile, list)).toEqual({rect: tile, accept: list, x: 40, y: 340});
        expect(tilePlace(tile, null).accept).toBe(tile);
    });
    test('a delete drawn to the palette only with toPalette true and the delete sign; old platform keeps ring + trash', () => {
        expect(paletteEndOf({signs: {act: 'delete'}, toPalette: true})).toBe(true);
        expect(paletteEndOf({signs: {act: 'delete'}})).toBe(false);
        expect(paletteEndOf({signs: {act: 'delete'}, toPalette: 'yes'})).toBe(false);
        expect(paletteEndOf({signs: {act: 'drag'}, toPalette: true})).toBe(false);
        expect(paletteEndOf(null)).toBe(false);
        expect(paletteEndOf({toPalette: true}, {act: 'delete'})).toBe(true);
    });
    test('the palette end is the place: the palette box is both frame and accept, centre is the trash point', () => {
        const box = {left: 0, top: 100, right: 300, bottom: 700};
        expect(tilePlace(box, box)).toEqual({rect: box, accept: box, x: 150, y: 400});
    });
    test('this build says it draws both', () => {
        const draws = fs.readFileSync(path.join(__dirname, '../../../scripts/draws.txt'), 'utf8').split(/\s+/).map(l => l.trim()).filter(l => l && l[0] !== '#');
        expect(draws).toEqual(expect.arrayContaining(['delete', 'toTile', 'toPalette']));
    });
});
