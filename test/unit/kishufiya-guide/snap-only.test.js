// SNAP-ONLY-TARGET (platform decision 0154): a guide that says snapOnly lets its block connect only where the guide's drop is. The
// shared cases are src/components/kishufiya-guide/snap-only.cases.json (the same file, byte for byte, in the platform and in kishufonet).
// scratch-blocks itself is not loaded here: its connections are stand-ins with the fields snap-only.js reads (type, sourceBlock_,
// targetConnection, the block's inputList and nextConnection), and the closest-connection search is the one of connection_db.js
// searchForClosest written as a loop over the candidates the original isConnectionAllowed let through.
//   npx jest test/unit/kishufiya-guide/snap-only
import {readFileSync} from 'fs';
import {createHash} from 'crypto';
import {join} from 'path';
import {
    SNAP_ONLY_CAPS, snapOnlyCaps, bothInstalled, withSnapOnlyCap, lockOf, isLocked, refuses, hangAfter, startDrag, vetoes, refusedAtEnd
} from '../../../src/components/kishufiya-guide/snap-only.js';

const file = join(__dirname, '../../../src/components/kishufiya-guide/snap-only.cases.json');
const cases = JSON.parse(readFileSync(file, 'utf8'));
// the platform's expected hash of the shared file (platform conductor/snap-only-cases.test.ts holds the same string)
const SNAP_ONLY_CASES_SHA256 = 'fa23e7da5fbb4a906828d1d954039eb923ce00b85bfade3b873942ee39003c50';

describe('the shared cases', () => {
    test('this copy of the cases file is the platform\'s (sha256 of its LF bytes)', () => {
        const raw = readFileSync(file, 'utf8');
        expect(raw).not.toContain('\r');
        expect(createHash('sha256').update(raw).digest('hex')).toBe(SNAP_ONLY_CASES_SHA256);
    });
    test.each(cases.lockOf.map(c => [c.name, c]))('lockOf: %s', (name, c) => {
        expect(lockOf(c.guide, c.drop)).toEqual(c.lock);
    });
    test.each(cases.isLocked.map(c => [c.name, c]))('isLocked: %s', (name, c) => {
        expect(isLocked(c.guide, c.dragged)).toBe(c.locked);
    });
    test.each(cases.refuses.map(c => [c.name, c]))('refuses: %s', (name, c) => {
        expect(refuses(c.lock, c.attempt)).toBe(c.refused);
    });
});

// ---- stand-in scratch-blocks ----
const INPUT_VALUE = 1;
const OUTPUT_VALUE = 2;
const NEXT_STATEMENT = 3;
const PREVIOUS_STATEMENT = 4;
const link = (a, b) => { a.targetConnection = b; b.targetConnection = a; };
const conn = (block, type) => ({type, sourceBlock_: block, targetConnection: null});
// a block: a previous connection, a next connection, and mouths / inputs by name
const mk = (id, {marker = false, c = false, ifElse = false, inputs = [], noPrev = false, noNext = false} = {}) => {
    const b = {id, type: `op_${id}`, inputList: [], isInsertionMarker: () => marker, parent: null};
    b.getParent = () => b.parent;
    b.getRootBlock = () => (b.parent ? b.parent.getRootBlock() : b);
    b.previousConnection = noPrev ? null : conn(b, PREVIOUS_STATEMENT);
    b.nextConnection = noNext ? null : conn(b, NEXT_STATEMENT);
    b.outputConnection = null;
    const mouths = c ? ['SUBSTACK'] : ifElse ? ['SUBSTACK', 'SUBSTACK2'] : [];
    mouths.forEach(name => b.inputList.push({name, connection: conn(b, NEXT_STATEMENT)}));
    inputs.forEach(name => b.inputList.push({name, connection: conn(b, INPUT_VALUE)}));
    return b;
};
const mouth = (b, name) => b.inputList.find(i => i.name === name).connection;
// child hangs on a parent's connection `at`
const hang = (child, at) => { link(child.previousConnection, at); child.parent = at.sourceBlock_; };

