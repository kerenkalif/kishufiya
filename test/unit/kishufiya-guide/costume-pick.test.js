// costume-picked (costume-pick.js, guide.js tellCostumePicked): the child's own choice in the costumes tab, only on change.
//   npx jest test/unit/kishufiya-guide/costume-pick
import {costumePickedMessage} from '../../../src/components/kishufiya-guide/costume-pick.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';

// A sprite as scratch-vm has it; setCostume is what a running "switch costume" block calls, the tab's click goes
// through tell() first (costume-tab.jsx handleSelectCostume)
const sprite = () => {
    const target = {
        id: 'abc', isStage: false, currentCostume: 0,
        sprite: {costumes: [{name: 'a'}, {name: 'b'}, {name: 'c'}]},
        getName: () => 'Dragon',
        setCostume (i) { this.currentCostume = i; }
    };
    return target;
};
const tabClick = (target, index, said) => {
    const msg = costumePickedMessage(target, index);
    if (msg) said.push(msg);
    target.setCostume(index);
};

describe('costume-picked', () => {
    test('the child choosing another costume sends one event with the sprite, its key, the name and the index', () => {
        const said = [];
        tabClick(sprite(), 2, said);
        expect(said).toEqual([{type: 'costume-picked', sprite: 'Dragon', editingKey: 'abc', costume: 'c', index: 2}]);
    });
    test('choosing the costume already shown sends none', () => {
        const said = [];
        const t = sprite();
        tabClick(t, 1, said);
        tabClick(t, 1, said);
        tabClick(t, 0 + 1, said);
        expect(said).toHaveLength(1);
    });
    test('a running switch-costume block (setCostume with no tab click) sends none', () => {
        const said = [];
        const t = sprite();
        t.setCostume(1);
        t.setCostume(2);
        expect(said).toEqual([]);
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
