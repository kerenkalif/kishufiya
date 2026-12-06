// The platform's 'place-sprite': a counted drop is moved to the lesson's place (platform SPEC-editor-base section 3.9).
//   npx jest test/unit/kishufiya-guide/place-sprite
import {readPlaceSprite, placeSprite} from '../../../src/components/kishufiya-guide/place-sprite.js';

const vmWith = names => {
    const moved = [];
    const targets = names.map(name => ({name, setXY: (x, y) => moved.push({name, x, y})}));
    return {
        moved,
        runtime: {getSpriteTargetByName: name => targets.find(t => t.name === name), requestTargetsUpdate: () => moved.push('update'), emitProjectChanged: () => moved.push('changed')}
    };
};

test('a message with a sprite and two numbers is read, any other is not', () => {
    expect(readPlaceSprite({type: 'place-sprite', session: 1, sprite: 'רקטה', x: 420, y: 272})).toEqual({sprite: 'רקטה', x: 420, y: 272});
    expect(readPlaceSprite({sprite: 'רקטה', x: 1})).toBeNull();
    expect(readPlaceSprite({sprite: '', x: 1, y: 2})).toBeNull();
    expect(readPlaceSprite({sprite: 'a', x: NaN, y: 2})).toBeNull();
    expect(readPlaceSprite(null)).toBeNull();
});

test('the named sprite is moved to the lesson\'s place and the editor says it changed; a sprite that is not there moves nothing', () => {
    const vm = vmWith(['רקטה', 'אחר']);
    expect(placeSprite(vm, {sprite: 'רקטה', x: 420, y: 272})).toBe(true);
    expect(vm.moved).toEqual([{name: 'רקטה', x: 420, y: 272}, 'update', 'changed']);
    const none = vmWith(['אחר']);
    expect(placeSprite(none, {sprite: 'רקטה', x: 1, y: 2})).toBe(false);
    expect(none.moved).toEqual([]);
});
