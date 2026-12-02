// costume-picked (costume-pick.js, guide.js tellCostumePicked): the child's own choice in the costumes tab, only on change.
//   npx jest test/unit/kishufiya-guide/costume-pick
import {costumePickedMessage} from '../../../src/components/kishufiya-guide/costume-pick.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';

// A sprite as scratch-vm has it. The click path itself (before setCostume, once, nothing on the same costume) is in
// costume-tile-real.test.jsx, through the real costume tab.
const sprite = () => ({
    id: 'abc', isStage: false, currentCostume: 0,
    sprite: {costumes: [{name: 'a'}, {name: 'b'}, {name: 'c'}]},
    getName: () => 'Dragon'
});

describe('costume-picked', () => {
    test('a costume other than the one shown gives the message: the sprite, its key, the name and the index', () => {
        expect(costumePickedMessage(sprite(), 2)).toEqual({type: 'costume-picked', sprite: 'Dragon', editingKey: 'abc', costume: 'c', index: 2});
    });
    test('the costume already shown gives none', () => {
        const t = sprite();
        t.currentCostume = 1;
        expect(costumePickedMessage(t, 1)).toBeNull();
    });
    test('load sends none: nothing but the tab click makes the message', () => {
        expect(costumePickedMessage(null, 0)).toBeNull();
        expect(costumePickedMessage({sprite: {}}, 0)).toBeNull();
        expect(costumePickedMessage(sprite(), 9)).toBeNull();
        expect(costumePickedMessage(sprite(), -1)).toBeNull();
    });
    test('add-costume sends no costume-picked (only the library-pick it always sent)', () => {
        const told = [];
        const vm = {
            runtime: {getTargetById: () => ({isStage: false})}, editingTarget: {isStage: false},
            addCostume: () => Promise.resolve()
        };
        watchPicks(vm, msg => told.push(msg));
        vm.addCostume('x.svg', {name: 'new'}, 't');
        expect(told.map(m => m.type)).toEqual(['library-pick']);
    });
    test('the stage is told as Stage', () => {
        const t = sprite();
        t.isStage = true;
        expect(costumePickedMessage(t, 1).sprite).toBe('Stage');
    });
});
