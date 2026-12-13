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

// Is this block dragger the palette's (a new block, made from a drawer)? The gesture that owns it says so (snap-only.js asks).
export const isPaletteDragger = (ws, dragger) => gesturesOf(ws).some(g => g.blockDragger_ === dragger && Boolean(g.flyout_));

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

// the connection kind a connection of the block meets: input <-> output, next <-> previous (scratch-blocks types 1, 2, 3, 4)
const OPPOSITE_TYPE = {1: 2, 2: 1, 3: 4, 4: 3};

// A drag whose start was not seen (no pointer move came between the press and the first move of the drag): Blockly kept it. The drag
// was made with startXY_, the block's place in the code before it was cut out (block_dragger.js constructor, written before startBlockDrag
// unplugs), and the block it hung on now has a free connection at exactly that place: the start is read from those two. A block made
// from the palette is the flyout's gesture.
const startOfDragged = (gesture, block) => {
    if (gesture.flyout_ || (block.workspace && block.workspace.isFlyout)) return {palette: true};
    const dragger = gesture.blockDragger_;
    const xy = dragger && dragger.startXY_ ? {x: dragger.startXY_.x, y: dragger.startXY_.y} : null;
    if (!xy) return null;
    const own = block.previousConnection || block.outputConnection;
    const list = own && block.workspace && block.workspace.connectionDBList && block.workspace.connectionDBList[OPPOSITE_TYPE[own.type]];
    const slot = list && list.connections_.find(c => !c.targetConnection && c.sourceBlock_ !== block &&
        Math.abs(c.x_ - xy.x) <= 1 && Math.abs(c.y_ - xy.y) <= 1);
    return {slot: slot || null, xy};
};

// The block is where the drag found it: on its connection, or loose at its place. Through the block's own calls (connect, unplug, moveBy).
const settle = (block, origin) => {
    if (!alive(block)) return;
    if (block.workspace.isFlyout) return; // a drawer's template is never disposed or moved: it is the palette's own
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
        const block = gesture.isDraggingBlock_ ? gesture.targetBlock_ : null;
        const origin = origins.get(gesture) || (block && startOfDragged(gesture, block));
        if (block && origin) endWhereItBegan(gesture);
        else gesture.cancel(); // a scroll of the code (no block), or a block drag Blockly holds no start of: it ends where it is, nothing undone
        if (block && origin) settle(block, origin);
    }
});
