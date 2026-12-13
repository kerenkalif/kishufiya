// SNAP-ONLY-TARGET (platform decision 0154, SPEC-editor-base 3.12). When a guide says `snapOnly: true`, the block the guide marks
// connects only so that it hangs exactly where the guide's drop is; any other connection of it is refused, and the block lies
// where it was released. The rule is judged by the RESULT (what the dragged top block would hang on), never by which two
// connections meet, so a wrap and an insert-before that end in the right place pass. The cases are snap-only.cases.json: the same
// file, byte for byte, in the platform and in kishufonet. This file only compares: it knows no level and no step, and the block and
// the place come from the guide's own resolver (targets.js resolve).
//   lockOf(guide, drop)       -> null | {anchor, where}
//   isLocked(guide, dragged)  -> boolean
//   refuses(lock, attempt)    -> boolean
//   hangAfter(local, candidate) -> null | {anchor, where}   (this editor's own reading of scratch-blocks connections)
// where: next | substack | substack2 | input:NAME

// said on 'editor-ready' and 'engine-welcome' next to the shared caps and RESTORE_CAPS (restore.js). An extra cap outside the
// shared session contract: a page that never hears it is never sent `snapOnly`.
export const SNAP_ONLY_CAPS = Object.freeze(['snap-only']);

// `installed`: the veto is really in place (guide.js snapOnlyInstalled). A cap said without the veto would send the page a lock this
// editor never enforces, and the page would say "refused" about nothing.
// The cap is said only when the veto AND the drag watch (guide.js watchDrags, which reads the lock at each drag start) are both installed:
// a fact for each, the cap is their conjunction.
export const bothInstalled = (vetoInstalled, dragsInstalled) => vetoInstalled === true && dragsInstalled === true;
export const snapOnlyCaps = installed => (installed ? SNAP_ONLY_CAPS : []);

export const withSnapOnlyCap = (message, installed = true) => {
    if (!installed || !message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...SNAP_ONLY_CAPS.filter(cap => !message.caps.includes(cap))]};
};

// the guide says snapOnly AND the editor resolved the guide's drop to a block: that block and the place at it
export const lockOf = (guide, drop) => {
    if (!guide || guide.snapOnly !== true || !drop || !drop.anchor || !drop.where) return null;
    return {anchor: drop.anchor, where: drop.where};
};

// palette form: a block of the guide's kind taken from the palette; code form: the guide's own block
export const isLocked = (guide, dragged) => {
    if (!guide || !dragged) return false;
    if (typeof guide.blockId === 'string') return !dragged.fromPalette && dragged.id === guide.blockId;
    if (guide.block) return Boolean(dragged.fromPalette) && dragged.kind === guide.block;
    return false;
};

export const refuses = (lock, attempt) => Boolean(lock) && Boolean(attempt) && attempt.locked === true &&
    !(attempt.hang && attempt.hang.anchor === lock.anchor && attempt.hang.where === lock.where);

// ---- hangAfter: scratch-blocks' connections to the plain hang ----
// scratch-blocks connection types
const INPUT_VALUE = 1;
const OUTPUT_VALUE = 2;
const NEXT_STATEMENT = 3;
const PREVIOUS_STATEMENT = 4;
const STATEMENT_WHERE = {SUBSTACK: 'substack', SUBSTACK2: 'substack2'};

const isMarker = block => Boolean(block && block.isInsertionMarker && block.isInsertionMarker());

// the place a connection offers to what hangs on it: 'next' (a block's next connection), a mouth, or an input
const whereOf = connection => {
    const block = connection.sourceBlock_;
    if (!block) return null;
    if (block.nextConnection === connection) return 'next';
    const input = (block.inputList || []).find(i => i.connection === connection);
    if (!input) return null;
    return connection.type === NEXT_STATEMENT ? (STATEMENT_WHERE[input.name] || 'substack') : `input:${input.name}`;
};

// what a connection's own block hangs on now, as {anchor, where}: the connection it hangs from, passing through an insertion
// marker (the drag's preview is not a block of the code). null: it heads a script (or hangs on nothing)
const hangsOn = connection => {
    let from = connection;
    for (let guard = 0; from && guard < 50; guard++) {
        const parentEnd = from.targetConnection;
        if (!parentEnd) return null;
        const parent = parentEnd.sourceBlock_;
        if (!isMarker(parent)) {
            const where = whereOf(parentEnd);
            return parent && where ? {anchor: parent.id, where} : null;
        }
        from = parent.previousConnection || parent.outputConnection;
    }
    return null;
};

// What the dragged TOP block would hang on if `local` (a connection of the dragged stack) met `candidate`:
//  - the top block's own previous / output connection meets a place (a next connection, a mouth, an input): that place;
//  - the stack's end (its last next connection) or a C-block's first mouth meets a block's previous connection (an insert before
//    it, a wrap around it): the stack takes that block's place, so what that block hangs on now.
export const hangAfter = (local, candidate) => {
    if (!local || !candidate) return null;
    if (candidate.type === PREVIOUS_STATEMENT || (candidate.type === OUTPUT_VALUE && local.type === INPUT_VALUE)) {
        return hangsOn(candidate);
    }
    const where = whereOf(candidate);
    const block = candidate.sourceBlock_;
    return block && where ? {anchor: block.id, where} : null;
};

// ---- the veto, held for one drag ----
// drag: {top, guide: {snapOnly, block | blockId}, lock, guideId, dragged: {kind, id, fromPalette}, vetoed}
export const startDrag = (top, guide, lock, fromPalette, guideId) => {
    if (!top || !lock) return null;
    return {
        top,
        lock,
        guideId,
        guide,
        dragged: {kind: top.type, id: top.id, fromPalette: Boolean(fromPalette)},
        vetoed: false
    };
};

// One question of the wrapped isConnectionAllowed: should this connection be refused (the original allowed it)? `stillGuide`: the
// guide this lock was made for is still the editor's guide (a cleared guide, a new one or a new session: no lock).
export const vetoes = (drag, local, candidate, stillGuide) => {
    if (!drag || !stillGuide || !local || !local.sourceBlock_ || drag.top.disposed) return false;
    if (local.sourceBlock_.getRootBlock() !== drag.top) return false;
    const locked = isLocked(drag.guide, drag.dragged);
    if (!refuses(drag.lock, {locked, hang: hangAfter(local, candidate)})) return false;
    drag.vetoed = true;
    return true;
};

// The drag ended: it was refused iff the last connection search noted a veto and the top block ended on nothing, still in the code (a
// block thrown away on the palette is gone, not refused: it says nothing)
const stillInCode = top => {
    if (top.disposed) return false;
    const ws = top.workspace;
    return !(ws && typeof ws.getBlockById === 'function') || Boolean(ws.getBlockById(top.id));
};
export const refusedAtEnd = drag => Boolean(drag) && drag.vetoed === true && !drag.top.getParent() && stillInCode(drag.top);
