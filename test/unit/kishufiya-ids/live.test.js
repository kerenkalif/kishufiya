// sprite-ids plan U1c: keys at LIVE creation. A copy gets fresh keys, an edit or a move or a rename keeps them,
// delete + undo brings the same key back, delete + add again is a new thing with a new key.
//   npm run test:ids
// Runs on the forked scratch-vm (package.json pin), without storage or renderer (assets are not fetched).
import VirtualMachine from 'scratch-vm';

const costume = (name, extra) => Object.assign({
    name, bitmapResolution: 1, dataFormat: 'svg', assetId: 'a'.repeat(32), md5ext: `${'a'.repeat(32)}.svg`,
    rotationCenterX: 5, rotationCenterY: 5
}, extra);
const target = (name, extra) => Object.assign({
    isStage: false, name, variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [costume('c1')], sounds: [], volume: 100, layerOrder: 1,
    visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
}, extra);
const stage = () => target('Stage', {
    isStage: true, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null,
    costumes: [costume('bg', {key: 'c_0000000000000101'})], key: 's_stage'
});
const project = targets => ({
    targets, monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
});
const twoSprites = () => project([stage(),
    target('A', {key: 's_0000000000000002', costumes: [costume('a1', {key: 'c_0000000000000103'}), costume('a2', {key: 'c_0000000000000104'})]}),
    target('B', {key: 's_0000000000000005', costumes: [costume('b1', {key: 'c_0000000000000106'})]})]);

const load = async p => {
    const vm = new VirtualMachine();
    await vm.loadProject(JSON.stringify(p));
    return vm;
};
const sprite = (vm, name) => vm.runtime.targets.find(t => t.sprite && t.getName() === name && t.isOriginal);
const keysOf = vm => vm.runtime.targets.map(t => ({name: t.getName(), key: t.sprite.key, costumes: t.sprite.costumes.map(c => c.key)}));
// vm.deleteSprite also zips the sprite for its restore function, and the zip library does not run under jest. So the
// delete here is the runtime's own (what deleteSprite does to the target) and the restore is the sprite file the VM
// writes (what that restore feeds to addSprite): the same two key paths, without the zip.
const removeSprite = (vm, t) => {
    const file = vm.toJSON(t.id);
    vm.runtime.stopForTarget(t);
    vm.runtime.disposeTarget(t);
    vm.runtime.targets = vm.runtime.targets.filter(x => x !== t);
    return file;
};
const allKeys = vm => [].concat(...keysOf(vm).map(k => [k.key, ...k.costumes]));

describe('duplicate-sprite-new-keys', () => {
    test('a copy has its own sprite key and its own costume keys, and the source is untouched', async () => {
        const vm = await load(twoSprites());
        const a = sprite(vm, 'A');
        // stands in for the assets a real load fetches: the VM reads `asset.assetId` of each costume it copies
        for (const c of a.sprite.costumes) c.asset = {assetId: c.assetId};
        await vm.duplicateSprite(a.id);
        const copy = vm.runtime.targets.find(t => t.getName() === 'A2');
        expect(copy).toBeTruthy();
        expect(copy.sprite.key).toMatch(/^s_[0-9a-f]{16}$/);
        expect(copy.sprite.key).not.toBe('s_0000000000000002');
        expect(copy.sprite.costumes.map(c => c.key)).toHaveLength(2);
        for (const c of copy.sprite.costumes) expect(c.key).toMatch(/^c_[0-9a-f]{16}$/);
        expect(a.sprite.key).toBe('s_0000000000000002');
        expect(a.sprite.costumes.map(c => c.key)).toEqual(['c_0000000000000103', 'c_0000000000000104']);
        expect(new Set(allKeys(vm)).size).toBe(allKeys(vm).length);
        const saved = JSON.parse(vm.toJSON());
        expect(saved.targets.map(t => t.key)).toContain(copy.sprite.key);
    });
});