// a script: hat -> a -> b, plus a repeat r with c inside it, and an if-else
const hat = mk('hat', {noPrev: true});
const a = mk('a');
const b = mk('b');
const r = mk('r', {c: true});
const inner = mk('inner');
const e = mk('e', {ifElse: true});
hang(a, hat.nextConnection);
hang(b, a.nextConnection);
hang(r, b.nextConnection);
hang(inner, mouth(r, 'SUBSTACK'));
hang(e, r.nextConnection);

describe('hangAfter: what the dragged top block would hang on', () => {
    test('its previous connection meets a next connection: that block, next', () => {
        const mine = mk('m');
        expect(hangAfter(mine.previousConnection, a.nextConnection)).toEqual({anchor: 'a', where: 'next'});
    });
    test('its previous connection meets a mouth: substack, substack2', () => {
        const mine = mk('m');
        expect(hangAfter(mine.previousConnection, mouth(r, 'SUBSTACK'))).toEqual({anchor: 'r', where: 'substack'});
        expect(hangAfter(mine.previousConnection, mouth(e, 'SUBSTACK2'))).toEqual({anchor: 'e', where: 'substack2'});
    });
    test('an output meets an input: input:NAME', () => {
        const rep = mk('rep');
        rep.outputConnection = conn(rep, OUTPUT_VALUE);
        const host = mk('host', {inputs: ['NUM']});
        expect(hangAfter(rep.outputConnection, host.inputList[0].connection)).toEqual({anchor: 'host', where: 'input:NUM'});
    });
    test('the end of the dragged stack meets the previous connection of a block: what that block hangs on now (an insert before)', () => {
        const mine = mk('m');
        expect(hangAfter(mine.nextConnection, b.previousConnection)).toEqual({anchor: 'a', where: 'next'});
        expect(hangAfter(mine.nextConnection, inner.previousConnection)).toEqual({anchor: 'r', where: 'substack'});
    });
    test('a wrap: the mouth of a dragged C-block meets the previous connection of a block: that block\'s place', () => {
        const wrap = mk('w', {c: true});
        expect(hangAfter(mouth(wrap, 'SUBSTACK'), b.previousConnection)).toEqual({anchor: 'a', where: 'next'});
    });
    test('a block that heads a script: it hangs on nothing', () => {
        const mine = mk('m');
        expect(hangAfter(mine.nextConnection, hat.previousConnection || conn(hat, PREVIOUS_STATEMENT))).toBeNull();
    });
    test('an insertion marker in between is not a block of the code: what the marker hangs on is read', () => {
        const mark = mk('mark', {marker: true});
        const x = mk('x');
        const y = mk('y');
        hang(x, mouth(e, 'SUBSTACK'));
        // x -> marker -> y: y hangs on the marker's next, the marker hangs on x's next
        hang(mark, x.nextConnection);
        hang(y, mark.nextConnection);
        const mine = mk('m');
        expect(hangAfter(mine.nextConnection, y.previousConnection)).toEqual({anchor: 'x', where: 'next'});
    });
});

// ---- the search: what connection_db.js searchForClosest + the original isConnectionAllowed + the wrap do ----
// `allowedByScratch`: the candidates the original rule lets through, nearest first. The first one the veto lets through is connected.
const search = (drag, local, candidates, still = true) => {
    if (drag) drag.vetoed = false; // dragBlock's reset, at each move
    for (const candidate of candidates) {
        if (vetoes(drag, local, candidate, still)) continue;
        return candidate;
    }
    return null;
};
const guideOf = (more = {}) => ({snapOnly: true, block: 'op_m', ...more});
const dragOf = (top, lock = {anchor: 'a', where: 'next'}, fromPalette = true) => startDrag(top, guideOf(), lock, fromPalette, 'g1');

