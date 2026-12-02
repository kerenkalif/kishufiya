// A put-back start sprite through the real VM: a real .sprite3 zip with costumes, a name that is taken, and the history
// (delete, restore by the lesson, undo: never two copies).
//   npx jest test/unit/kishufiya-guide/restore-world
import VirtualMachine from 'scratch-vm';
import JSZip from 'jszip';
import {runRestore} from '../../../src/components/kishufiya-guide/restore.js';
import {history} from '../../../src/lib/kishufiya-history.js';
import {setMenus} from '../../../src/lib/kishufiya-menus.js';
import {recordSpriteDeletion, recordSpriteRestored, recordItemDeletion, looksOf, forgetMenuSprite} from '../../../src/lib/kishufiya-deletions.js';

jest.setTimeout(60000); // the first VM of a busy run is slow to start
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#f00"/></svg>';

// a sprite3: sprite.json and the costume files, as the editor exports one
const sprite3 = async (name, costumes = ['a', 'b'], seed = 0) => {
    const zip = new JSZip();
    const list = costumes.map((costumeName, i) => {
        const assetId = `${String((i + seed) % 10).repeat(32)}`;
        zip.file(`${assetId}.svg`, SVG.replace('#f00', `#${i}${i}${i}`));
        return {name: costumeName, bitmapResolution: 1, dataFormat: 'svg', assetId, md5ext: `${assetId}.svg`, rotationCenterX: 5, rotationCenterY: 5};
    });
    zip.file('sprite.json', JSON.stringify({
        isStage: false, name, variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0,
        costumes: list, sounds: [], volume: 100, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false,
        rotationStyle: 'all around'
    }));
    return zip.generateAsync({type: 'arraybuffer'});
};

const newVm = async () => {
    const vm = new VirtualMachine();
    await vm.loadProject(JSON.stringify({
        targets: [{
            isStage: true, name: 'Stage', currentCostume: 0, costumes: [], sounds: [], layerOrder: 0, volume: 100,
            variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}
        }],
        monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
    }));
    return vm;
};
const sprites = vm => vm.runtime.targets.filter(t => t.isOriginal && !t.isStage);
const namesOf = vm => sprites(vm).map(t => t.getName());

const depsFor = (vm, bytes, extra = {}) => {
    const log = [];
    return {
        log,
        deps: {
            origin: 'https://x.test',
            now: () => ({hasGame: true, signals: {}}),
            fetchBytes: async () => bytes,
            vm,
            setRestoring: () => {},
            setQuiet: on => {
                vm.kishufiyaQuiet = on;
            },
            holdChange: () => {},
            beginAdd: () => ({}),
            endAdd: () => log.push('project'),
            say: m => log.push(m),
            restored: () => {},
            changed: () => log.push('changed'),
            ...extra
        }
    };
};
const ask = {type: 'restore', session: 1, request: 1, kind: 'sprite', key: 'dragon', url: '/x'};

describe('a real sprite3', () => {
    test('a zip with costumes goes in through the VM: one restored ok, the sprite has its costumes', async () => {
        const vm = await newVm();
        const {deps, log} = depsFor(vm, await sprite3('Dragon'));
        const result = await runRestore(ask, deps);
        expect(result.ok).toBe(true);
        expect(namesOf(vm)).toEqual(['Dragon']);
        expect(sprites(vm)[0].sprite.costumes.map(c => c.name)).toEqual(['a', 'b']);
        expect(log.filter(x => x && x.type === 'restored')).toHaveLength(1);
        expect(vm.kishufiyaQuiet).toBe(false);
    });
    test('a name that is taken: the restored sprite is renamed by the VM (one more copy of the name never)', async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('דמות1'));
        const {deps} = depsFor(vm, await sprite3('דמות1'));
        let came = null;
        deps.restored = c => {
            came = c;
        };
        await runRestore(ask, deps);
        expect(namesOf(vm)).toHaveLength(2);
        expect(new Set(namesOf(vm)).size).toBe(2);
        // reported by the run: the name the restored sprite got
        process.stdout.write(`CLASH-NAME ${JSON.stringify(namesOf(vm))}\n`);
        expect(came.name).not.toBe('דמות1');
    });
    test('a file that is not a sprite: load, nothing left behind', async () => {
        const vm = await newVm();
        const {deps, log} = depsFor(vm, new TextEncoder().encode('not a zip').buffer);
        await runRestore(ask, deps);
        expect(log.find(x => x && x.type === 'restored')).toMatchObject({ok: false, reason: 'load'});
        expect(namesOf(vm)).toEqual([]);
    });
});

