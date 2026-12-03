// What the VM does with a put-back start sprite whose scripts use a global variable, a list and a broadcast
// (U7d question: does addSprite bind to the game's globals, and what if the child deleted one?). The sprite is
// a sprite.json (the same install path as a sprite3's: installTargets -> fixUpVariableReferences).
//   npx jest test/unit/kishufiya-guide/restore-globals
import VirtualMachine from 'scratch-vm';

const VAR = {id: 'varId', name: 'score', type: ''};
const LIST = {id: 'listId', name: 'items', type: 'list'};
const MSG = {id: 'msgId', name: 'go', type: 'broadcast_msg'};

const spriteJson = () => JSON.stringify({
    isStage: false, name: 'Dragon', variables: {}, lists: {}, broadcasts: {},
    blocks: {
        a: {opcode: 'event_whenbroadcastreceived', next: 'b', parent: null, inputs: {}, fields: {BROADCAST_OPTION: [MSG.name, MSG.id]}, topLevel: true, x: 0, y: 0},
        b: {opcode: 'data_setvariableto', next: 'c', parent: 'a', inputs: {VALUE: [1, [4, '1']]}, fields: {VARIABLE: [VAR.name, VAR.id]}, topLevel: false},
        c: {opcode: 'data_addtolist', next: null, parent: 'b', inputs: {ITEM: [1, [10, 'x']]}, fields: {LIST: [LIST.name, LIST.id]}, topLevel: false}
    },
    comments: {}, currentCostume: 0, costumes: [], sounds: [], volume: 100, visible: true, x: 0, y: 0, size: 100, direction: 90,
    draggable: false, rotationStyle: 'all around'
});


const stageOf = vm => vm.runtime.getTargetForStage();
const globalsOf = vm => Object.values(stageOf(vm).variables).map(v => `${v.type}:${v.name}`).sort();

describe('a put-back sprite and the game\'s globals', () => {
    const base = async withGlobals => {
        const vm = new VirtualMachine();
        await vm.loadProject(JSON.stringify({
            targets: [{
                isStage: true, name: 'Stage', currentCostume: 0, costumes: [], sounds: [], layerOrder: 0, volume: 100,
                variables: withGlobals ? {[VAR.id]: [VAR.name, 0]} : {},
                lists: withGlobals ? {[LIST.id]: [LIST.name, []]} : {},
                broadcasts: withGlobals ? {[MSG.id]: MSG.name} : {},
                blocks: {}, comments: {}
            }],
            monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
        }));
        return vm;
    };
    const blocksOf = vm => {
        const sprite = vm.runtime.targets.find(t => t.isOriginal && !t.isStage && t.getName() === 'Dragon');
        const all = sprite.blocks._blocks;
        return {sprite, var: all.b.fields.VARIABLE, list: all.c.fields.LIST, msg: all.a.fields.BROADCAST_OPTION};
    };

    test('(a) the globals are still in the game: the references bind to the existing ids, nothing is added', async () => {
        const vm = await base(true);
        await vm.addSprite(spriteJson());
        const got = blocksOf(vm);
        expect([got.var.id, got.list.id, got.msg.id]).toEqual([VAR.id, LIST.id, MSG.id]);
        expect(globalsOf(vm)).toEqual([':score', 'list:items']);
        expect(Object.keys(got.sprite.variables)).toEqual([]);
        // this VM keeps no broadcast message among the stage's variables: the message is matched by its name, which the sprite keeps
        expect(got.msg.value).toBe(MSG.name);
    });

    test('(b) the child deleted the globals: the variable and the list come back as globals of the stage under the same ids and names, the broadcast stays a name', async () => {
        const vm = await base(false);
        expect(globalsOf(vm)).toEqual([]);
        await vm.addSprite(spriteJson());
        const got = blocksOf(vm);
        expect([got.var.id, got.list.id, got.msg.id]).toEqual([VAR.id, LIST.id, MSG.id]);
        expect(globalsOf(vm)).toEqual([':score', 'list:items']);
        expect(Object.keys(got.sprite.variables)).toEqual([]);
        // this VM keeps no broadcast message among the stage's variables: the message is matched by its name, which the sprite keeps
        expect(got.msg.value).toBe(MSG.name);
    });
});
