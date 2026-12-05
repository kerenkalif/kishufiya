// freeze-gate.js: while the editor is frozen the child can do nothing in it (Keren 05.12: a bubble with a check mark at level 1 blocks).
//   npx jest test/unit/kishufiya-guide/freeze-gate
// A fake window runs the gate first (the capture phase), then the handler the editor would have had. Covered by this wiring only
// (no browser here): the real handlers of scratch-gui and blockly are all behind the window capture gate; guide.js installing it
// before its own listeners and letting go of a focused field is checked by reading its source.
import fs from 'fs';
import path from 'path';
import {FROZEN_EVENTS, blockedInFreeze, installFreezeGate, pointOf} from '../../../src/components/kishufiya-guide/freeze-gate.js';

const editor = () => {
    const gates = new Map();
    const win = {addEventListener: (type, fn) => gates.set(type, fn)};
    const it = {frozen: null, holes: [{left: 100, top: 100, right: 400, bottom: 400}], inNotOpen: false, reached: []};
    installFreezeGate(win, () => it.frozen, () => ({point: it.point, holes: it.holes, inNotOpen: it.inNotOpen}));
    // true when the editor's own handler ran
    it.send = (type, point = {x: 700, y: 50}) => {
        it.point = point;
        let stopped = false;
        const e = {type, preventDefault: () => {}, stopImmediatePropagation: () => { stopped = true; }};
        if (gates.has(type)) gates.get(type)(e);
        if (!stopped) it.reached.push(type);
        return !stopped;
    };
    return it;
};

describe('freeze', () => {
    test('freeze: keyboard does nothing', () => {
        const it = editor();
        it.frozen = {spotlight: false};
        for (const type of ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'paste', 'cut']) {
            expect(it.send(type)).toBe(false);
        }
        it.frozen = {spotlight: true};
        expect(it.send('keydown', {x: 200, y: 200})).toBe(false); // not even over an open area
        expect(it.reached).toEqual([]);
    });

    test('freeze: a pointer drag does nothing', () => {
        const it = editor();
        it.frozen = {spotlight: false};
        for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart',
            'touchmove', 'touchend', 'touchcancel', 'click', 'dblclick', 'wheel', 'dragstart', 'drop', 'contextmenu']) {
            expect(it.send(type, {x: 200, y: 200})).toBe(false);
        }
        expect(it.reached).toEqual([]);
    });

    test('freeze: add and delete do nothing', () => {
        const it = editor();
        it.frozen = {spotlight: true};
        it.inNotOpen = true; // the add buttons, the delete buttons and their menus, even inside an open area
        for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click']) expect(it.send(type, {x: 200, y: 200})).toBe(false);
        it.inNotOpen = false;
        // the menu bar (new, load, save), a tab, the green flag and the sprite and backdrop buttons outside the holes
        for (const type of ['pointerdown', 'click']) expect(it.send(type, {x: 700, y: 20})).toBe(false);
        expect(it.send('keydown')).toBe(false); // Delete and Backspace
        expect(it.reached).toEqual([]);
    });

    test('freeze: a spotlight leaves the pointer open in its holes only', () => {
        const it = editor();
        it.frozen = {spotlight: true};
        expect(it.send('pointerdown', {x: 200, y: 200})).toBe(true);
        expect(it.send('pointerdown', {x: 600, y: 200})).toBe(false);
        expect(it.send('pointerdown', null)).toBe(false);
    });

    test('freeze off: everything works again', () => {
        const it = editor();
        it.frozen = {spotlight: false};
        expect(it.send('pointerdown')).toBe(false);
        it.frozen = null;
        for (const type of FROZEN_EVENTS) expect(it.send(type)).toBe(true);
        expect(blockedInFreeze(null, 'keydown', null)).toBe(false);
    });

    test('pointOf reads a mouse, a touch and an event without a place', () => {
        expect(pointOf({clientX: 3, clientY: 4})).toEqual({x: 3, y: 4});
        expect(pointOf({touches: [{clientX: 5, clientY: 6}]})).toEqual({x: 5, y: 6});
        expect(pointOf({changedTouches: [{clientX: 7, clientY: 8}], touches: []})).toEqual({x: 7, y: 8});
        expect(pointOf({type: 'keydown'})).toBeNull();
    });

    test('freeze: guide.js installs the gate once, before its own listeners, and has no second swallow of its own', () => {
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source.indexOf('installFreezeGate(window')).toBeGreaterThan(0);
        expect(source.indexOf('installFreezeGate(window')).toBeLessThan(source.indexOf("window.addEventListener('keydown', onKey"));
        expect(source).toMatch(/document\.activeElement\.blur\(\)/);
        expect(source).not.toMatch(/if \(state\.frozen[^)]*\) \{\s*swallow/);
    });
});
