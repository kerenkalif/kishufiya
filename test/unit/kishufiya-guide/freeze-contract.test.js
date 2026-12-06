// The freeze contract (platform SPEC-editor-base section 3.2): which input the editor stops while the base has frozen it, which stays open
// in a question, and when a pick is told. The cases are src/components/kishufiya-guide/freeze-contract.cases.json: the same file, byte for
// byte, in the platform and in kishufonet. The editor's gate and pick read their lists from it and are run here against every case.
//   npx jest test/unit/kishufiya-guide/freeze-contract
import {readFileSync} from 'fs';
import {createHash} from 'crypto';
import {join} from 'path';
import {FROZEN_EVENTS, blockedInFreeze, lockCueAt, pressKindOf} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {isPick, pressOn} from '../../../src/components/kishufiya-guide/pick-press.js';
import {DRAG_THRESHOLD_PX} from '../../../src/components/kishufiya-guide/child-hand.js';

const file = join(__dirname, '../../../src/components/kishufiya-guide/freeze-contract.cases.json');
const contract = JSON.parse(readFileSync(file, 'utf8'));

const HOLE = {x: 200, y: 200};
const OUTSIDE = {x: 700, y: 50};
const HOLES = [{left: 100, top: 100, right: 400, bottom: 400}];

// the platform's expected hash of the shared file (platform src/lib/lesson/conductor/freeze-contract.test.ts holds the same string)
const FREEZE_CASES_SHA256 = '16c4d4f46f271debf92144d61639385d628655bc79515ae2eaf4778928e97a33';

describe('freeze contract', () => {
    test('this copy of the cases file is the platform\'s (sha256 of its LF bytes)', () => {
        const sha = createHash('sha256').update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
        expect(sha).toBe(FREEZE_CASES_SHA256);
    });

    test('the gate stops the events the file lists, no other list exists', () => {
        expect([...FROZEN_EVENTS]).toEqual(contract.frozen);
        const source = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/freeze-gate.js'), 'utf8');
        expect(source).toMatch(/from '\.\/freeze-contract\.cases\.json'/);
        expect(source).not.toMatch(/'pointerdown'|'wheel'|'keydown'/); // no event named in the gate: they all come from the file
    });

    test('every case is what the gate gives', () => {
        expect(contract.cases.length).toBeGreaterThanOrEqual(15);
        for (const one of contract.cases) {
            const frozen = one.freeze === 'off' ? null : {spotlight: one.freeze === 'question'};
            const where = {point: one.where === 'hole' ? HOLE : OUTSIDE, holes: HOLES, inNotOpen: false, panning: one.pressOn === 'background'};
            expect([one.name, blockedInFreeze(frozen, one.event, where)]).toEqual([one.name, one.blocked]);
        }
    });

    test('every lock cue case is what the gate gives, and the veil and the cue are drawn as the file says', () => {
        expect(contract.lockCueCases.length).toBeGreaterThanOrEqual(8);
        for (const one of contract.lockCueCases) {
            const frozen = one.freeze === 'off' ? null : {spotlight: one.freeze === 'question'};
            const where = {point: one.where === 'hole' ? HOLE : OUTSIDE, holes: HOLES, inNotOpen: false, panning: false};
            expect([one.name, lockCueAt(frozen, one.event, where)]).toEqual([one.name, one.cue]);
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
        const source = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/freeze-gate.js'), 'utf8');
        expect(source).toContain('new Set(contract.panEvents)');
        const onBlock = {closest: selector => (selector === '.blocklyDraggable' ? {} : null)};
        const onBackground = {closest: () => null};
        expect(pressKindOf(onBlock, true)).toBe('block');
        expect(pressKindOf(onBackground, true)).toBe('background');
        expect(pressKindOf(onBackground, false)).toBe('other');
        expect(pressKindOf(null, true)).toBe('other');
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
