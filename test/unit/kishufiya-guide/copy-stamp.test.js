// The copy stamp (copy-stamp.js) through the real scratch-vm: a duplicate says what it was made from, the stamp survives
// a save and a load, a deleted source makes its copies plain sprites and an undo makes them copies again.
//   npx jest test/unit/kishufiya-guide/copy-stamp
import VirtualMachine from 'scratch-vm';
import JSZip from 'jszip';
import {watchCopies, stampOf, KEY} from '../../../src/components/kishufiya-guide/copy-stamp.js';
import shared from '../../../src/components/kishufiya-guide/copy-stamp.cases.json';
import {history} from '../../../src/lib/kishufiya-history.js';
import {setMenus} from '../../../src/lib/kishufiya-menus.js';
import {recordSpriteDeletion, looksOf, forgetMenuSprite} from '../../../src/lib/kishufiya-deletions.js';

jest.setTimeout(60000);
const sprite3 = async name => {
    const zip = new JSZip();
    zip.file('sprite.json', JSON.stringify({
        isStage: false, name, variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0,
        costumes: [], // a node vm has no asset storage: a duplicate of a sprite with costumes needs it
        sounds: [], volume: 100, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
    }));
    return zip.generateAsync({type: 'arraybuffer'});
};
// a node vm has no asset storage: a sprite's costume gets the asset a duplicate and an export read
const addSprite = async (vm, name) => {
    await vm.addSprite(await sprite3(name));
    byName(vm, name).sprite.costumes.forEach(c => {
        c.asset = {assetId: c.assetId, assetType: {runtimeFormat: 'svg'}, dataFormat: 'svg', data: new Uint8Array(4)};
    });
};
const STAGE = {
    isStage: true, name: 'Stage', currentCostume: 0, costumes: [], sounds: [], layerOrder: 0, volume: 100,
    variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}
};
const emptyGame = targets => JSON.stringify({targets, monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}});
const newVm = async () => {
    const vm = new VirtualMachine();
    watchCopies(vm);
    await vm.loadProject(emptyGame([STAGE]));
    return vm;
};
const sprites = vm => vm.runtime.targets.filter(t => t.isOriginal && !t.isStage);
const byName = (vm, name) => sprites(vm).find(t => t.getName() === name);
const stampsOf = vm => Object.fromEntries(sprites(vm).map(t => [t.getName(), stampOf(t)]));
const savedStamps = vm => Object.fromEntries(JSON.parse(vm.toJSON()).targets.filter(t => !t.isStage)
    .map(t => [t.name, (t.extensionStorage || {})[KEY] || null]));

// what the editor's page does for a delete (containers/target-pane.jsx handleDeleteSprite)
const deleteLikeThePane = (vm, name) => {
    const target = byName(vm, name);
    const looks = looksOf(target);
    const stamp = stampOf(target);
    const restore = vm.deleteSprite(target.id);
    recordSpriteDeletion(vm, target.id, name, restore, () => {}, looks, stamp);
};
// the name of the live sprite a sprite was duplicated from (by copyId), or null
const copiedFromNames = vm => {
    const byId = Object.fromEntries(sprites(vm).map(t => [(stampOf(t) || {}).copyId, t.getName()]));
    return Object.fromEntries(sprites(vm).map(t => {
        const stamp = stampOf(t);
        return [t.getName(), stamp && stamp.copiedFrom ? byId[stamp.copiedFrom] || null : null];
    }));
};