describe('duplicate-costume-new-key', () => {
    test('the copy sits next to the source with a new key; the source keeps its key', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        await vm.duplicateCostume(0);
        const keys = sprite(vm, 'A').sprite.costumes.map(c => c.key);
        expect(keys).toHaveLength(3);
        expect(keys[0]).toBe('c_0000000000000103');
        expect(keys[2]).toBe('c_0000000000000104');
        expect(keys[1]).toMatch(/^c_[0-9a-f]{16}$/);
        expect(new Set(allKeys(vm)).size).toBe(allKeys(vm).length);
    });
});

describe('share-costume-new-key', () => {
    test('a costume dragged to another sprite is a new costume there, the source keeps its key', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        await vm.shareCostumeToTarget(1, sprite(vm, 'B').id);
        const b = sprite(vm, 'B').sprite.costumes.map(c => c.key);
        expect(b).toHaveLength(2);
        expect(b[0]).toBe('c_0000000000000106');
        expect(b[1]).toMatch(/^c_[0-9a-f]{16}$/);
        expect(b[1]).not.toBe('c_0000000000000104');
        expect(sprite(vm, 'A').sprite.costumes.map(c => c.key)).toEqual(['c_0000000000000103', 'c_0000000000000104']);
    });
});

describe('add-costume-and-backdrop-mint', () => {
    test('a costume or backdrop added without a key gets one; one that carries a key keeps it', async () => {
        const vm = await load(twoSprites());
        const a = sprite(vm, 'A');
        a.addCostume(costume('fresh'));
        const stageTarget = vm.runtime.getTargetForStage();
        stageTarget.addCostume(costume('bg2'));
        expect(a.sprite.costumes[2].key).toMatch(/^c_[0-9a-f]{16}$/);
        expect(stageTarget.sprite.costumes[1].key).toMatch(/^c_[0-9a-f]{16}$/);
        a.addCostume(costume('kept', {key: 'c_0000000000000107'}));
        expect(a.sprite.costumes[3].key).toBe('c_0000000000000107');
    });
});

describe('library-or-upload-sprite-gets-keys', () => {
    test('a sprite added from a file with no keys is installed with fresh keys on it and its costumes', async () => {
        const vm = await load(twoSprites());
        const t = target('Lib', {costumes: [costume('l1'), costume('l2')]});
        delete t.layerOrder;
        await vm.addSprite(JSON.stringify(t));
        const lib = vm.runtime.targets.find(x => x.getName() === 'Lib');
        expect(lib.sprite.key).toMatch(/^s_[0-9a-f]{16}$/);
        for (const c of lib.sprite.costumes) expect(c.key).toMatch(/^c_[0-9a-f]{16}$/);
        expect(new Set(allKeys(vm)).size).toBe(allKeys(vm).length);
    });
});

describe('paint-edit-keeps-key', () => {
    test('repainting a vector costume changes its asset and keeps its key', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        // a fake storage, set after the load: _updateSvg only needs these three things from it
        vm.runtime.storage = {
            DataFormat: {SVG: 'svg'},
            AssetType: {ImageVector: {name: 'ImageVector'}},
            createAsset: () => ({assetId: 'b'.repeat(32)})
        };
        const costumeA1 = sprite(vm, 'A').sprite.costumes[0];
        const before = sprite(vm, 'A').sprite.costumes.map(c => c.key);
        expect(costumeA1.assetId).toBe('a'.repeat(32));
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="3" height="3"/></svg>';
        vm.updateSvg(0, svg, 5, 5);
        expect(sprite(vm, 'A').sprite.costumes[0].assetId).toBe('b'.repeat(32));
        expect(sprite(vm, 'A').sprite.costumes.map(c => c.key)).toEqual(before);
        expect(JSON.parse(vm.toJSON()).targets.find(t => t.name === 'A').costumes[0].key).toBe(before[0]);
    });
});

