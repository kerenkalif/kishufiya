// The drags that live in the editor's own React state, not in Blockly: a sprite dragged on the stage (containers/stage.jsx) and a
// sprite, a costume or a sound tile dragged in a list (containers/sprite-selector-item.jsx). A freeze takes each back to what the
// drag started from by the component's own cancel, never by sending it a mouse lift: a lift sent through the page threw a sprite
// of a running game out of the stage (the non-editor drag style moves the sprite with every mouse move).
// Each component registers while it is mounted: {held(): is its drag in progress, putBack(): ends it as if it never began}.

// A place no drop area or list contains: the drag is told it is there before it ends, so no list finds a place to reorder to and no
// sprite tile is "over" a drop area (they decide a drop from where the drag last was).
export const OFF_PLACE = -100000;

const surfaces = new Set();

// → the function that takes it away again (componentWillUnmount)
export const registerDragSurface = surface => {
    surfaces.add(surface);
    return () => { surfaces.delete(surface); };
};

export const dragSurfaceHeld = () => [...surfaces].some(s => s.held());

// → true when some drag was put back
export const putDragSurfacesBack = () => {
    let any = false;
    for (const s of [...surfaces]) {
        if (!s.held()) continue;
        s.putBack();
        any = true;
    }
    return any;
};

// A sprite on the stage, taken back to where the drag found it: its place, whether it showed, and its layer (a drag brings the sprite to
// the front). `origin`: {x, y, visible, layer, drawableID} read when the drag began. The order is the editor's own end of a drag
// (position first, then the VM's stopDrag): the VM posts sprite info to the dragged target only until stopDrag.
// `layerGroup`: the renderer's name for the sprites' layer (scratch-vm StageLayering.SPRITE_LAYER).
export const putSpriteBack = (vm, dragId, origin, layerGroup) => {
    if (origin) {
        vm.postSpriteInfo({x: origin.x, y: origin.y, visible: origin.visible, force: true});
        const renderer = vm.renderer;
        if (renderer && typeof origin.layer === 'number') renderer.setDrawableOrder(origin.drawableID, origin.layer, layerGroup);
    }
    vm.stopDrag(dragId);
};

// A tile in a list, taken back: the drag is told it is off every place first (a list and a drop area judge by where the drag last was),
// then it ends. `onDrag`: the redux action of the drag state; `recognizer`: the tile's own DragRecognizer.
export const putTileBack = (onDrag, recognizer) => {
    recognizer.reset();
    onDrag({currentOffset: {x: OFF_PLACE, y: OFF_PLACE}});
    onDrag({img: null, currentOffset: null, dragging: false, dragType: null, index: null});
};
