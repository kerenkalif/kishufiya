// The shape of a sprite's stable key and a new random one, for the guide's pick telling (picks.js). The same rule
// as the fork's scratch-vm/src/util/ids.js (sprite-ids plan, branch sprite-ids-u1: `s_` + 16 hex, and the `~<n>`
// suffixes a whole-file load may add). This copy is here because the scratch-vm kesem/main installs (TurboWarp
// develop) has no util/ids, so importing it broke the CI build ("Can't resolve 'scratch-vm/src/util/ids'", 8a2ba73).
// When the sprite-ids branch is merged and the fork is pinned, picks.js goes back to the vm's own and this file goes.
const SPRITE_PREFIX = 's_';
const SPRITE_SHAPE = /^s_[0-9a-f]{16}(~\d+)*$/;

const randomHex = length => {
    const bytes = new Uint8Array(length / 2);
    const c = typeof crypto === 'undefined' ? null : crypto;
    if (c && typeof c.getRandomValues === 'function') {
        c.getRandomValues(bytes);
    } else {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.prototype.map.call(bytes, b => (b < 16 ? '0' : '') + b.toString(16)).join('');
};

// -> `s_<16 hex>`
const newSpriteKey = () => SPRITE_PREFIX + randomHex(16);

// -> whether `key` has the shape of a sprite key (a library item id, a uuid or a name is not one)
const isSpriteKey = key => typeof key === 'string' && SPRITE_SHAPE.test(key);

export {newSpriteKey, isSpriteKey};
