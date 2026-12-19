// A question about a BUTTON (pick-ui) draws a FULL veil, with no hole (decision 0221, Keren 19.12), and a press that is not on a button is told as "not a button".
// The veil only draws: a press lands on the element under it and guide.js pickUiEvent reads it by position; what the platform did not allow is swallowed there.
//   npx jest test/unit/kishufiya-guide/pick-ui-veil
import {attachGuide, handleGuide} from '../../../src/components/kishufiya-guide/guide.js';
import {blockedInFreeze, PICK_UI_EVENTS} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {uiPickStep, NOT_A_BUTTON} from '../../../src/components/kishufiya-guide/ui-names.js';

jest.mock('../../../src/components/kishufiya-guide/guide.css', () => ({
    layer: 'layer', veil: 'veil', note: 'note', ring: 'ring', flash: 'flash', bubble: 'bubble', text: 'text', arrow: 'arrow',
    pointer: 'pointer', ghost: 'ghost', louder: 'louder', soft: 'soft', point: 'point', flashing: 'flashing',
    picking: 'picking', frozen: 'frozen'
}));

const made = [];
const element = () => {
    const classes = new Set();
    const el = {
        style: {setProperty() {}, removeProperty() {}},
        children: [],
        textContent: '',
        offsetWidth: 0,
        offsetHeight: 0,
        classList: {add: n => classes.add(n), remove: n => classes.delete(n), contains: n => classes.has(n), toggle: () => false},
        setAttribute() {},
        getAttribute: () => null,
        removeAttribute() {},
        hasAttribute: () => false,
        appendChild: child => child
    };
    Object.defineProperty(el, 'className', {get: () => [...classes].join(' '), set: v => { classes.clear(); String(v).split(' ').filter(Boolean).forEach(n => classes.add(n)); }});
    made.push(el);
    return el;
};
const veil = () => made.find(el => el.className.split(' ')[0] === 'veil');

beforeAll(() => {
    jest.useFakeTimers();
    global.requestAnimationFrame = callback => setTimeout(() => callback(Date.now()), 16);
    global.MutationObserver = class { observe () {} };
    global.window = {innerWidth: 1280, innerHeight: 720, addEventListener: () => {}, ScratchBlocks: {getMainWorkspace: () => null}};
    global.document = {body: element(), createElement: () => element(), querySelector: () => null, querySelectorAll: () => [], activeElement: null};
    attachGuide({editingTarget: null, on: () => {}, runtime: {on: () => {}, startHats: () => [], ioDevices: {}, getTargetForStage: () => null}}, () => {});
});

afterAll(() => {
    handleGuide({type: 'freeze', on: false});
    jest.useRealTimers();
});

describe('a pointing question about a button', () => {
    test('a question about a button covers the whole editor with a veil with no hole and no clip; an explain card keeps its own veil; the end of the question gives it back', () => {
        handleGuide({type: 'freeze', on: true, spotlight: true});
        expect(veil().style.display).toBe('block');
        handleGuide({type: 'pick', on: true, ui: true, allow: ['window-close']});
        expect(veil().style.display).toBe('block');
        expect([veil().style.left, veil().style.top]).toEqual(['0px', '0px']);
        expect(veil().style.clipPath).toBe('');
        expect(veil().style.pointerEvents).toBe('none'); // it draws; the press is read by position where it lands
        handleGuide({type: 'pick', on: false});
        expect(veil().style.pointerEvents).toBe('');
        expect(veil().style.display).toBe('block');
        handleGuide({type: 'freeze', on: false});
        expect(veil().style.display).toBe('none');
    });
});

describe('the gate in a question about a button', () => {
    const frozen = {spotlight: true};
    const where = {point: {x: 5, y: 5}, holes: [], inNotOpen: false, pressOn: 'other', inCode: false, view: false};
    test('a press anywhere reaches the pick handler (it classifies and swallows); a move and a key stay stopped', () => {
        for (const type of PICK_UI_EVENTS) expect([type, blockedInFreeze(frozen, type, {...where, pickUi: true})]).toEqual([type, false]);
        for (const type of ['pointermove', 'mousemove', 'keydown']) expect([type, blockedInFreeze(frozen, type, {...where, pickUi: true})]).toEqual([type, true]);
    });
    test('without a question about a button a press outside the holes is still stopped', () => {
        expect(blockedInFreeze(frozen, 'pointerdown', where)).toBe(true);
    });
});

describe('a press that is not on a button', () => {
    const ctx = {selectorOf: name => '#' + name, tabOpen: () => true, onSprite: () => false};
    const nothing = {matches: () => false};
    test('a click on a block or the background is told as notButton, a button is told by name, a drag tells nothing', () => {
        const down = uiPickStep(null, 'press', nothing, {x: 0, y: 0}, ctx);
        expect(down.press.block).toBe(NOT_A_BUTTON);
        expect(uiPickStep(down.press, 'release', nothing, {x: 1, y: 0}, ctx)).toMatchObject({tell: null, notButton: true, swallow: true});
        expect(uiPickStep(down.press, 'release', nothing, {x: 40, y: 0}, ctx)).toMatchObject({tell: null, notButton: false});
        const flag = {matches: css => css === '#green-flag'};
        const on = uiPickStep(null, 'press', flag, {x: 0, y: 0}, ctx);
        expect(uiPickStep(on.press, 'release', flag, {x: 0, y: 0}, ctx)).toMatchObject({tell: 'green-flag', notButton: false});
        expect(uiPickStep(on.press, 'release', nothing, {x: 0, y: 0}, ctx)).toMatchObject({tell: null, notButton: false});
    });
});
