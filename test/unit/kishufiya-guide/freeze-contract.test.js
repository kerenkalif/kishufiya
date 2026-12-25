// The freeze contract (platform SPEC-editor-base section 3.2): which input the editor stops while the base has frozen it, which stays open
// in a question, and when a pick is told. The cases are src/components/kishufiya-guide/freeze-contract.cases.json: the same file, byte for
// byte, in the platform and in kishufonet. The editor's gate and pick read their lists from it and are run here against every case.
//   npx jest test/unit/kishufiya-guide/freeze-contract
import {readFileSync} from 'fs';
import {createHash} from 'crypto';
import {join} from 'path';
import {pressKindOf, isViewControl} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {FROZEN_EVENTS, isPick} from '../../../src/components/kishufiya-guide/veil-gate.js';
import {pressOn} from '../../../src/components/kishufiya-guide/pick-press.js';
import {ASKED_UI} from '../../../src/components/kishufiya-guide/ui-names.js';
import {blockedInFreeze, lockCueAt, uiPickStep} from './gate-facts.js';
import {DRAG_THRESHOLD_PX} from '../../../src/components/kishufiya-guide/child-hand.js';

const file = join(__dirname, '../../../src/components/kishufiya-guide/freeze-contract.cases.json');
const contract = JSON.parse(readFileSync(file, 'utf8'));

const HOLE = {x: 200, y: 200};
const OUTSIDE = {x: 700, y: 50};
const HOLES = [{left: 100, top: 100, right: 400, bottom: 400}];

// the platform's expected hash of the shared file (platform src/lib/lesson/conductor/freeze-contract.test.ts holds the same string)
const FREEZE_CASES_SHA256 = '753679b4795e30050c0d0e40b712e4bc5f548359044375fa7bec8f82c22e2f3a';

// what the editor's page tells the gate about one case: the facts of the event, never the decision
const whereOf = one => ({
    point: one.where === 'hole' ? HOLE : OUTSIDE,
    holes: HOLES,
    inNotOpen: false,
    panning: one.pressOn === 'background',
    pressOn: one.pressOn || 'other',
    inCode: Boolean(one.inCode),
    view: one.pressOn === 'view',
    closer: one.pressOn === 'closer',
    escapeInWindow: Boolean(one.escapeInWindow)
});