describe('the veto', () => {
    test('a refused block is never connected: no parent, it stands where it was released', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        const got = search(drag, mine.previousConnection, [b.nextConnection, mouth(r, 'SUBSTACK')]);
        expect(got).toBeNull();
        expect(mine.getParent()).toBeNull();
        expect(mine.previousConnection.targetConnection).toBeNull();
        expect(refusedAtEnd(drag)).toBe(true);
    });
    test('the place the guide outlines is never refused: next, substack, substack2, input, a wrap around a stack', () => {
        const lockOn = (anchor, where) => ({anchor, where});
        const mine = mk('m');
        expect(search(dragOf(mine, lockOn('a', 'next')), mine.previousConnection, [a.nextConnection])).toBe(a.nextConnection);
        expect(search(dragOf(mine, lockOn('r', 'substack')), mine.previousConnection, [mouth(r, 'SUBSTACK')])).toBe(mouth(r, 'SUBSTACK'));
        expect(search(dragOf(mine, lockOn('e', 'substack2')), mine.previousConnection, [mouth(e, 'SUBSTACK2')])).toBe(mouth(e, 'SUBSTACK2'));
        const rep = mk('rep');
        rep.outputConnection = conn(rep, OUTPUT_VALUE);
        const host = mk('host', {inputs: ['NUM']});
        expect(search(dragOf(rep, lockOn('host', 'input:NUM')), rep.outputConnection, [host.inputList[0].connection]))
            .toBe(host.inputList[0].connection);
        const wrap = mk('m', {c: true});
        // wrapping around b ends hanging where b hung: after a
        expect(search(dragOf(wrap, lockOn('a', 'next')), mouth(wrap, 'SUBSTACK'), [b.previousConnection])).toBe(b.previousConnection);
        // an insert before b is the same place
        const ins = mk('m');
        expect(search(dragOf(ins, lockOn('a', 'next')), ins.nextConnection, [b.previousConnection])).toBe(b.previousConnection);
        // ...and an insert before a block that hangs elsewhere is refused
        expect(search(dragOf(ins, lockOn('a', 'next')), ins.nextConnection, [inner.previousConnection])).toBeNull();
    });
    test('a wrong candidate nearer than the right one is skipped: the right one connects and nothing is told refused', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        expect(search(drag, mine.previousConnection, [b.nextConnection, a.nextConnection])).toBe(a.nextConnection);
        mine.parent = a; // connected
        expect(refusedAtEnd(drag)).toBe(false);
    });
    test('another block is never refused', () => {
        const other = mk('other');
        const drag = dragOf(other); // the guide marks op_m, from the palette
        expect(search(drag, other.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
        expect(drag.vetoed).toBe(false);
        // a block of the same kind that did not come from the palette is no palette block
        const mine = mk('m');
        const fromCode = dragOf(mine, undefined, false);
        expect(search(fromCode, mine.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
    });
    test('the code form locks the guide\'s own block only', () => {
        const mine = mk('m');
        const code = startDrag(mine, {snapOnly: true, blockId: 'm'}, {anchor: 'a', where: 'next'}, false, 'g1');
        expect(search(code, mine.previousConnection, [b.nextConnection])).toBeNull();
        const twin = mk('twin');
        const twinDrag = startDrag(twin, {snapOnly: true, blockId: 'm'}, {anchor: 'a', where: 'next'}, false, 'g1');
        expect(search(twinDrag, twin.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
    });
    test('no guide, a guide without snapOnly, a guide with no resolved drop: nothing is refused', () => {
        const mine = mk('m');
        expect(startDrag(mine, guideOf(), null, true, 'g1')).toBeNull();
        expect(search(null, mine.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
        expect(lockOf({block: 'op_m'}, {anchor: 'a', where: 'next'})).toBeNull();
        expect(lockOf({snapOnly: true, block: 'op_m'}, null)).toBeNull();
    });
    test('guide-clear, a new guide and a new session drop the lock: the guide of the lock is not the guide now', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        expect(search(drag, mine.previousConnection, [b.nextConnection], false)).toBe(b.nextConnection);
        expect(drag.vetoed).toBe(false);
    });
    test('the stack\'s other blocks are not the dragged top: only a connection of the dragged stack is asked', () => {
        const mine = mk('m');
        const elsewhere = mk('elsewhere');
        const drag = dragOf(mine);
        expect(search(drag, elsewhere.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
    });
    test('block-drag off says refused only when a connection was refused at the release', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        // an earlier move was refused, the release was not (nothing near): not refused
        search(drag, mine.previousConnection, [b.nextConnection]);
        expect(drag.vetoed).toBe(true);
        search(drag, mine.previousConnection, []);
        expect(refusedAtEnd(drag)).toBe(false);
        // the release was refused and the block lies loose: refused
        search(drag, mine.previousConnection, [b.nextConnection]);
        expect(refusedAtEnd(drag)).toBe(true);
        // a veto but the block ended connected (a right place was found): not refused
        mine.parent = a;
        expect(refusedAtEnd(drag)).toBe(false);
        expect(refusedAtEnd(null)).toBe(false);
    });
});

describe('the end of a drag', () => {
    test('a block thrown away on the palette (gone from the workspace) is not "refused"', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        search(drag, mine.previousConnection, [b.nextConnection]);
        expect(drag.vetoed).toBe(true);
        mine.workspace = {getBlockById: () => null};
        expect(refusedAtEnd(drag)).toBe(false);
        mine.workspace = {getBlockById: id => (id === mine.id ? mine : null)};
        expect(refusedAtEnd(drag)).toBe(true);
        mine.disposed = true;
        expect(refusedAtEnd(drag)).toBe(false);
    });
    test('a disposed block of an old drag vetoes nothing', () => {
        const mine = mk('m');
        const drag = dragOf(mine);
        mine.disposed = true;
        expect(search(drag, mine.previousConnection, [b.nextConnection])).toBe(b.nextConnection);
    });
});

describe('caps', () => {
    test('caps say snap-only, on the welcome, once, and on no other message', () => {
        expect(SNAP_ONLY_CAPS).toEqual(['snap-only']);
        const welcome = {type: 'engine-welcome', caps: ['session'], session: 1};
        expect(withSnapOnlyCap(welcome).caps).toEqual(['session', 'snap-only']);
        expect(withSnapOnlyCap(withSnapOnlyCap(welcome)).caps.filter(c => c === 'snap-only')).toHaveLength(1);
        expect(withSnapOnlyCap({type: 'other', caps: []})).toEqual({type: 'other', caps: []});
    });
    test('the cap is not said when the veto is not installed', () => {
        const welcome = {type: 'engine-welcome', caps: ['session'], session: 1};
        expect(withSnapOnlyCap(welcome, false)).toBe(welcome);
        expect(snapOnlyCaps(false)).toEqual([]);
        expect(snapOnlyCaps(true)).toEqual(['snap-only']);
    });
    test('the cap needs the veto AND the drag watch: the veto alone (watchDrags not installed) says no cap', () => {
        expect(snapOnlyCaps(bothInstalled(true, false))).toEqual([]);
        expect(snapOnlyCaps(bothInstalled(false, true))).toEqual([]);
        expect(snapOnlyCaps(bothInstalled(true, true))).toEqual(['snap-only']);
    });
    test('guide.js says the cap through bothInstalled, with the drag watch read from the dragger prototype', () => {
        const src = readFileSync(join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        expect(src).toMatch(/bothInstalled\(watchSnapOnly\(SB\), dragsWatched\(SB\)\)/);
        expect(src).toMatch(/SB\.BlockDragger\.prototype\.kishufiyaGuide/);
    });
});
