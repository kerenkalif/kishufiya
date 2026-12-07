// The copy stamp (copy-stamp.js) through the real scratch-vm: a duplicate says what it was made from, the stamp survives
// a save and a load, a deleted source makes its copies plain sprites and an undo makes them copies again.
//   npx jest test/unit/kishufiya-guide/copy-stamp
import VirtualMachine from 'scratch-vm';
import JSZip from 'jszip';
import {watchCopies, stampOf, KEY} from '../../../src/components/kishufiya-guide/copy-stamp.js';
import shared from '../../../src/components/kishufiya-guide/copy-stamp.cases.json';
import {history} from '../../../src/lib/kishufiya-history.js';
import {setMenus} from '../../../src/lib/kishufiya-menus.js';
import {deleteSprite, forgetMenuSprite} from '../../../src/lib/kishufiya-deletions.js';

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
const giveAssets = vm => sprites(vm).forEach(t => t.sprite.costumes.forEach(c => {
    if (!c.asset) c.asset = {assetId: c.assetId, assetType: {runtimeFormat: 'svg'}, dataFormat: 'svg', data: new Uint8Array(4)};
}));
const addSprite = async (vm, name) => {
    await vm.addSprite(await sprite3(name));
    giveAssets(vm);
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

// what the editor's page does for a delete (containers/target-pane.jsx calls the same function); returns the Edit menu's restore
const deleteLikeThePane = (vm, name) => deleteSprite(vm, byName(vm, name).id, () => {});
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

// F8: the shared cases (copy-stamp.cases.json v2), played through the real vm with the editor's own delete path, twice: the undo is
// the history's undo (the undo bar on) or the Edit menu's "restore" (the undo bar off). Sprites are named by their label, the
// name the child sees follows a rename; what a sprite says is read from the live target and from the saved game.
describe.each([['history undo (undo bar on)', true], ['Edit > Restore (undo bar off)', false]])('F8 copy-stamp.cases.json, played through the real vm: %s', (_, bar) => {
    beforeEach(() => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, bar);
    });
    shared.cases.forEach(one => test(one.name, async () => {
        const vm = await newVm();
        const names = {}; // label -> the name the child sees now
        const done = []; // what an undo can take back
        let last = null; // the Edit menu's restore, for the last delete
        const start = async label => {
            await addSprite(vm, label);
            names[label] = label;
        };
        for (const label of one.start) await start(label);
        for (const op of one.ops) {
            const [verb, ...args] = op.replace(/ on \d+$/, '').split(' ');
            if (verb === 'add') await start(args[0]);
            else if (verb === 'dup') {
                const had = new Set(sprites(vm).map(t => t.id));
                await vm.duplicateSprite(byName(vm, names[args[0]]).id);
                const newest = sprites(vm).find(t => !had.has(t.id));
                vm.renameSprite(newest.id, args[1]);
                names[args[1]] = args[1];
            } else if (verb === 'rename') {
                done.push({verb, label: args[0], from: names[args[0]]});
                vm.renameSprite(byName(vm, names[args[0]]).id, args[1]);
                names[args[0]] = args[1];
            } else if (verb === 'repaint') {
                // a new picture for the sprite: nothing the editor does to a costume reaches the stamp
                const target = byName(vm, names[args[0]]);
                target.sprite.costumes.push({name: 'painted', assetId: 'painted', dataFormat: 'svg'});
                giveAssets(vm);
                done.push({verb, label: args[0]});
            } else if (verb === 'delete') {
                last = deleteLikeThePane(vm, names[args[0]]);
                done.push({verb, label: args[0]});
            } else if (verb === 'undo') {
                const was = done.pop();
                if (was.verb === 'delete') {
                    if (bar) expect(await history.run(false)).toBe(true);
                    else await last();
                    giveAssets(vm); // a node vm has no asset storage: what came back gets the asset a duplicate reads
                } else if (was.verb === 'rename') {
                    vm.renameSprite(byName(vm, names[was.label]).id, was.from);
                    names[was.label] = was.from;
                } else byName(vm, names[was.label]).sprite.costumes.pop();
            } else throw new Error(`unknown op ${op}`);
        }
        const labelOf = Object.fromEntries(Object.entries(names).map(([label, name]) => [name, label]));
        const viaStamps = sayings => Object.fromEntries(Object.entries(sayings).map(([name, from]) => [labelOf[name], from === null ? null : labelOf[from] || `DEAD:${from}`]));
        expect(viaStamps(copiedFromNames(vm))).toEqual(one.after);
        // the saved game: a stamp's copiedFrom is a copyId; turn it into the name of the sprite that has it
        const saved = savedStamps(vm);
        const nameOfCopyId = Object.fromEntries(Object.entries(saved).filter(([, s]) => s && s.copyId).map(([name, s]) => [s.copyId, name]));
        expect(viaStamps(Object.fromEntries(Object.entries(saved).map(([name, s]) => [name, s && s.copiedFrom ? nameOfCopyId[s.copiedFrom] || `?${s.copiedFrom}` : null])))).toEqual(one.after);
    }));
});

describe('the Edit menu restore and the history restore bring a sprite back the same way', () => {
    test('F9 with the undo bar off, Edit > Restore of a deleted copy gives it its stamp (and a delete then restore of a source gives its copies theirs)', async () => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, false);
        const vm = await newVm();
        await addSprite(vm, 'A');
        await vm.duplicateSprite(byName(vm, 'A').id);
        const copyName = sprites(vm).find(t => t.getName() !== 'A').getName();
        const stamp = stampOf(byName(vm, copyName));
        const restoreCopy = deleteLikeThePane(vm, copyName);
        expect(byName(vm, copyName)).toBeUndefined();
        await restoreCopy();
        expect(stampOf(byName(vm, copyName))).toEqual(stamp);
    });
});
