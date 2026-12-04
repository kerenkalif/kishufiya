import {spriteRef, spriteKeyOf, costumeRef} from '../../lib/kishufiya-sprite-ref.js';

// The costume the child chose in the costumes tab, told to the lesson (guide.js protocol: costume-picked). Only the
// child's own click on a costume tile reaches it (costume-tab.jsx handleSelectCostume): a "switch costume" block that
// runs, a load, an add, an undo or a restore by the page change the costume through the vm and never come here.
// Only on change: the costume already shown, clicked again, says nothing.
export const costumePickedMessage = (target, index, ids = false) => {
    if (!target || !target.sprite || !Array.isArray(target.sprite.costumes)) return null;
    if (!Number.isInteger(index) || index < 0 || index >= target.sprite.costumes.length) return null;
    if (index === target.currentCostume) return null;
    const costume = target.sprite.costumes[index];
    if (!costume || typeof costume.name !== 'string') return null;
    // with ids: sprite and costume are {name, key}, editingKey is the sprite's key; without: names, editingKey the target's own id
    return {
        type: 'costume-picked',
        sprite: target.isStage && !ids ? 'Stage' : spriteRef(target, ids),
        editingKey: ids && spriteKeyOf(target) ? spriteKeyOf(target) : target.id,
        costume: costumeRef(costume, ids),
        index
    };
};