describe('delete, restore by the lesson, undo: never two copies', () => {
    beforeEach(() => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, true);
    });
    const play = async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('Dragon'));
        const id = sprites(vm)[0].id;
        const deleted = looksOf(vm.runtime.getTargetById(id));
        const restore = vm.deleteSprite(id);
        recordSpriteDeletion(vm, id, 'Dragon', restore, () => {}, deleted);
        expect(namesOf(vm)).toEqual([]);
        const menu = jest.fn();
        const {deps, log} = depsFor(vm, await sprite3('Dragon'));
        deps.restored = came => recordSpriteRestored(vm, came, menu);
        await runRestore(ask, deps);
        return {vm, menu, log};
    };
    test('the deleted sprite\'s own restore entry and the Edit menu\'s are dropped', async () => {
        const {vm, menu} = await play();
        expect(namesOf(vm)).toEqual(['Dragon']);
        expect(menu).toHaveBeenCalledTimes(1);
        expect(history.projectSize().undo).toBe(1);
        const next = history.peek().undo;
        expect(next.added).toBe(true);
    });
    test('undo takes out only the restored sprite, a second undo has nothing to bring back, redo puts it in once', async () => {
        const {vm} = await play();
        expect(await history.run(false)).toBe(true);
        expect(namesOf(vm)).toEqual([]);
        expect(await history.run(false)).toBe(false); // no second copy to restore
        expect(namesOf(vm)).toEqual([]);
        expect(await history.run(true)).toBe(true);
        expect(namesOf(vm)).toEqual(['Dragon']);
        expect(await history.run(true)).toBe(false);
        expect(namesOf(vm)).toEqual(['Dragon']);
    });
    test('with the undo bar off only the Edit menu is dropped', async () => {
        history.clear();
        setMenus('child', true, false);
        const vm = await newVm();
        await vm.addSprite(await sprite3('Dragon'));
        const id = sprites(vm)[0].id;
        const deleted = looksOf(vm.runtime.getTargetById(id));
        recordSpriteDeletion(vm, id, 'Dragon', vm.deleteSprite(id), () => {}, deleted);
        const menu = jest.fn();
        const {deps} = depsFor(vm, await sprite3('Dragon'));
        deps.restored = came => recordSpriteRestored(vm, came, menu);
        await runRestore(ask, deps);
        expect(menu).toHaveBeenCalledTimes(1);
        expect(history.projectSize()).toEqual({undo: 0, redo: 0});
    });
    test('another sprite deleted since: the Edit menu holds that one, and it is left alone', async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('Dragon'));
        await vm.addSprite(await sprite3('Cat', ['c', 'd'], 5));
        const [dragon, cat] = sprites(vm).map(t => t.id);
        const [dragonT, catT] = [dragon, cat].map(id => looksOf(vm.runtime.getTargetById(id)));
        recordSpriteDeletion(vm, dragon, 'Dragon', vm.deleteSprite(dragon), () => {}, dragonT);
        recordSpriteDeletion(vm, cat, 'Cat', vm.deleteSprite(cat), () => {}, catT);
        const menu = jest.fn();
        const {deps} = depsFor(vm, await sprite3('Dragon'));
        deps.restored = came => recordSpriteRestored(vm, came, menu);
        await runRestore(ask, deps);
        expect(menu).not.toHaveBeenCalled(); // the menu's restore is Cat's
        expect(history.projectSize().undo).toBe(2); // Cat's deletion and the restore of Dragon
    });
});

describe('which deleted sprite came back: by looks, never by name', () => {
    beforeEach(() => {
        history.clear();
        forgetMenuSprite();
        setMenus('child', true, true);
    });
    const deleteIt = (vm, id, name) => {
        const looks = looksOf(vm.runtime.getTargetById(id));
        recordSpriteDeletion(vm, id, name, vm.deleteSprite(id), () => {}, looks);
    };
    const restoreWith = async (vm, bytes, menu) => {
        const {deps} = depsFor(vm, bytes);
        deps.restored = came => recordSpriteRestored(vm, came, menu);
        await runRestore(ask, deps);
    };
    test('a start sprite the child renamed: its undo entry is dropped, no second copy', async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('Dragon'));
        vm.renameSprite(sprites(vm)[0].id, 'Fire');
        deleteIt(vm, sprites(vm)[0].id, 'Fire');
        const menu = jest.fn();
        await restoreWith(vm, await sprite3('Dragon'), menu);
        expect(menu).toHaveBeenCalledTimes(1);
        expect(history.projectSize().undo).toBe(1); // only the restore itself
        expect(history.peek().undo.added).toBe(true);
    });
    test('two painted sprites named דמות1 and דמות2: restoring one leaves the other undo entry', async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('דמות1', ['p'], 1));
        await vm.addSprite(await sprite3('דמות2', ['p'], 2));
        const [one, two] = sprites(vm).map(t => t.id);
        deleteIt(vm, one, 'דמות1');
        deleteIt(vm, two, 'דמות2');
        const menu = jest.fn();
        await restoreWith(vm, await sprite3('דמות1', ['p'], 1), menu);
        expect(menu).not.toHaveBeenCalled(); // the menu holds דמות2
        expect(history.projectSize().undo).toBe(2); // דמות2's deletion and the restore
        const names = [];
        for (let i = 0; i < 2; i++) {
            names.push(history.peek().undo.name);
            await history.run(false);
        }
        expect(names).toEqual(['דמות1', 'דמות2']);
        expect(namesOf(vm)).toEqual(['דמות2']);
    });
    test('sprite deleted, then a costume deleted, then the sprite restored: the costume Edit-menu restore stays', async () => {
        const vm = await newVm();
        await vm.addSprite(await sprite3('Dragon'));
        await vm.addSprite(await sprite3('Cat', ['c', 'd'], 5));
        const [dragon, cat] = sprites(vm).map(t => t.id);
        deleteIt(vm, dragon, 'Dragon');
        const catTarget = vm.runtime.getTargetById(cat);
        const costume = catTarget.sprite.costumes[0];
        vm.setEditingTarget(cat);
        recordItemDeletion(vm, 'Costume', costume, catTarget, vm.deleteCostume(0));
        const menu = jest.fn();
        await restoreWith(vm, await sprite3('Dragon'), menu);
        expect(menu).not.toHaveBeenCalled(); // the menu now holds the costume
        expect(history.projectSize().undo).toBe(1); // the restore: the deleted sprite's own entry is gone
        expect(history.sizeOf(cat).undo).toBe(1); // the child's costume deletion is kept
    });
});
