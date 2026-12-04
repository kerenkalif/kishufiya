// The messages of the guide that name a sprite, built from a vm target (guide.js tells them): the sprite is
// `{name, key}` with `ids` (src/lib/kishufiya-sprite-ref.js), the name alone without - the shape of an editor
// that does not say `ids`. Pure.
import {spriteRef, spriteRefs} from '../../lib/kishufiya-sprite-ref.js';

// The open sprite's code changed: `before` and `now` are its blocks counted by opcode. -> code-changed, then one
// block-added / block-removed for each block that came or went.
export const codeChangeMessages = ({target, before, now, ids = false}) => {
    const sprite = spriteRef(target, ids);
    const out = [{type: 'code-changed', sprite}];
    for (const opcode of new Set([...Object.keys(before), ...Object.keys(now)])) {
        const d = (now[opcode] || 0) - (before[opcode] || 0);
        for (let i = 0; i < Math.abs(d); i++) out.push({type: d > 0 ? 'block-added' : 'block-removed', opcode, sprite});
    }
    return out;
};

// A sprite (or the stage) clicked on the stage.
export const spriteClickedMessage = (target, ids = false) => ({type: 'sprite-clicked', sprite: spriteRef(target, ids)});

// The answer to 'find': the targets that hold the block.
export const foundMessage = (id, targets, ids = false) => ({type: 'found', id, sprites: spriteRefs(targets, ids)});
