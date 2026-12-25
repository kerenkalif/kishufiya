// freeze-gate.js: while the editor is frozen the child can do nothing in it (Keren 05.12: a bubble with a check mark at level 1 blocks).
//   npx jest test/unit/kishufiya-guide/freeze-gate
// A fake window runs the gate first (the capture phase), then the handler the editor would have had. Covered by this wiring only
// (no browser here): the real handlers of scratch-gui and blockly are all behind the window capture gate; guide.js installing it
// before its own listeners and letting go of a focused field is checked by reading its source.
import fs from 'fs';
import path from 'path';
import {installFreezeGate, pointOf, endDragForFreeze, inHoleOf} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {FROZEN_EVENTS, isPick} from '../../../src/components/kishufiya-guide/veil-gate.js';
import {pressOn} from '../../../src/components/kishufiya-guide/pick-press.js';
import {blockedInFreeze, factsOfWhere} from './gate-facts.js';
import {trackHand, handHeld, surfaceDragHeld, clearHand} from '../../../src/components/kishufiya-guide/child-hand.js';
import {trackPointer, pointerHeld, clearPointers} from '../../../src/components/kishufiya-guide/pointer-hold.js';
import {letGoOfLift, letGoOfAll} from '../../../src/components/kishufiya-guide/freeze-release.js';
import {dragHand, rememberDrag} from '../../../src/components/kishufiya-guide/drag-hand.js';
import {registerDragSurface, dragSurfaceHeld, putDragSurfacesBack, putSpriteBack, putTileBack, OFF_PLACE}
    from '../../../src/components/kishufiya-guide/drag-surface.js';

