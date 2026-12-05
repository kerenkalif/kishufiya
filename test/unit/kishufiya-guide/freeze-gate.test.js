// freeze-gate.js: while the editor is frozen the child can do nothing in it (Keren 05.12: a bubble with a check mark at level 1 blocks).
//   npx jest test/unit/kishufiya-guide/freeze-gate
// A fake window runs the gate first (the capture phase), then the handler the editor would have had. Covered by this wiring only
// (no browser here): the real handlers of scratch-gui and blockly are all behind the window capture gate; guide.js installing it
// before its own listeners and letting go of a focused field is checked by reading its source.
import fs from 'fs';
import path from 'path';
import {FROZEN_EVENTS, blockedInFreeze, installFreezeGate, pointOf, endDragForFreeze} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {isPick, pressOn} from '../../../src/components/kishufiya-guide/pick-press.js';
import {trackHand, surfaceDragHeld, clearHand} from '../../../src/components/kishufiya-guide/child-hand.js';
import {dragHand} from '../../../src/components/kishufiya-guide/drag-hand.js';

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
    test('freeze pick: a drag in the code area does nothing, a click picks', () => {
        const it = editor();
        it.frozen = {spotlight: true};
        const inHole = {x: 200, y: 200};
        // a click: the press and the release over the code reach the editor (the pick is told on the press)
        for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
            expect(it.send(type, inHole)).toBe(true);
        }
        // a drag: the pointer going over the code, a dragstart, never reaches Blockly, so no block moves and the code is not scrolled
        for (const type of ['pointermove', 'mousemove', 'touchmove', 'dragstart']) expect(it.send(type, inHole)).toBe(false);
    });

    test('freeze: a drag in progress goes back', () => {
        const calls = [];
        expect(endDragForFreeze({inHand: () => false, putBack: () => calls.push('back')})).toBe(false);
        expect(calls).toEqual([]);
        expect(endDragForFreeze({inHand: () => true, putBack: () => calls.push('back')})).toBe(true);
        expect(calls).toEqual(['back']);
        // Blockly: a block carried is cancelled and its drag undone (a made block removed, a taken one back in its place)
        const log = [];
        const gesture = {isDragging: () => true, isDraggingBlock_: true, blockDragger_: {wasOutside_: false}, cancel: () => log.push('cancel')};
        const ws = {currentGesture_: gesture, undo: redo => log.push('undo' + redo), getFlyout: () => null};
        expect(dragHand(() => ws).inHand()).toBe(true);
        dragHand(() => ws).putBack();
        expect(log).toEqual(['cancel', 'undofalse']);
        // a block from the palette is the palette workspace's gesture
        log.length = 0;
        const flyoutWs = {currentGesture_: gesture};
        const main = {currentGesture_: null, undo: redo => log.push('undo' + redo), getFlyout: () => ({getWorkspace: () => flyoutWs})};
        dragHand(() => main).putBack();
        expect(log).toEqual(['cancel', 'undofalse']);
        // let go outside the window it undoes itself: no second undo; a scroll of the code is cancelled, nothing to undo
        log.length = 0;
        gesture.blockDragger_.wasOutside_ = true;
        dragHand(() => ws).putBack();
        expect(log).toEqual(['cancel']);
        log.length = 0;
        const scroll = {isDragging: () => true, isDraggingBlock_: false, cancel: () => log.push('cancel')};
        dragHand(() => ({currentGesture_: scroll, undo: () => log.push('undo')})).putBack();
        expect(log).toEqual(['cancel']);
        // nothing in the hand, nothing done
        expect(dragHand(() => ({currentGesture_: null})).inHand()).toBe(false);
        expect(dragHand(() => null).inHand()).toBe(false);
    });

    test('freeze: guide.js ends a drag in progress when the freeze starts', () => {
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source).toMatch(/endDragForFreeze\(dragHand\(workspace, \{held: surfaceDragHeld, release: clearHand\}\)\);\s*state\.frozen = msg;/);
    });

    test('freeze: a sprite drag goes back', () => {
        // a sprite on the stage or a tile in a list is dragged by the page's own listeners: the put-back is a lift sent from far outside
        // (the stage drops nothing outside itself, a list finds no place to reorder to, no drop area takes it), move first, then lift
        const sent = [];
        const doc = {dispatchEvent: e => sent.push([e.type, e.clientX, e.clientY])};
        const make = (type, init) => ({type, ...init});
        let held = true;
        const released = [];
        const surface = {held: () => held, release: () => { held = false; released.push('release'); }};
        const noBlock = {currentGesture_: null, getFlyout: () => null};
        const hand = dragHand(() => noBlock, surface, doc, make);
        expect(hand.inHand()).toBe(true);
        hand.putBack();
        expect(sent).toEqual([['mousemove', -100000, -100000], ['mouseup', -100000, -100000]]);
        expect(released).toEqual(['release']);
        expect(hand.inHand()).toBe(false);
        // nothing dragged: no lift is sent; a block in the hand is Blockly's own undo and sends nothing
        sent.length = 0;
        hand.putBack();
        expect(sent).toEqual([]);
        const gesture = {isDragging: () => true, isDraggingBlock_: true, blockDragger_: {}, cancel: () => {}};
        held = true;
        dragHand(() => ({currentGesture_: gesture, undo: () => {}, getFlyout: () => null}), surface, doc, make).putBack();
        expect(sent).toEqual([]);
        // what the busy hand says: a press that moved on a sprite or a tile is a drag to put back; a tap, a stroke, nothing
        clearHand();
        trackHand('pointerdown', 7, 'drag', 0, 0);
        expect(surfaceDragHeld()).toBe(false);
        trackHand('pointermove', 7, false, 40, 0);
        expect(surfaceDragHeld()).toBe(true);
        clearHand();
        expect(surfaceDragHeld()).toBe(false);
        trackHand('pointerdown', 8, 'window', 0, 0); // a stroke in the paint editor is busy, not a sprite or tile drag
        expect(surfaceDragHeld()).toBe(false);
        clearHand();
        // wiring: the freeze puts it back before the gate is on, and lets go of the busy hand
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source).toMatch(/endDragForFreeze\(dragHand\(workspace, \{held: surfaceDragHeld, release: clearHand\}\)\);\s*state\.frozen = msg;/);
    });

    test('freeze pick: a press that moves is not a pick', () => {
        const block = {id: 'b1'};
        const press = pressOn(block, {x: 100, y: 100});
        expect(isPick(press, block, {x: 102, y: 101})).toBe(true); // let go where it began: a click
        expect(isPick(press, block, {x: 160, y: 100})).toBe(false); // slid away: a drag, not a pick
        expect(isPick(press, {id: 'b2'}, {x: 100, y: 100})).toBe(false); // let go over another block
        expect(isPick(press, null, {x: 100, y: 100})).toBe(false); // let go over no block
        expect(isPick(null, block, {x: 100, y: 100})).toBe(false); // no press on a block began
        expect(isPick(press, block, null)).toBe(true); // a release that says no place did not move
        // wiring: a press only remembers; the pick is sent on the release, once (the first of pointerup, mouseup, touchend takes the press)
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source).toMatch(/if \(PRESS\.has\(e\.type\)\) \{\s*pickPress = block \? pressOn\(block, pointOf\(e\)\) : null;[^}]*return;\s*\}/);
        expect(source).toMatch(/const press = pickPress;\s*pickPress = null;\s*if \(!isPick\(press, block, pointOf\(e\)\)\) return;/);
        expect(source).not.toMatch(/lastPick/);
    });
});
