// A library item carries `key` = the library id (the platform's library.ts uses it for the tile). A sprite's `key` in
// the game is its own stable id, minted by the VM (sprite-ids plan U1). So the item is stripped of `key` (and of any key
// on its costumes) before it goes to vm.addSprite: the library id is the same for every copy, and a copy must not share it.
// The VM also refuses a key that is not of its own shape (scratch-vm src/util/ids.js); this is the other half.
export const spriteFileOfLibraryItem = item => {
    const copy = Object.assign({}, item);
    delete copy.key;
    if (Array.isArray(copy.costumes)) {
        copy.costumes = copy.costumes.map(c => {
            const costume = Object.assign({}, c);
            delete costume.key;
            return costume;
        });
    }
    return JSON.stringify(copy);
};
