// The drag in progress, seen from the guide: what freeze-gate.js's endDragForFreeze asks. A freeze changes nothing in the game: a drag it
// cuts is taken back to what it started from, by the editor's own means, and never by replaying input (no synthetic mouse move or
// lift, no undo of "the last thing": the last thing may be the child's earlier action).
//   - a block (from the palette or out of a stack): what it started from is read when the gesture is first seen, before Blockly starts
//     the drag (rememberDrag); on a freeze the gesture ends where it began and the block is put back on that connection or at that place;
//   - a sprite on the stage, a sprite or costume or sound tile in a list: React state, taken back by the component (drag-surface.js).
// Blockly keeps the block drag as the workspace's current gesture (a block taken from the palette: the palette's own).

const gesturesOf = ws => {
    const flyout = ws && ws.getFlyout && ws.getFlyout();
    const flyoutWs = flyout && flyout.getWorkspace && flyout.getWorkspace();
    return [ws, flyoutWs].map(w => w && w.currentGesture_).filter(Boolean);
};

const gestureOf = ws => gesturesOf(ws).find(g => g.isDragging && g.isDragging()) || null;

// gesture -> what its block started from: {palette: true} (a new block, nothing to go back to) or {slot, xy}: the connection it hung
// from (null: a loose block) and its place
const origins = new WeakMap();

const originOf = block => {
    if (!block) return null;
    if (block.workspace && block.workspace.isFlyout) return {palette: true};
    const own = block.previousConnection || block.outputConnection;
    const xy = block.getRelativeToSurfaceXY ? block.getRelativeToSurfaceXY() : null;
    return {slot: (own && own.targetConnection) || null, xy: xy ? {x: xy.x, y: xy.y} : null};
};

// Called on every pointer move before the editor sees it (guide.js, while not frozen): the first time a gesture is seen with a block
// pressed and not yet dragged, its start is written down. Blockly starts the drag on a later move, once the pointer is far enough.
export const rememberDrag = getWorkspace => {
    for (const gesture of gesturesOf(getWorkspace())) {
        if (origins.has(gesture) || (gesture.isDragging && gesture.isDragging())) continue;
        const origin = originOf(gesture.targetBlock_);
        if (origin) origins.set(gesture, origin);
    }
};

const alive = block => Boolean(block && block.workspace);

// The block is where the drag found it: on its connection, or loose at its place. Through the block's own calls (connect, unplug, moveBy).
const settle = (block, origin) => {
    if (!alive(block)) return;
    if (origin.palette) {
        block.dispose(true);
        return;
    }
    const own = block.previousConnection || block.outputConnection;
    if (origin.slot) {
        if (!own || own.targetConnection === origin.slot) return;
        if (block.getParent()) block.unplug(false);
        origin.slot.connect(own);
        return;
    }
    if (block.getParent()) block.unplug(false);
    const at = origin.xy && block.getRelativeToSurfaceXY();
    if (at && (at.x !== origin.xy.x || at.y !== origin.xy.y)) block.moveBy(origin.xy.x - at.x, origin.xy.y - at.y);
};

// The gesture ends as if the pointer were let go where it was pressed (no distance moved: Blockly looks for a connection from the place
// the block started and finds its own, and nothing outside the editor window or over the palette's delete area unless it began there).
const endWhereItBegan = gesture => {
    if (gesture.mouseDownXY_) {
        gesture.currentDragDeltaXY_ = {x: 0, y: 0};
        gesture.mostRecentEvent_ = {clientX: gesture.mouseDownXY_.x, clientY: gesture.mouseDownXY_.y};
    }
    gesture.cancel();
};

// → {inHand(), putBack()} for the workspace `getWorkspace()` gives now. `surface`: {held(): a sprite or a tile is being dragged,
// putBack(): takes it back} (drag-surface.js)
export const dragHand = (getWorkspace, surface = null) => ({
    inHand: () => Boolean(gestureOf(getWorkspace())) || Boolean(surface && surface.held()),
    putBack: () => {
        const gesture = gestureOf(getWorkspace());
        if (!gesture) {
            if (surface && surface.held()) surface.putBack();
            return;
        }
        const origin = origins.get(gesture);
        const block = gesture.isDraggingBlock_ ? gesture.targetBlock_ : null;
        if (block && origin) endWhereItBegan(gesture);
        else gesture.cancel(); // a scroll of the code, or a start that was not seen: it ends where it is, nothing undone
        if (block && origin) settle(block, origin);
    }
});
