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
    // with ids (and a key to say): sprite and costume are {name, key}, editingKey the sprite's key; otherwise the names, and
    // editingKey the target's own id as before
    const keyed = Boolean(ids) && Boolean(spriteKeyOf(target));
    return {
        type: 'costume-picked',
        sprite: keyed ? spriteRef(target, true) : (target.isStage ? 'Stage' : target.getName()),
        editingKey: keyed ? spriteKeyOf(target) : target.id,
        costume: costumeRef(costume, keyed),
        index
    };
};