const editor = () => {
    const gates = new Map();
    const win = {addEventListener: (type, fn) => gates.set(type, fn)};
    const it = {frozen: null, holes: [{left: 100, top: 100, right: 400, bottom: 400}], inNotOpen: false, reached: []};
    installFreezeGate(win, () => it.frozen, () => factsOfWhere({point: it.point, holes: it.holes, inNotOpen: it.inNotOpen, pressOn: it.point && it.point.x > 500 ? 'other' : it.pressOn || 'other', inCode: Boolean(it.inCode), view: Boolean(it.view)}));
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
        // a finger lifted is in changedTouches; with two fingers touches still holds the other one
        expect(pointOf({type: 'touchend', touches: [{clientX: 1, clientY: 1}], changedTouches: [{clientX: 9, clientY: 9}]})).toEqual({x: 9, y: 9});
        expect(pointOf({type: 'touchstart', touches: [{clientX: 1, clientY: 1}], changedTouches: [{clientX: 9, clientY: 9}]})).toEqual({x: 1, y: 1});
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
        // a click: the press and the release over the code reach the editor (the pick is told on the release, pick-press.js)
        for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
            expect(it.send(type, inHole)).toBe(true);
        }
        // a drag of a block: the pointer going over the code after a press on a block, a dragstart, never reaches Blockly, so no block moves
        it.pressOn = 'block';
        it.send('mousedown', inHole);
        for (const type of ['pointermove', 'mousemove', 'touchmove', 'dragstart']) expect(it.send(type, inHole)).toBe(false);
        it.send('mouseup', inHole);
        // no press at all (a stray move): nothing moves
        for (const type of ['pointermove', 'mousemove', 'touchmove']) expect(it.send(type, inHole)).toBe(false);
    });

    test('freeze pick: the code area scrolls by its bar and by a pan', () => {
        const it = editor();
        it.frozen = {spotlight: true};
        const inHole = {x: 200, y: 200};
        // a press on the code background (or on its scroll bar: the same kind) then moving: the code is panned, touch included
        it.pressOn = 'background';
        for (const [down, move, up] of [['mousedown', 'mousemove', 'mouseup'], ['pointerdown', 'pointermove', 'pointerup'], ['touchstart', 'touchmove', 'touchend']]) {
            expect(it.send(down, inHole)).toBe(true);
            expect(it.send(move, inHole)).toBe(true);
            expect(it.send(move, {x: 700, y: 50})).toBe(true); // it may leave the code area, still a pan
            expect(it.send(up, {x: 700, y: 50})).toBe(false); // a lift outside the holes is stopped as before (letGoOfLift ends the press)
            expect(it.send(move, inHole)).toBe(false); // the press is over: a move alone moves nothing
        }
        // the drag of a block, a tile or a sprite is not a pan, and dragstart is never one
        for (const kind of ['block', 'other']) {
            it.pressOn = kind;
            it.send('mousedown', inHole);
            expect(it.send('mousemove', inHole)).toBe(false);
            expect(it.send('touchmove', inHole)).toBe(false);
            it.send('mouseup', inHole);
        }
        it.pressOn = 'background';
        it.send('mousedown', inHole);
        expect(it.send('dragstart', inHole)).toBe(false);
        it.send('mouseup', inHole);
        // the add and delete buttons are not a background
        it.inNotOpen = true;
        it.send('mousedown', inHole);
        expect(it.send('mousemove', inHole)).toBe(false);
        it.inNotOpen = false;
        // expectation-changed: Keren 13.12 - with no question a pan of the code background passes too (it was stopped); a block still is
        it.frozen = {spotlight: false};
        it.send('mouseup', inHole);
        it.pressOn = 'background';
        it.inCode = true;
        expect(it.send('mousedown', inHole)).toBe(true);
        expect(it.send('mousemove', inHole)).toBe(true);
        expect(it.send('mouseup', inHole)).toBe(true);
        expect(it.send('wheel', inHole)).toBe(true); // the code area scrolls
        it.pressOn = 'block';
        expect(it.send('mousedown', inHole)).toBe(false);
        expect(it.send('mousemove', inHole)).toBe(false);
        it.send('mouseup', inHole);
        expect(it.send('keydown', inHole)).toBe(false);
        it.inCode = false;
        expect(it.send('wheel', {x: 700, y: 50})).toBe(false);
        // the wiring: guide.js tells the gate what the press began on
        const guide = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(guide).toContain('pressOn: pressKindOf(e.target,');
    });

    // ---- a drag cut by a freeze is taken back to what it started from, with no input replayed and no undo ----

    // A block in a fake Blockly: `kind` is where the drag found it: 'stack' (hung on a connection), 'loose' (alone at 40,50), 'palette'.
    // `lands`: where the drop of the cut gesture leaves it ('elsewhere': hung on another connection, 'loose': let go at 300,300).
    const blockDrag = (kind, lands = 'elsewhere') => {
        const log = [];
        const slot = {name: 'slot', type: 3, x_: 40, y_: 50, sourceBlock_: {}, connect: own => { own.targetConnection = slot; block.parent = {}; log.push('connect'); }};
        const other = {name: 'other'};
        let at = {x: 40, y: 50};
        let dragging = false;
        const own = {type: 4, targetConnection: kind === 'stack' ? slot : null};
        slot.targetConnection = kind === 'stack' ? own : null; // what the block hangs from holds it
        const block = {
            workspace: {isFlyout: kind === 'palette', connectionDBList: {3: {connections_: kind === 'stack' ? [slot] : []}}}, previousConnection: own, parent: kind === 'stack' ? {} : null,
            getParent: () => block.parent,
            unplug: heal => { block.parent = null; own.targetConnection = null; log.push('unplug' + heal); },
            getRelativeToSurfaceXY: () => at,
            moveBy: (dx, dy) => { at = {x: at.x + dx, y: at.y + dy}; log.push('moveBy'); },
            dispose: heal => { block.workspace = null; log.push('dispose' + heal); }
        };
        const gesture = {
            targetBlock_: block, isDraggingBlock_: true, blockDragger_: {startXY_: {x: 40, y: 50}}, mouseDownXY_: {x: 11, y: 22}, isDragging: () => dragging,
            currentDragDeltaXY_: {x: 0, y: 0}, mostRecentEvent_: {clientX: 500, clientY: 500},
            cancel: () => {
                log.push('cancel');
                gesture.at = {delta: gesture.currentDragDeltaXY_, event: gesture.mostRecentEvent_};
                if (kind === 'palette') return;
                if (lands === 'elsewhere') { own.targetConnection = other; block.parent = {}; } else at = {x: 300, y: 300};
            }
        };
        const undoStack = ['the child\'s earlier action'];
        const ws = {currentGesture_: gesture, getFlyout: () => null, undo: () => { log.push('undo'); undoStack.pop(); }};
        // Blockly starts the drag on a later move: the block is cut from its stack, then it is carried
        const start = () => {
            if (kind === 'stack') { block.parent = null; own.targetConnection = null; slot.targetConnection = null; }
            dragging = true;
            at = {x: 200, y: 200};
        };
        return {ws, gesture, block, slot, log, undoStack, start, at: () => at};
    };

    test('freeze: a cut drag leaves the earlier action in place', () => {
        for (const [kind, lands] of [['stack', 'elsewhere'], ['stack', 'loose'], ['loose', 'loose'], ['palette', 'loose']]) {
            const d = blockDrag(kind, lands);
            rememberDrag(() => d.ws); // the press is seen before the first move
            d.start();
            expect(dragHand(() => d.ws).inHand()).toBe(true);
            dragHand(() => d.ws).putBack();
            // the child's previous action is still the last thing done: nothing was undone
            expect(d.undoStack).toEqual(['the child\'s earlier action']);
            expect(d.log).not.toContain('undo');
            // no input was replayed: the gesture ends once, where the block began (no distance, the place of the press)
            expect(d.log.filter(x => x === 'cancel')).toHaveLength(1);
            expect(d.gesture.at.delta).toEqual({x: 0, y: 0});
            expect(d.gesture.at.event).toEqual({clientX: 11, clientY: 22});
        }
    });

    test('freeze: a drawer template is never disposed', () => {
        // the gesture of the palette still holds the drawer's own block (the drag has not made a copy in the code area yet)
        const d = blockDrag('palette');
        rememberDrag(() => d.ws);
        d.start();
        expect(d.block.workspace.isFlyout).toBe(true);
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel']);
        expect(d.block.workspace).not.toBe(null);
        // the guard is in settle itself: any path that settles a template leaves it alone
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/drag-hand.js'), 'utf8');
        expect(source).toContain('if (block.workspace.isFlyout) return;');
    });

    test('freeze: a cut block drag is back on its connection', () => {
        // out of a stack, dropped on another connection: off it, onto its own
        let d = blockDrag('stack', 'elsewhere');
        rememberDrag(() => d.ws);
        d.start();
        dragHand(() => d.ws).putBack();
        expect(d.block.previousConnection.targetConnection).toBe(d.slot);
        expect(d.log).toEqual(['cancel', 'unplugfalse', 'connect']);
        // dropped back on its own connection by the gesture: nothing more to do
        d = blockDrag('stack', 'elsewhere');
        rememberDrag(() => d.ws);
        d.start();
        d.gesture.cancel = () => { d.log.push('cancel'); d.block.previousConnection.targetConnection = d.slot; d.block.parent = {}; };
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel']);
        // a loose block comes back to its place, alone
        d = blockDrag('loose', 'loose');
        rememberDrag(() => d.ws);
        d.start();
        dragHand(() => d.ws).putBack();
        expect(d.at()).toEqual({x: 40, y: 50});
        // a block made from the palette is gone, with what hung from it
        d = blockDrag('palette');
        rememberDrag(() => d.ws);
        d.block.workspace = {isFlyout: false}; // the drag made a new block in the code area
        d.start();
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel', 'disposetrue']);
        // a drag whose start was not seen (the gesture was already dragging) is found from the dragger's start place and the free connection
        // there, and put back like any other: nothing is undone
        d = blockDrag('stack', 'loose');
        d.start();
        rememberDrag(() => d.ws);
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel', 'connect']);
        expect(d.block.previousConnection.targetConnection).toBe(d.slot);
        expect(d.undoStack).toHaveLength(1);
        // ... a loose block whose start was not seen comes back to the dragger's start place
        d = blockDrag('loose', 'loose');
        d.start();
        rememberDrag(() => d.ws);
        dragHand(() => d.ws).putBack();
        expect(d.at()).toEqual({x: 40, y: 50});
        // ... and one made from the palette (the flyout's gesture) is gone
        d = blockDrag('palette');
        d.gesture.flyout_ = {};
        d.block.workspace = {isFlyout: false};
        d.start();
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel', 'disposetrue']);
        // a drag Blockly holds no start of (no dragger) is the one exception: ended where it is
        d = blockDrag('stack', 'loose');
        d.start();
        delete d.gesture.blockDragger_;
        dragHand(() => d.ws).putBack();
        expect(d.log).toEqual(['cancel']);
        // a scroll of the code area is a gesture with no block: ended, nothing else
        const log = [];
        const scroll = {isDragging: () => true, isDraggingBlock_: false, cancel: () => log.push('cancel')};
        dragHand(() => ({currentGesture_: scroll, undo: () => log.push('undo'), getFlyout: () => null})).putBack();
        expect(log).toEqual(['cancel']);
        // nothing in the hand, nothing done
        expect(dragHand(() => ({currentGesture_: null})).inHand()).toBe(false);
        expect(dragHand(() => null).inHand()).toBe(false);
    });

    // a fake vm with one sprite that a drag moves the way the stage does it in a running game (no editor drag style)
    const gameWithSprite = () => {
        const sprite = {x: 50, y: 60, visible: true, layer: 3, dragging: false};
        const calls = [];
        const vm = {
            postSpriteInfo: info => {
                calls.push(['post', info]);
                if (typeof info.x === 'number') { sprite.x = info.x; sprite.y = info.y; }
                if (typeof info.visible === 'boolean') sprite.visible = info.visible;
            },
            stopDrag: id => { sprite.dragging = false; calls.push(['stopDrag', id]); },
            renderer: {setDrawableOrder: (id, layer, group) => { sprite.layer = layer; calls.push(['order', id, layer, group]); }}
        };
        return {sprite, vm, calls};
    };

    test('freeze: a sprite of a running game is not moved', () => {
        const {sprite, vm, calls} = gameWithSprite();
        const docEvents = [];
        const doc = {dispatchEvent: e => docEvents.push(e)};
        const origin = {x: sprite.x, y: sprite.y, visible: true, layer: sprite.layer, drawableID: 7};
        // the child drags it: it follows the pointer, to the front
        sprite.x = -30;
        sprite.y = 10;
        sprite.layer = 9;
        sprite.dragging = true;
        let held = true;
        const off = registerDragSurface({held: () => held, putBack: () => { putSpriteBack(vm, 'sprite-1', origin, 'sprite'); held = false; }});
        expect(dragSurfaceHeld()).toBe(true);
        expect(dragHand(() => null, {held: dragSurfaceHeld, putBack: putDragSurfacesBack}).inHand()).toBe(true);
        endDragForFreeze(dragHand(() => null, {held: dragSurfaceHeld, putBack: putDragSurfacesBack}));
        // where the drag found it, and nothing was thrown anywhere on the way
        expect([sprite.x, sprite.y, sprite.visible, sprite.layer, sprite.dragging]).toEqual([50, 60, true, 3, false]);
        for (const [kind, info] of calls) {
            if (kind === 'post') expect(Math.abs(info.x)).toBeLessThan(10000);
        }
        expect(calls.map(c => c[0])).toEqual(['post', 'order', 'stopDrag']); // position first, the VM's own end of the drag last
        expect(docEvents).toEqual([]); // no mouse event sent through the page
        expect(dragSurfaceHeld()).toBe(false);
        off();
    });

    test('freeze: a tile of a list is taken back without a drop', () => {
        // the list and the drop areas judge a drop by where the drag last was: told it is off every place, then it ends
        const actions = [];
        const recognizer = {reset: () => actions.push('reset')};
        putTileBack(a => actions.push(a), recognizer);
        expect(actions).toEqual([
            'reset',
            {currentOffset: {x: OFF_PLACE, y: OFF_PLACE}},
            {img: null, currentOffset: null, dragging: false, dragType: null, index: null}
        ]);
        // a surface that is not in a drag is left alone
        const off = registerDragSurface({held: () => false, putBack: () => actions.push('wrong')});
        expect(putDragSurfacesBack()).toBe(false);
        off();
        expect(actions).not.toContain('wrong');
        // the busy hand: a press that moved on a sprite or a tile is a drag; a tap, a stroke, nothing
        clearHand();
        trackHand('pointerdown', 7, 'drag', 0, 0);
        expect(surfaceDragHeld()).toBe(false);
        trackHand('pointermove', 7, false, 40, 0);
        expect(surfaceDragHeld()).toBe(true);
        clearHand();
        trackHand('pointerdown', 8, 'window', 0, 0);
        expect(surfaceDragHeld()).toBe(false);
        clearHand();
    });

    test('freeze: guide.js ends a drag in progress when the freeze starts, before the gate is on, and sends no input', () => {
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source).toMatch(/endDragForFreeze\(dragHand\(workspace, \{held: dragSurfaceHeld, putBack: putDragSurfacesBack\}\)\);\s*letGoOfAll\(\);[^\n]*\n\s*state\.frozen = msg;/);
        const hand = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/drag-hand.js'), 'utf8');
        expect(hand).not.toMatch(/dispatchEvent|new MouseEvent|\.undo\(/);
    });

    test('freeze off: no pointer is left held (touch)', () => {
        const gates = new Map();
        const win = {addEventListener: (type, fn) => gates.set(type, fn)};
        const it = {frozen: null, holes: [{left: 100, top: 100, right: 400, bottom: 400}]};
        installFreezeGate(win, () => it.frozen, e => ({point: e.point, holes: it.holes, inNotOpen: false}), letGoOfLift);
        const lift = (type, id, point) => {
            let stopped = false;
            const e = {type, pointerId: id, point, preventDefault: () => {}, stopImmediatePropagation: () => { stopped = true; }};
            gates.get(type)(e);
            return stopped;
        };
        // a finger down on the code and on a stroke, before the freeze: the trackers know it
        clearPointers();
        clearHand();
        trackPointer('pointerdown', 5, true);
        trackHand('pointerdown', 5, 'window', 0, 0);
        expect([pointerHeld(), handHeld()]).toEqual([true, true]);
        // the freeze comes (a screen with no spotlight): the lift is stopped by the gate, and the trackers are told
        it.frozen = {spotlight: false};
        expect(lift('pointerup', 5, {x: 0, y: 0})).toBe(true);
        expect([pointerHeld(), handHeld()]).toEqual([false, false]);
        // the spotlight: a press let in at a hole, let go outside it (the gate stops that lift)
        it.frozen = null;
        trackPointer('pointerdown', 6, true);
        trackHand('pointerdown', 6, 'window', 0, 0);
        it.frozen = {spotlight: true};
        expect(lift('pointerup', 6, {x: 700, y: 20})).toBe(true);
        expect([pointerHeld(), handHeld()]).toEqual([false, false]);
        // a cancel of the touch, and a lift of another finger, are no different
        trackPointer('pointerdown', 7, true);
        expect(lift('pointercancel', 7, {x: 700, y: 20})).toBe(true);
        expect(pointerHeld()).toBe(false);
        // whatever is left when the freeze begins or ends is let go of
        it.frozen = null;
        trackPointer('pointerdown', 8, true);
        trackHand('pointerdown', 8, 'window', 0, 0);
        letGoOfAll();
        expect([pointerHeld(), handHeld()]).toEqual([false, false]);
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(source).toContain('}, letGoOfLift, showLockCue);');
        expect((source.match(/letGoOfAll\(\);/g) || []).length).toBe(2); // on and off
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

describe('a hover over an add or delete button opens nothing in a freeze (no pointer-events: the look is opacity only)', () => {
    const {blocksHover, HOVER_EVENTS} = require('../../../src/components/kishufiya-guide/freeze-gate.js');
    test('stopped while frozen, over the buttons, for the hover events only', () => {
        for (const type of HOVER_EVENTS) expect(blocksHover({spotlight: true}, type, true)).toBe(true);
        expect(blocksHover({spotlight: false}, 'mouseover', true)).toBe(true);
        expect(blocksHover(null, 'mouseover', true)).toBe(false);
        expect(blocksHover({spotlight: true}, 'mouseover', false)).toBe(false);
        expect(blocksHover({spotlight: true}, 'mousedown', true)).toBe(false);
    });
});
