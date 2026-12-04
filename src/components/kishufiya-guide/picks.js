import {resolveIds} from '../../lib/kishufiya-sprite-ref.js';
// What the child adds, told to the lesson as it happens (library-pick, guide.js; platform auto-root 2026-10-28):
// a sprite, a backdrop, a costume or a sound, and where it came from. The vm's own add methods, wrapped once:
// every way into the game passes one of them (the libraries, the brush, a file, "surprise"), and what is added
// tells where it came from - the brush's empty picture, a library item's tags, a file's own asset.
// - Told before the add, in the same tick: the lesson hears of the pick before any game that holds it (the game
//   reaches it later, on a change) - a known item's step passing on the game first took the pick for the step
//   after it (platform review, 2026-10-28).
// - Not a sprite brought back from the bin: deleteSprite's restore adds it again through addSprite.
// - Not a start sprite put back by the platform: its add does not pass this wrapper (restore.js addOwned).
const BLANK = ['cd21514d0531fdffb22204e0ec5ed84a', '3339a2953a3bf62bb80e54ff575dbced'];
const md5Of = value => (typeof value === 'string' && value ? value.split('.')[0] : null);

// The name a library tile shows, said by the library at the pick itself (library.jsx handleSelect / applyMulti), in the
// order the items are added. The lesson matches a {library: name} target by this string, so it is told as `label`
// next to `name`. Only the libraries whose pick is an add note it (library.jsx `tellsPicks`: not the extensions'), each
// note is taken by one add, and one nobody takes (the add never came) is dropped after a few seconds.
const LABEL_TTL_MS = 5000;
let noted = [];
export const notePicked = name => {
    if (typeof name !== 'string' || !name) return;
    noted.push({name, at: Date.now()});
};
const takeLabel = () => {
    const now = Date.now();
    noted = noted.filter(n => now - n.at < LABEL_TTL_MS);
    const first = noted.shift();
    return first ? first.name : undefined;
};

// `beforeAdd` / `afterAdd`: around every add that is told, so the page's request for the game waits for the add to end
// (project-reply.js); `afterAdd` is called also when the add failed, with what `beforeAdd` returned (which add it is).
// `ids` (kishufiya-sprite-ref.js): a pick is told before the vm mints the key of what it adds, so `spriteKey` / `costumeKey`
// are said only when what is added already carries one; the game that follows (the project message) holds every key.
export const watchPicks = (vm, tell, afterAdd, beforeAdd, ids = false) => {
    if (!vm || vm.kishufiyaPicks) return;
    vm.kishufiyaPicks = true;
    let fromLibrary = false; // inside addCostumeFromLibrary, which adds through addCostume
    const restores = []; // restores of deleted sprites whose addSprite has not come yet
    const isStageTarget = targetId => {
        const target = targetId ? vm.runtime.getTargetById(targetId) : vm.editingTarget;
        return Boolean(target && target.isStage);
    };
    const wrap = (method, describe) => {
        const own = vm[method] && vm[method].bind(vm);
        if (!own) return;
        vm[method] = (...args) => {
            let pick = null;
            try {
                pick = describe(...args);
            } catch (e) {
                // a pick not told is a pick the lesson waits for again: never a reason to fail the add
            }
            if (pick) {
                const label = pick.source === 'library' ? takeLabel() : undefined; // paint, upload, restore: no tile
                const {givenKey, ...said} = pick;
                const given = resolveIds(ids) && typeof givenKey === 'string' && givenKey ? givenKey : null;
                tell({
                    type: 'library-pick', ...said, name: pick.name || '', asset: pick.asset || null,
                    ...(label === undefined ? {} : {label}),
                    ...(given ? {[pick.kind === 'sprite' ? 'spriteKey' : 'costumeKey']: given} : {})
                });
            }
            if (!pick || !afterAdd) return own(...args);
            const add = beforeAdd ? beforeAdd() : undefined;
            const over = () => afterAdd(add);
            // the add is over (or failed): the page hears of the game even when it did not change
            let result;
            try {
                result = own(...args);
            } catch (e) {
                over();
                throw e;
            }
            if (result && typeof result.then === 'function') result.then(over, over);
            else over();
            return result;
        };
    };
    const ownDelete = vm.deleteSprite && vm.deleteSprite.bind(vm);
    if (ownDelete) {
        vm.deleteSprite = (...args) => {
            const restore = ownDelete(...args);
            if (typeof restore !== 'function') return restore;
            return (...again) => {
                const token = {};
                restores.push(token);
                const result = restore(...again);
                // the sprite never came back (its zip failed): no restore waits any more
                const drop = () => {
                    const at = restores.indexOf(token);
                    if (at >= 0) restores.splice(at, 1);
                };
                if (result && typeof result.then === 'function') result.then(() => {}, drop);
                return result;
            };
        };
    }
    wrap('addSprite', input => {
        if (typeof input !== 'string') {
            if (restores.length) {
                restores.shift(); // a deleted sprite brought back: no pick
                return null;
            }
            return {kind: 'sprite', source: 'upload'}; // a sprite file
        }
        const item = JSON.parse(input);
        const costume = (item.costumes || [])[0] || {};
        const asset = md5Of(costume.md5ext || costume.md5 || costume.baseLayerMD5 || costume.assetId);
        const source = BLANK.includes(asset) ? 'paint' : Array.isArray(item.tags) ? 'library' : 'upload';
        return {kind: 'sprite', source, name: item.name || item.objName, asset, givenKey: item.key};
    });
    const libraryCostume = vm.addCostumeFromLibrary && vm.addCostumeFromLibrary.bind(vm);
    if (libraryCostume) {
        vm.addCostumeFromLibrary = (...args) => {
            fromLibrary = true;
            try {
                return libraryCostume(...args);
            } finally {
                fromLibrary = false;
            }
        };
    }
    const costumeSource = (md5ext, costume) => {
        if (BLANK.includes(md5Of(md5ext))) return 'paint';
        return fromLibrary || !(costume && costume.asset) ? 'library' : 'upload';
    };
    wrap('addCostume', (md5ext, costume, targetId) => ({
        kind: isStageTarget(targetId) ? 'backdrop' : 'costume',
        source: costumeSource(md5ext, costume),
        name: costume && costume.name,
        asset: md5Of(md5ext),
        givenKey: costume && costume.key
    }));
    wrap('addBackdrop', (md5ext, backdrop) => ({
        kind: 'backdrop', source: costumeSource(md5ext, backdrop), name: backdrop && backdrop.name, asset: md5Of(md5ext),
        givenKey: backdrop && backdrop.key
    }));
    wrap('addSound', sound => ({
        kind: 'sound',
        source: sound && sound.asset ? 'upload' : 'library',
        name: sound && sound.name,
        asset: md5Of(sound && (sound.md5 || sound.md5ext))
    }));
};