describe('freeze contract', () => {
    test('this copy of the cases file is the platform\'s (sha256 of its LF bytes)', () => {
        const sha = createHash('sha256').update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
        expect(sha).toBe(FREEZE_CASES_SHA256);
    });

    test('the gate stops the events the file lists, no other list exists', () => {
        expect([...FROZEN_EVENTS]).toEqual(contract.frozen);
        const source = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/veil-gate.js'), 'utf8'); // the lists are read in veil-gate.js, the one module (decision 0262)
        expect(source).toMatch(/from '\.\/freeze-contract\.cases\.json'/);
        expect(source).not.toMatch(/'pointerdown'|'wheel'|'keydown'/); // no event named in the gate: they all come from the file
        expect(readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/freeze-gate.js'), 'utf8')).not.toMatch(/'pointerdown'|'wheel'|'keydown'/);
    });

    test('every case is what the gate gives', () => {
        expect(contract.cases.length).toBeGreaterThanOrEqual(15);
        for (const one of contract.cases) {
            const frozen = one.freeze === 'off' ? null : {spotlight: one.freeze === 'question'};
            expect([one.name, blockedInFreeze(frozen, one.event, whereOf(one))]).toEqual([one.name, one.blocked]);
        }
    });

    // THE NEVER (Keren 19.12, a stuck child): a window left open after a question closes in the next freeze. A right answer inside a library or the variable window, or the escape's hold, ends the button question
    // with the window open; the next freeze (a block question, a card, a plain freeze) must not take its X, back, cancel, OK or Escape away.
    test('a window left open after a question closes in the next freeze: its closer and Escape pass in every freeze, nothing else of the window does', () => {
        for (const frozen of [{spotlight: true}, {spotlight: false}]) {
            const next = {point: OUTSIDE, holes: HOLES, pickUi: false, inNotOpen: false, pressOn: 'other', inCode: false, view: false};
            for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
                expect([type, blockedInFreeze(frozen, type, {...next, closer: true})]).toEqual([type, false]);
                expect([type, blockedInFreeze(frozen, type, next)]).toEqual([type, true]);
            }
            for (const type of ['keydown', 'keyup']) {
                expect([type, blockedInFreeze(frozen, type, {...next, escapeInWindow: true})]).toEqual([type, false]);
                expect([type, blockedInFreeze(frozen, type, next)]).toEqual([type, true]);
            }
            expect(blockedInFreeze(frozen, 'mousemove', {...next, closer: true, pressOn: 'other'})).toBe(true);
            expect(lockCueAt(frozen, 'mousedown', {...next, closer: true})).toBe(false);
        }
        expect(contract.windowClose.escape.key).toBe('Escape');
    });

    test('every lock cue case is what the gate gives, and the veil and the cue are drawn as the file says', () => {
        expect(contract.lockCueCases.length).toBeGreaterThanOrEqual(8);
        for (const one of contract.lockCueCases) {
            const frozen = one.freeze === 'off' ? null : {spotlight: one.freeze === 'question'};
            expect([one.name, lockCueAt(frozen, one.event, {...whereOf(one), panning: false})]).toEqual([one.name, one.cue]);
        }
        const dir = join(__dirname, '../../../src/components/kishufiya-guide/');
        const css = readFileSync(`${dir}guide.css`, 'utf8');
        const guide = readFileSync(`${dir}guide.js`, 'utf8');
        expect(css).toMatch(/\.veil \{[^}]*cursor: not-allowed/);
        expect(contract.lockCue.cursor).toBe('not-allowed');
        expect(css).toMatch(/\.lockCue \{/);
        expect(guide).toContain('installFreezeGate(window');
        expect(guide).toMatch(/letGoOfLift, showLockCue\)/);
    });

    test('the pan events come from the file, and pressKindOf tells a block, the background and the rest', () => {
        const source = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/veil-gate.js'), 'utf8');
        expect(source).toContain('new Set(cases.panEvents)');
        const onBlock = {closest: selector => (selector === '.blocklyDraggable' || selector === '.blocklySvg' ? {} : null)};
        const onBackground = {closest: selector => (selector === '.blocklySvg' ? {} : null)};
        const inMenu = {closest: () => null}; // a context menu opening over the code area: outside the workspace svg
        expect(pressKindOf(onBlock, true)).toBe('block');
        expect(pressKindOf(onBackground, true)).toBe('background');
        expect(pressKindOf(onBackground, false)).toBe('other');
        expect(pressKindOf(inMenu, true)).toBe('other'); // its delete, undo and redo items are not the background: blocked
        expect(pressKindOf(null, true)).toBe('other');
    });

    test('a view control is a zoom control or the clean-up item of the context menu, and nothing else', () => {
        const target = selectors => ({closest: selector => (selectors.includes(selector) ? {textContent: ' Clean up Blocks '} : null)});
        expect(isViewControl(target(['.blocklyZoom']), 'Clean up Blocks')).toBe(true);
        const item = ({closest: selector => (selector === '.blocklyContextMenu .goog-menuitem' ? {textContent: ' Clean up Blocks '} : null)});
        expect(isViewControl(item, 'Clean up Blocks')).toBe(true);
        const other = ({closest: selector => (selector === '.blocklyContextMenu .goog-menuitem' ? {textContent: 'Delete 3 Blocks'} : null)});
        expect(isViewControl(other, 'Clean up Blocks')).toBe(false); // undo, redo, delete of the same menu stay stopped
        expect(isViewControl(item, null)).toBe(false); // the editor does not know the word: nothing passes
        expect(isViewControl(target(['[data-guide="tidy-blocks"]']), null)).toBe(true); // the menu bar button
        expect(isViewControl(target([]), 'Clean up Blocks')).toBe(false);
        expect(isViewControl(null, 'Clean up Blocks')).toBe(false);
    });

    test('every pick case is what the pick gives', () => {
        expect(DRAG_THRESHOLD_PX).toBe(contract.pick.maxMovePx);
        expect(contract.pick.told).toBe('on release');
        for (const one of contract.pickCases) {
            const down = one.down && {id: one.down};
            const up = one.up && {id: one.up};
            const press = down && pressOn(down, {x: 100, y: 100});
            // blocks are told apart by identity: the same object when the file says the same block
            const upBlock = up && (one.up === one.down ? down : up);
            expect([one.name, isPick(press, upBlock, {x: 100 + one.movedPx, y: 100})]).toEqual([one.name, one.picked]);
        }
    });
});

