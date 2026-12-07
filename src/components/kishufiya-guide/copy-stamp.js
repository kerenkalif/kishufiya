// "This sprite was made by duplicating that one" (platform plan f2-stamp, SPEC-editor-base: the copy stamp).
// The editor states one fact and the platform decides what it means: a duplicate carries, in its own target,
// `extensionStorage.kishufiya = {copyId, copiedFrom}` - `copiedFrom` is the `copyId` of the sprite the child
// duplicated (the immediate one: a copy of a copy names the copy). The picture and the code may change afterwards,
// the stamp does not depend on either.
// - `copyId` is a stable identity written to the file (a target's own id is made anew on every load), given to a
//   source the first time it is duplicated and never changed (renaming keeps it).
// - The stamp is written in the same call that makes the copy (before the game is said), found by the difference of
//   the targets before and after, never by the editing target.
// - scratch-vm loads `extensionStorage` as it is but saves only the keys of the extensions in use, so a whole-game
//   `vm.toJSON` is wrapped to put the stamps in. One sprite exported (`toJSON(id)`: another game) carries none.
// - The shared cases (copy-stamp.cases.json, byte for byte the same in the platform and in both editors) are
//   played by test/unit/kishufiya-guide/copy-stamp.test.js on the real vm and the editor's own delete path
//   (lib/kishufiya-deletions.js: the history's undo and the Edit menu's restore bring a sprite back through one function).
export const KEY = 'kishufiya';

const randomId = () => {
    const c = typeof window === 'undefined' ? null : window.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    const hex = n => Array.from({length: n}, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
};

// the stamp of a target as a plain copy, or null: what a deleted sprite takes with it to be put back
export const stampOf = target => {
    const stamp = target && target.extensionStorage && target.extensionStorage[KEY];
    if (!stamp || (!stamp.copyId && !stamp.copiedFrom)) return null;
    return {...stamp};
};

export const applyStamp = (target, stamp) => {
    if (!target || !stamp) return;
    if (!target.extensionStorage) target.extensionStorage = {};
    target.extensionStorage[KEY] = {...stamp};
};

// the source gets its identity once; the new target is stamped. Returns the new target's stamp.
export const stampDuplicate = (source, copy, makeId = randomId) => {
    const have = stampOf(source);
    const copyId = have && have.copyId ? have.copyId : makeId();
    if (!have || !have.copyId) applyStamp(source, {...(have || {}), copyId});
    const stamp = {copyId: makeId(), copiedFrom: copyId};
    applyStamp(copy, stamp);
    return stamp;
};

// A whole game's JSON text with the stamps of the sprites in it. The sprites are found by name (one serialization:
// names are unique in it). A game with no stamp is returned as it is, the same text. Note: a game with a stamp is parsed and written
// again on every save (the VM's toJSON gives text only); a save is rare and the game small, so it is left so.
export const injectStamps = (jsonText, targets) => {
    const stamps = new Map();
    targets.forEach(t => {
        const stamp = !t.isStage && t.sprite ? stampOf(t) : null;
        if (stamp) stamps.set(t.sprite.name, stamp);
    });
    if (stamps.size === 0) return jsonText;
    const project = JSON.parse(jsonText);
    (project.targets || []).forEach(t => {
        const stamp = t.isStage ? null : stamps.get(t.name);
        if (!stamp) return;
        t.extensionStorage = {...(t.extensionStorage || {}), [KEY]: stamp};
    });
    return JSON.stringify(project);
};

const originalsOf = vm => new Set(vm.runtime.targets.filter(t => t.isOriginal).map(t => t.id));

// Installs the two wraps once on a vm: `duplicateSprite` (stamps) and `toJSON` (carries the stamps in a whole game).
// Whichever of this and another wrap of `duplicateSprite` (the folders addon) is outer, the stamp is on the
// new target before the promise the caller gets resolves.
export const watchCopies = (vm, makeId = randomId) => {
    if (!vm || vm.kishufiyaCopyStamp) return;
    vm.kishufiyaCopyStamp = true;
    const ownDuplicate = vm.duplicateSprite.bind(vm);
    vm.duplicateSprite = targetId => {
        const source = vm.runtime.getTargetById(targetId);
        const before = originalsOf(vm);
        return ownDuplicate(targetId).then(result => {
            const copy = vm.runtime.targets.find(t => t.isOriginal && !before.has(t.id));
            if (source && copy) stampDuplicate(source, copy, makeId);
            return result;
        });
    };
    const ownJson = vm.toJSON.bind(vm);
    vm.toJSON = (optTargetId, options) => {
        const text = ownJson(optTargetId, options);
        if (typeof optTargetId === 'string') return text;
        return injectStamps(text, vm.runtime.targets.filter(t => t.isOriginal));
    };
};

// The source of copies is deleted: they stop being copies (Keren, 07.12, S4). Their `copiedFrom` is cleared and the
// targets are remembered, so a restore of the source (an undo) puts it back: returns that restore.
export const detachCopies = (vm, copyId) => {
    if (!copyId) return () => {};
    const held = vm.runtime.targets.filter(t => {
        const stamp = t.isOriginal && stampOf(t);
        return stamp && stamp.copiedFrom === copyId;
    });
    held.forEach(t => {
        const {copiedFrom, ...rest} = t.extensionStorage[KEY]; // eslint-disable-line no-unused-vars
        t.extensionStorage[KEY] = rest;
    });
    return () => held.forEach(t => {
        if (vm.runtime.getTargetById(t.id)) t.extensionStorage[KEY] = {...t.extensionStorage[KEY], copiedFrom: copyId};
    });
};