describe('copy stamp on a duplicate', () => {
    beforeEach(() => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, true);
    });
    test('F1 a duplicate stamps the new target and gives the source a copyId once', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        expect(stampOf(byName(vm, 'A'))).toBeNull(); // nothing is written until a duplicate
        await vm.duplicateSprite(byName(vm, 'A').id);
        const a = stampOf(byName(vm, 'A'));
        const copy = sprites(vm).find(t => t.getName() !== 'A');
        expect(a.copyId).toBeTruthy();
        expect(a.copiedFrom).toBeUndefined();
        expect(stampOf(copy)).toEqual({copyId: expect.any(String), copiedFrom: a.copyId});
        expect(stampOf(copy).copyId).not.toBe(a.copyId);
    });
    test('F2 a second duplicate of the same source reuses its copyId', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const first = stampOf(byName(vm, 'A')).copyId;
        await vm.duplicateSprite(byName(vm, 'A').id);
        expect(stampOf(byName(vm, 'A')).copyId).toBe(first);
        const copies = sprites(vm).filter(t => t.getName() !== 'A').map(t => stampOf(t).copiedFrom);
        expect(copies).toEqual([first, first]);
    });
    test('F3 the whole game carries extensionStorage.kishufiya; one sprite exported (toJSON(id)) does not', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const saved = savedStamps(vm);
        expect(saved.A.copyId).toBeTruthy();
        expect(Object.values(saved).filter(s => s && s.copiedFrom)).toHaveLength(1);
        const one = JSON.parse(vm.toJSON(byName(vm, 'A').id));
        expect(one.extensionStorage).toBeUndefined();
        expect(JSON.stringify(one)).not.toContain('copiedFrom');
    });
    test('F3b a game with no duplicate is saved as the editor saves it, byte for byte', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        const plain = new VirtualMachine();
        await plain.loadProject(vm.toJSON());
        expect(vm.toJSON()).toBe(plain.toJSON());
        expect(vm.toJSON()).not.toContain(KEY);
    });
    test('F4 serialize then deserialize with the real scratch-vm keeps both ids, and saves them again', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const before = stampsOf(vm);
        const loaded = new VirtualMachine();
        watchCopies(loaded);
        await loaded.loadProject(vm.toJSON());
        expect(stampsOf(loaded)).toEqual(before);
        expect(savedStamps(loaded)).toEqual(savedStamps(vm));
        // and a zip save (saveProjectSb3 -> toJSON) holds them too
        const zip = await JSZip.loadAsync(await vm.saveProjectSb3('arraybuffer'));
        const json = JSON.parse(await zip.file('project.json').async('string'));
        expect(json.targets.filter(t => (t.extensionStorage || {})[KEY])).toHaveLength(2);
    });
    test('F5 renaming keeps the copyId', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const id = stampOf(byName(vm, 'A')).copyId;
        vm.renameSprite(byName(vm, 'A').id, 'Z');
        expect(stampOf(byName(vm, 'Z')).copyId).toBe(id);
    });
    test('F6 delete then restore re-applies the stamp', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const copy = sprites(vm).find(t => t.getName() !== 'A');
        const name = copy.getName();
        const stamp = stampOf(copy);
        deleteLikeThePane(vm, name);
        expect(byName(vm, name)).toBeUndefined();
        expect(await history.run(false)).toBe(true);
        expect(stampOf(byName(vm, name))).toEqual(stamp);
    });
    test('F7 an exported single sprite carries no stamp', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const zip = await JSZip.loadAsync(await vm.exportSprite(byName(vm, 'A').id, 'uint8array'));
        const text = await zip.file('sprite.json').async('string');
        expect(text).not.toContain(KEY);
    });
    test('S4 the source deleted: its copies stop being copies (and the stamp of the copy is not left pointing at nothing)', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        deleteLikeThePane(vm, 'A');
        const left = sprites(vm);
        expect(left).toHaveLength(1);
        expect(stampOf(left[0]).copiedFrom).toBeUndefined();
        expect(JSON.stringify(savedStamps(vm))).not.toContain('copiedFrom');
    });
    test('S4 an undo of the source\'s delete makes its copies copies again', async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const copyName = sprites(vm).find(t => t.getName() !== 'A').getName();
        deleteLikeThePane(vm, 'A');
        expect(await history.run(false)).toBe(true);
        expect(copiedFromNames(vm)).toEqual({A: null, [copyName]: 'A'});
    });
    test('the folders addon wrapping duplicateSprite outside or inside ours changes nothing', async () => {
        const vm = new VirtualMachine();
        const inner = vm.duplicateSprite.bind(vm);
        vm.duplicateSprite = id => inner(id).then(r => r); // an addon's wrap installed first
        watchCopies(vm);
        await vm.loadProject(emptyGame([STAGE]));
        await addSprite(vm, 'A');
        const outerOf = vm.duplicateSprite;
        let stampedWhenResolved = null;
        await outerOf(byName(vm, 'A').id).then(() => {
            stampedWhenResolved = stampOf(sprites(vm).find(t => t.getName() !== 'A'));
        });
        expect(stampedWhenResolved.copiedFrom).toBeTruthy();
    });
});

describe('F8 copy-stamp.cases.json, played through the real vm', () => {
    beforeEach(() => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, true);
    });
    shared.cases.forEach(one => test(one.name, async () => {
        const vm = await newVm();
        await addSprite(vm, 'A');
        for (const [at, step] of one.steps.entries()) {
            const where = `step ${at + 1} (${step.do})`;
            if (step.do === 'duplicate') {
                const had = new Set(sprites(vm).map(t => t.id));
                await vm.duplicateSprite(byName(vm, step.of).id);
                const newest = sprites(vm).find(t => !had.has(t.id));
                vm.renameSprite(newest.id, step.as);
            } else if (step.do === 'rename') vm.renameSprite(byName(vm, step.name).id, step.to);
            else if (step.do === 'delete') deleteLikeThePane(vm, step.name);
            else if (step.do === 'restore') expect([where, await history.run(false)]).toEqual([where, true]);
            else if (step.do === 'is') expect([where, copiedFromNames(vm)]).toEqual([where, step.is]);
            else throw new Error(`unknown step ${step.do}`);
        }
    }));
});