describe('reorder-keeps-keys', () => {
    test('moving a costume and moving a sprite in the list keeps every key', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        const before = JSON.stringify(keysOf(vm).sort((x, y) => x.name.localeCompare(y.name)));
        vm.reorderCostume(sprite(vm, 'A').id, 0, 1);
        expect(sprite(vm, 'A').sprite.costumes.map(c => [c.name, c.key])).toEqual([['a2', 'c_0000000000000104'], ['a1', 'c_0000000000000103']]);
        vm.reorderTarget(1, 2);
        const after = JSON.stringify(keysOf(vm).map(k => k.name === 'A' ? Object.assign({}, k, {costumes: [...k.costumes].reverse()}) : k)
            .sort((x, y) => x.name.localeCompare(y.name)));
        expect(after).toBe(before);
    });
});

describe('rename-never-changes-key', () => {
    test('renaming a sprite, a costume, and a sprite under a folder prefix keeps the keys', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        const a = sprite(vm, 'A');
        vm.renameCostume(0, 'renamed costume');
        expect(a.sprite.costumes[0].key).toBe('c_0000000000000103');
        vm.renameSprite(a.id, 'A');
        vm.renameSprite(a.id, 'zoo/A');
        expect(a.getName()).toBe('zoo/A');
        expect(a.sprite.key).toBe('s_0000000000000002');
        expect(a.sprite.costumes.map(c => c.key)).toEqual(['c_0000000000000103', 'c_0000000000000104']);
        const s = JSON.parse(vm.toJSON());
        expect(s.targets.find(t => t.name === 'zoo/A').key).toBe('s_0000000000000002');
    });
});

describe('delete-undo-keeps-key', () => {
    test('a deleted costume restored by the VM own restore has the same key; so does a deleted sprite', async () => {
        const vm = await load(twoSprites());
        vm.setEditingTarget(sprite(vm, 'A').id);
        const restoreCostume = vm.deleteCostume(0);
        expect(sprite(vm, 'A').sprite.costumes.map(c => c.key)).toEqual(['c_0000000000000104']);
        await restoreCostume();
        expect(sprite(vm, 'A').sprite.costumes.map(c => c.key).sort()).toEqual(['c_0000000000000103', 'c_0000000000000104']);

        const file = removeSprite(vm, sprite(vm, 'B'));
        expect(sprite(vm, 'B')).toBeUndefined();
        await vm.addSprite(file);
        expect(sprite(vm, 'B').sprite.key).toBe('s_0000000000000005');
        expect(sprite(vm, 'B').sprite.costumes.map(c => c.key)).toEqual(['c_0000000000000106']);
    });
});

describe('delete-then-readd-new-key', () => {
    test('a sprite deleted for good and a keyless one added again is a new sprite with a new key', async () => {
        const vm = await load(twoSprites());
        removeSprite(vm, sprite(vm, 'B'));
        const t = target('B', {costumes: [costume('b1')]});
        delete t.layerOrder;
        await vm.addSprite(JSON.stringify(t));
        const again = sprite(vm, 'B');
        expect(again.sprite.key).toMatch(/^s_[0-9a-f]{16}$/);
        expect(again.sprite.key).not.toBe('s_0000000000000005');
        expect(again.sprite.costumes[0].key).not.toBe('c_0000000000000106');
    });
});

describe('old-editor-opens-new-file-and-saves', () => {
    test('a file with keys loaded by an engine that ignores them loses only the key fields (simulated old reader)', async () => {
        // The old engine is the unmodified scratch-vm, which reads known fields only. Its effect on a file is the file
        // minus the unknown `key` fields; the fork then mints fresh keys when that file comes back.
        const withKeys = JSON.parse((await load(twoSprites())).toJSON());
        const oldSaved = JSON.parse(JSON.stringify(withKeys, (k, v) => (k === 'key' ? undefined : v)));
        for (const t of oldSaved.targets) {
            expect(t.key).toBeUndefined();
            for (const c of t.costumes) expect(c.key).toBeUndefined();
        }
        const back = JSON.parse((await load(oldSaved)).toJSON());
        expect(back.targets.map(t => t.name)).toEqual(withKeys.targets.map(t => t.name));
        for (const t of back.targets) {
            expect(typeof t.key).toBe('string');
            for (const c of t.costumes) expect(typeof c.key).toBe('string');
        }
        expect(back.targets[0].key).toBe('s_stage');
    });
});
