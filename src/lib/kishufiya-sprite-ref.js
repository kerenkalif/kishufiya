// How the editor names a sprite or a costume to the lesson page (sprite-ids plan 5(2), "Editor -> platform").
// One reference everywhere: {name, key}. The key is read from the thing itself (target.sprite.key, costume.key; minted
// by the vm, scratch-vm src/util/ids.js) and never made from a name here. An editor that says `ids: true` on
// 'editor-ready' puts a key in every reference; a reference built without `ids` is the name alone, as before.
// EDITOR_SAYS_IDS: this build can say them ('editor-ready' {ids: true}). They are said only to a page that asked (engine-hello
// {ids: true}, guide.js idsNow): a page that does not ask hears the old shapes exactly. `ids` below is a boolean, or a function
// giving it at the moment of telling (resolveIds).
export const EDITOR_SAYS_IDS = true;
export const resolveIds = ids => (typeof ids === 'function' ? Boolean(ids()) : Boolean(ids));

const usableKey = key => (typeof key === 'string' && key ? key : null);

// The key of a vm target (a sprite, a clone, the stage), or null: a clone shares its sprite's key.
export const spriteKeyOf = target => usableKey(target && target.sprite && target.sprite.key);

const nameOf = target => (target.getName ? target.getName() : target.sprite && target.sprite.name);

// A sprite as the lesson hears of it: `{name, key}` with `ids`, the name alone without. A sprite with no key (the vm
// always has one) is told by its name alone, so the page falls back to the name for it, never to a made-up key.
export const spriteRef = (target, ids = false) => {
    const name = nameOf(target);
    const key = ids ? spriteKeyOf(target) : null;
    return key ? {name, key} : name;
};

// A costume (an object of sprite.costumes) the same way.
export const costumeRef = (costume, ids = false) => {
    const key = ids ? usableKey(costume && costume.key) : null;
    return key ? {name: costume.name, key} : costume.name;
};

// Several sprites: a list of references.
export const spriteRefs = (targets, ids = false) => targets.map(target => spriteRef(target, ids));
