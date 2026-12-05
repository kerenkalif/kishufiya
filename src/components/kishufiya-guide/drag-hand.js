// The drag in progress in the code area (a block carried from the palette or out of a stack, or the code scrolled by a drag), seen
// from the guide: what freeze-gate.js's endDragForFreeze asks. Blockly keeps it as the workspace's current gesture (a block taken from
// the palette: the palette's own). Taking the block back is Blockly's own undo of that drag, which also removes a block that was
// just made from the palette and puts a block taken from a stack where it was.

const gestureOf = ws => {
    const flyout = ws && ws.getFlyout && ws.getFlyout();
    const flyoutWs = flyout && flyout.getWorkspace && flyout.getWorkspace();
    for (const w of [ws, flyoutWs]) {
        const gesture = w && w.currentGesture_;
        if (gesture && gesture.isDragging && gesture.isDragging()) return gesture;
    }
    return null;
};

// A sprite on the stage, a sprite or a costume or a sound tile in a list: each is dragged by its own listeners on the document and the
// window (stage.jsx, drag-recognizer.js, the drag state in redux asset-drag), which the gate keeps from ever seeing the lift. The put-back
// is that lift, sent by us from far outside the editor: the stage ends the drag without moving the sprite (a drop outside the stage
// leaves it where it stood), a list ends it with no drop place (no reorder), and no drop area takes the move (the first move takes the
// drag off every area, then the lift ends it). It is sent before the gate is on, and the hand is let go of: the gate keeps the real lift.
const FAR = -100000;
const sendLift = (doc, make) => {
    for (const type of ['mousemove', 'mouseup']) {
        doc.dispatchEvent(make(type, {bubbles: true, cancelable: true, clientX: FAR, clientY: FAR}));
    }
};

// → {inHand(), putBack()} for the workspace `getWorkspace()` gives now; `surface`: {held(): a sprite or a tile is being dragged,
// release(): the busy hand let go of}; `doc`/`make` are the page's document and the way it makes a mouse event
export const dragHand = (getWorkspace, surface = null, doc = typeof document === 'undefined' ? null : document,
    make = (type, init) => new MouseEvent(type, init)) => ({
    inHand: () => Boolean(gestureOf(getWorkspace())) || Boolean(surface && surface.held()),
    putBack: () => {
        const ws = getWorkspace();
        const gesture = gestureOf(ws);
        if (!gesture) {
            if (surface && surface.held() && doc) {
                sendLift(doc, make);
                surface.release();
            }
            return;
        }
        const block = Boolean(gesture.isDraggingBlock_);
        // a block let go outside the editor window undoes itself (Blockly's endBlockDrag): a second undo would take back more
        const undoesItself = block && gesture.blockDragger_ && gesture.blockDragger_.wasOutside_;
        gesture.cancel();
        if (block && !undoesItself) ws.undo(false);
    }
});