// pickUiCases: a press and a release walked through the pick-ui step (ui-names.js), the editor says a fact only
describe('freeze contract: pick-ui cases', () => {
    const ctx = {selectorOf: name => '#' + name, tabOpen: () => true, onSprite: el => Boolean(el && el.sprite)};
    const elementOf = name => {
        if (name === null) return null;
        if (name === 'sprite') return {sprite: true, matches: css => css === '#stage'};
        if (name === 'block') return {matches: () => false}; // a block has no button name; `category` is the real element of ui-names.js (nameOfElement finds it by its selector), so the row tests what the editor does
        return {matches: css => css === '#' + name};
    };
    test('every row is what the pick-ui step tells', () => {
        expect(contract.pickUiCases.length).toBeGreaterThanOrEqual(10);
        expect(contract.pickUi.maxMovePx).toBe(DRAG_THRESHOLD_PX);
        for (const one of contract.pickUiCases) {
            const down = uiPickStep(null, 'press', elementOf(one.down), {x: 0, y: 0}, ctx);
            const up = uiPickStep(down.press, 'release', elementOf(one.up), {x: one.movedPx, y: 0}, ctx);
            expect([one.name, up.tell]).toEqual([one.name, one.tells]);
            expect([one.name, down.tell]).toEqual([one.name, null]);
            expect([one.name, up.notButton]).toEqual([one.name, one.notButton]);
        }
    });
});

// the one reading of the contract's way in (reachedBy) and way out (leftBy): returns the problems found, [] when every asked name can be reached and every window can be left.
// Recursive, and a cycle is no way (a name reached only through itself is not reachable).
const wayProblems = pickUi => {
    const {names, always, reachedBy, leftBy, neverAsked} = pickUi;
    const navigation = [...new Set([...Object.values(reachedBy).flat(), 'window-close'])]; // the openers and the closer: the contract keeps no question-blind list (decision 0221)
    const problems = [];
    const reachable = (name, seen = []) => always.includes(name) || (!seen.includes(name) && (reachedBy[name] || []).some(opener => navigation.includes(opener) && reachable(opener, [...seen, name])));
    for (const name of [...names, ...navigation]) if (!reachable(name)) problems.push(`${name}: no way to it by the openers alone`);
    const openers = reachedBy['window-close'] || [];
    for (const name of Object.keys(reachedBy)) {
        if (name === 'window-close' || !(reachedBy[name] || []).some(one => openers.includes(one))) continue;
        const closers = leftBy[name] || [];
        if (!closers.some(closer => navigation.includes(closer) && neverAsked.includes(closer) && !names.includes(closer) && reachable(closer))) problems.push(`${name}: a window with no way back`);
    }
    return problems;
};

describe('freeze contract: every asked name is reachable through the openers of pickUi.reachedBy alone, and every window can be left', () => {
    test('the file has no way in missing and no window without a way back', () => {
        expect(wayProblems(contract.pickUi)).toEqual([]);
        for (const name of ASKED_UI) expect(contract.pickUi.names).toContain(name);
        expect(contract.pickUi.names).not.toContain('variable-kept');
    });
    test('a cycle is no way in, a window without a closer is a problem (the checker is not vacuous)', () => {
        const cyc = {...contract.pickUi, always: [], reachedBy: {...contract.pickUi.reachedBy, 'make-variable': ['category'], category: ['make-variable']}};
        expect(wayProblems(cyc).length).toBeGreaterThan(0);
        expect(wayProblems({...contract.pickUi, leftBy: {}}).some(one => /no way back/.test(one))).toBe(true);
        expect(wayProblems({...contract.pickUi, leftBy: {...contract.pickUi.leftBy, 'library-search': ['code-tab']}}).some(one => /no way back/.test(one))).toBe(true);
    });
});

describe('freeze contract: the names', () => {
    test('every name this editor asks is a name of the contract, and the editor says no screen fact (no ui-pressable)', () => {
        for (const name of ASKED_UI) expect(contract.pickUi.names).toContain(name);
        expect(contract.pickUi.pressableMessage).toBeUndefined();
    });
});
