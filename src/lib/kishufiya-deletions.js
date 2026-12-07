// Records a deleted sprite, costume or sound in the undo history (lib/kishufiya-history.js), with what is needed to
// bring it back and to delete it again (redo). Called by the three places that delete (target-pane, costume-tab,
// sound-tab) right after the VM deleted it; does nothing while the undo bar is off.
// Nothing here finds anything by NAME: a restore can rename (coin2) and two sprites can differ only by digits, so a
// sprite is found by the id the restore gave, "the sprite that came back" by its looks (`fingerprint`: the costume and
// sound pictures and names, the rule the platform pairs sprites by), a costume or sound by the object itself. A restore that did nothing throws, it is never counted as done.
import {currentMenuRules} from './kishufiya-menus.js';
import {history} from './kishufiya-history.js';
import {applyStamp, detachCopies, stampOf} from '../components/kishufiya-guide/copy-stamp.js';

export const TABS = {blocks: 'blocks', costumes: 'costumes', sounds: 'sounds'};

// Set once by the editor page (playground/kishufiya.jsx, which can reach the store): opens a tab, so the child SEES
// what came back.
let showTab = () => {};
export const setTabOpener = fn => {
    showTab = fn || (() => {});
};

const aliveTarget = (vm, id) => {
    const target = vm.runtime.getTargetById(id);
    if (!target || !target.sprite || target.sprite.clones.length === 0) throw new Error('its sprite is gone');
    return target;
};
const listOf = (target, item) => (item === 'Costume' ? target.sprite.costumes : target.sprite.sounds);

// what a restored sprite shows of its costumes and sounds: when it changed, redo of its deletion is dropped
const fingerprint = target => {
    const part = list => list.map(x => `${x.assetId || ''}:${x.name}`).join('|');
    return `${part(target.sprite.costumes)}#${part(target.sprite.sounds)}`;
};

// A sprite's looks, taken BEFORE the VM deletes it (a deleted sprite's costume list is emptied): what recordSpriteDeletion
// is handed, to match the sprite that a restore by the lesson brings back. Null for no sprite.
export const looksOf = target => (target && target.sprite ? fingerprint(target) : null);

// The sprite the Edit menu's "restore" would bring back (it holds the last deletion only): its looks. The menu's own
// function says nothing of what it holds. Null once it was dropped, replaced by a later costume or sound deletion, or a
// game loaded.
let menuSprite = null;
export const forgetMenuSprite = () => {
    menuSprite = null;
};

// The one way a deleted sprite comes back (the history's undo and redo, the Edit menu's "restore"): the VM restores it,
// and the sprite that came in gets its own stamp and its copies theirs again (the same sprite as before, Keren 07.12).
// Returns the new target, or null.
const bringBack = async (vm, vmRestore, stamp, reattach) => {
    const before = new Set(vm.runtime.targets.map(t => t.id));
    await vmRestore();
    const target = vm.runtime.targets.find(t => t.isOriginal && !before.has(t.id)) || null;
    if (target) {
        applyStamp(target, stamp);
        reattach();
    }
    return target;
};

// The lesson put a sprite back (restore request): the deleted sprite that came back (the same looks) loses its own ways
// back, so a second copy never comes: the Edit menu's restore only if it still holds that sprite, and the history's
// entry (one). Then the restore itself is recorded, so an undo takes out only the sprite that came in.
export const recordSpriteRestored = (vm, {id, name}, clearMenu) => {
    const came = vm.runtime.getTargetById(id);
    const looks = came && came.sprite ? fingerprint(came) : null;
    if (looks !== null && menuSprite === looks) {
        menuSprite = null;
        clearMenu();
    }
    if (looks !== null) history.dropSpriteDeletions(entry => entry.looks === looks);
    if (!currentMenuRules().undoBar) return;
    history.recordDeletion({
        item: 'Sprite',
        added: true,
        name,
        spriteKey: id,
        vmRestore: null,
        // undo: the sprite goes out; like every delete, its copies stop being copies
        // (a no-op for a start sprite, which has no copyId)
        restore: self => {
            const target = vm.runtime.getTargetById(self.spriteKey);
            if (!target || !target.isOriginal) throw new Error(`sprite ${self.name} is not there`);
            self.stamp = stampOf(target);
            self.reattach = detachCopies(vm, self.stamp && self.stamp.copyId);
            self.vmRestore = vm.deleteSprite(target.id);
            if (typeof self.vmRestore !== 'function') throw new Error(`sprite ${self.name} could not be taken out`);
            return Promise.resolve();
        },
        // redo: it comes in again, under the id the VM gives it now
        deleteAgain: async self => {
            const target = await bringBack(vm, self.vmRestore, self.stamp, () => self.reattach && self.reattach());
            if (!target) throw new Error(`sprite ${self.name} did not come back`);
            self.spriteKey = target.id; // eslint-disable-line require-atomic-updates
        }
    });
};

