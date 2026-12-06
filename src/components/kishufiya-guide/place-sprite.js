// The platform's 'place-sprite' {session, sprite, spriteKey?, x, y} (platform SPEC-editor-base section 3.9): a drop the lesson counted is moved to the lesson's
// exact place. The editor only does it: which drops count and when to ask is the page's (conductor). The sprite is found by its name (a Scratch sprite's name
// is its own); x and y are the stage numbers the project reports. A message that does not name a sprite or has no numbers does nothing.
const numbered = value => typeof value === 'number' && Number.isFinite(value);

// -> {sprite, x, y} or null
export const readPlaceSprite = msg => {
    if (!msg || typeof msg.sprite !== 'string' || msg.sprite === '' || !numbered(msg.x) || !numbered(msg.y)) return null;
    return {sprite: msg.sprite, x: msg.x, y: msg.y};
};

// Moves the sprite of `vm` and tells the editor it changed (the page hears the project as after any drag). -> true when a sprite was moved
export const placeSprite = (vm, msg) => {
    const at = readPlaceSprite(msg);
    const target = at && vm && vm.runtime.getSpriteTargetByName(at.sprite);
    if (!target) return false;
    target.setXY(at.x, at.y);
    if (typeof vm.runtime.requestTargetsUpdate === 'function') vm.runtime.requestTargetsUpdate(target);
    if (typeof vm.runtime.emitProjectChanged === 'function') vm.runtime.emitProjectChanged();
    return true;
};
