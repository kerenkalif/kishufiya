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

// → {inHand(), putBack()} for the workspace `getWorkspace()` gives now
export const dragHand = getWorkspace => ({
    inHand: () => Boolean(gestureOf(getWorkspace())),
    putBack: () => {
        const ws = getWorkspace();
        const gesture = gestureOf(ws);
        if (!gesture) return;
        const block = Boolean(gesture.isDraggingBlock_);
        // a block let go outside the editor window undoes itself (Blockly's endBlockDrag): a second undo would take back more
        const undoesItself = block && gesture.blockDragger_ && gesture.blockDragger_.wasOutside_;
        gesture.cancel();
        if (block && !undoesItself) ws.undo(false);
    }
});