// restoreSprite: the function the VM returned; activateBlocks: what the restore does after (back to the code tab);
// looks: `looksOf(target)` taken before the deletion (what a restore by the lesson is matched by; without it nothing
// is matched); stamp: `stampOf(target)` taken before it too (copy-stamp.js): the sprite that comes back is the same
// sprite, so it is still the copy of what it was a copy of, and its own copies still point at it
export const recordSpriteDeletion = (vm, id, name, restoreSprite, activateBlocks, looks = null, stamp = null) => {
    menuSprite = looks; // the Edit menu's restore holds this one, with the undo bar on or off
    // its copies stop being copies (Keren, 07.12); a restore of it makes them copies again
    let reattach = detachCopies(vm, stamp && stamp.copyId);
    // returned for the Edit menu's "restore": the same path as the history's, never the VM's bare function
    const restoreFromMenu = restoreSprite && (async () => {
        const target = await bringBack(vm, restoreSprite, stamp, () => reattach());
        return target ? {targetId: target.id} : null;
    });
    if (!restoreSprite || !currentMenuRules().undoBar) return restoreFromMenu;
    const entry = {
        item: 'Sprite',
        name,
        looks,
        spriteKey: id,
        vmRestore: restoreSprite,
        restore: async self => {
            const target = await bringBack(vm, self.vmRestore, stamp, () => reattach());
            if (!target) throw new Error(`sprite ${self.name} did not come back`);
            if (activateBlocks) activateBlocks();
            const shown = fingerprint(target);
            self.stale = () => {
                const now = vm.runtime.getTargetById(target.id);
                return !now || !now.sprite || fingerprint(now) !== shown;
            };
            return {targetId: target.id};
        },
        deleteAgain: self => {
            // the sprite is found by the id its restore gave
            const target = vm.runtime.getTargetById(self.spriteKey);
            if (!target || !target.isOriginal) throw new Error(`sprite ${self.name} is not there`);
            self.vmRestore = vm.deleteSprite(target.id);
            reattach = detachCopies(vm, stamp && stamp.copyId);
            self.stale = null;
        }
    };
    history.recordDeletion(entry);
    return restoreFromMenu;
};

// What the editor's page does when the child deletes a sprite (containers/target-pane.jsx): the VM deletes it, the
// history records it with its looks and stamp, and the Edit menu gets its restore (which brings the sprite back with
// its stamp, like the history's). Returns that restore.
export const deleteSprite = (vm, id, activateBlocks) => {
    const deleted = vm.runtime.getTargetById(id);
    const name = deleted ? deleted.getName() : '';
    const looks = looksOf(deleted);
    const stamp = stampOf(deleted);
    const restoreSprite = vm.deleteSprite(id);
    const restoreStamped = recordSpriteDeletion(vm, id, name, restoreSprite, activateBlocks, looks, stamp);
    return () => (restoreStamped || restoreSprite)().then(activateBlocks);
};

// target: the editing target the item belonged to; object: the costume or sound itself (the one that was in the list)
export const recordItemDeletion = (vm, item, object, target, restore) => {
    menuSprite = null; // the Edit menu's restore now holds this costume or sound, not a sprite
    if (!restore || !object || !currentMenuRules().undoBar) return;
    const tab = item === 'Costume' ? TABS.costumes : TABS.sounds;
    const present = (self, owner) => listOf(owner, item).includes(self.object);
    history.recordDeletion({
        item,
        name: object.name,
        spriteName: target.sprite.name,
        ownerId: target.id,
        object,
        vmRestore: restore,
        rebound: false, // true once the sprite itself was deleted and restored: the VM's own restore is dead then
        restore: async self => {
            const owner = aliveTarget(vm, self.ownerId);
            if (!self.rebound) await self.vmRestore();
            else if (item === 'Costume') {
                await vm.addCostume(`${self.object.assetId}.${self.object.dataFormat}`, self.object, self.ownerId);
            } else await vm.addSound(self.object, self.ownerId);
            if (!present(self, owner)) throw new Error(`${item} ${self.name} did not come back`);
            if (vm.editingTarget !== owner) vm.setEditingTarget(owner.id);
            showTab(tab);
        },
        deleteAgain: self => {
            const owner = aliveTarget(vm, self.ownerId);
            const index = listOf(owner, item).indexOf(self.object);
            if (index < 0) throw new Error(`${item} ${self.name} is not there`);
            if (vm.editingTarget !== owner) vm.setEditingTarget(owner.id);
            const again = item === 'Costume' ? vm.deleteCostume(index) : vm.deleteSound(index);
            if (!again) throw new Error(`${item} ${self.name} could not be deleted again`);
            self.vmRestore = again;
            self.rebound = false;
            showTab(tab);
        }
    });
};
