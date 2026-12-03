// A put-back start sprite through the real VM: a real .sprite3 zip with costumes, a name that is taken, and the history
// (delete, restore by the lesson, undo: never two copies).
//   npx jest test/unit/kishufiya-guide/restore-world
import VirtualMachine from 'scratch-vm';
import JSZip from 'jszip';
import {runRestore, changeHold} from '../../../src/components/kishufiya-guide/restore.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';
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
const idsOf = vm => sprites(vm).map(t => t.id);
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
    });
    test('the lesson is told of no pick: the put-back sprite does not pass the picks wrapper', async () => {
        const vm = await newVm();
        const told = [];
        watchPicks(vm, msg => told.push(msg), () => {}, () => ({}));
        const {deps} = depsFor(vm, await sprite3('Dragon'));
        expect((await runRestore(ask, deps)).ok).toBe(true);
        expect(told).toEqual([]);
        await vm.addSprite(await sprite3('Cat', ['c'], 5)); // a file of the child's own is a pick
        expect(told.map(m => m.source)).toEqual(['upload']);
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

// The sprite this restore made is the target the VM's add created (restore.js addOwned): the cases a costume's md5 or
// "it was not there before" got wrong, through the real VM.
describe('one owner for the sprite this restore made (real VM)', () => {
    const tick = ms => new Promise(resolve => setTimeout(resolve, ms));
    const gate = () => {
        const g = {};
        g.open = new Promise(resolve => {
            g.release = resolve;
        });
        return g;
    };
    // the first add's file is read slowly (the hang is before anything enters the game)
    const slowRead = (vm, g) => {
        const own = Object.getPrototypeOf(vm)._addSprite3;
        let used = false;
        vm._addSprite3 = function (...args) {
            if (used) return own.apply(this, args);
            used = true;
            return g.open.then(() => own.apply(this, args));
        };
    };
    // the first install hangs (the VM waits for its extensions) before the sprite enters the game
    const slowInstall = (vm, g) => {
        const own = vm.extensionManager.allAsyncExtensionsLoaded.bind(vm.extensionManager);
        let used = false;
        vm.extensionManager.allAsyncExtensionsLoaded = () => {
            if (used) return own();
            used = true;
            return g.open.then(own);
        };
    };
    const generationOf = vm => {
        let game = 0;
        vm.runtime.on('RUNTIME_DISPOSED', () => {
            game += 1;
        });
        return () => game;
    };
    const gameWith = async name => {
        const zip = await JSZip.loadAsync(await sprite3(name));
        const sprite = JSON.parse(await zip.file('sprite.json').async('string'));
        return JSON.stringify({
            targets: [{
                isStage: true, name: 'Stage', currentCostume: 0, costumes: [], sounds: [], layerOrder: 0, volume: 100,
                variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}
            }, {...sprite, layerOrder: 1}],
            monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
        });
    };
    const answers = log => log.filter(x => x && x.type === 'restored');

    test.each([['the file is read late', slowRead], ['the install ends late', slowInstall]])(
        'A: the first add outlives its deadline (%s), a second restore succeeds: the late one never takes its sprite',
        async (title, slow) => {
            const vm = await newVm();
            const g = gate();
            slow(vm, g);
            const bytes = await sprite3('Dragon');
            const first = depsFor(vm, bytes, {loadMs: 30});
            await runRestore(ask, first.deps);
            expect(answers(first.log)[0]).toMatchObject({ok: false, reason: 'load'});
            const second = depsFor(vm, bytes);
            expect((await runRestore({...ask, request: 2}, second.deps)).ok).toBe(true);
            const kept = idsOf(vm);
            g.release();
            await tick(100);
            expect(idsOf(vm)).toEqual(kept);
            expect(kept).toHaveLength(1);
            expect(namesOf(vm)).toEqual(['Dragon']);
        }
    );
    test('A: the restore is in flight until the late add settles: restoring stays on, then goes off', async () => {
        const vm = await newVm();
        const g = gate();
        slowInstall(vm, g);
        let restoring = false;
        const {deps} = depsFor(vm, await sprite3('Dragon'), {
            loadMs: 30,
            setRestoring: on => {
                restoring = on;
            }
        });
        await runRestore(ask, deps);
        expect(restoring).toBe(true);
        g.release();
        await tick(100);
        expect(restoring).toBe(false);
        expect(idsOf(vm)).toEqual([]);
    });
    test.each([['the file is read late', slowRead], ['the install ends late', slowInstall]])(
        'B: after the timeout the child adds the same sprite from the library (%s): their copy stays, ours never does',
        async (title, slow) => {
            const vm = await newVm();
            const g = gate();
            slow(vm, g);
            const bytes = await sprite3('Dragon');
            const {deps} = depsFor(vm, bytes, {loadMs: 30});
            await runRestore(ask, deps);
            await vm.addSprite(bytes); // the child's own add, the very same costumes
            const [childs] = sprites(vm);
            vm.setEditingTarget(childs.id);
            g.release();
            await tick(100);
            expect(idsOf(vm)).toEqual([childs.id]);
            expect(vm.editingTarget.id).toBe(childs.id);
        }
    );
    test('C: a game with the same start sprite is loaded while the file is read: nothing of ours enters it', async () => {
        const vm = await newVm();
        const g = gate();
        slowRead(vm, g);
        const {deps, log} = depsFor(vm, await sprite3('Dragon'), {generation: generationOf(vm)});
        const run = runRestore(ask, deps);
        await tick(20);
        await vm.loadProject(await gameWith('Dragon'));
        const [start] = sprites(vm);
        g.release();
        expect((await run).ok).toBe(false);
        expect(answers(log)).toEqual([{type: 'restored', session: 1, request: 1, ok: false, reason: 'load'}]);
        expect(idsOf(vm)).toEqual([start.id]);
        expect(vm.editingTarget.id).toBe(start.id);
        expect(log).not.toContain('changed');
    });
    test('C: the game is loaded during the install: only our own sprite goes out of the new game', async () => {
        const vm = await newVm();
        const g = gate();
        slowInstall(vm, g);
        const {deps, log} = depsFor(vm, await sprite3('Dragon'), {generation: generationOf(vm)});
        const run = runRestore(ask, deps);
        await tick(20);
        await vm.loadProject(await gameWith('Dragon'));
        const [start] = sprites(vm);
        g.release();
        expect((await run).ok).toBe(false);
        expect(answers(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(idsOf(vm)).toEqual([start.id]);
        expect(namesOf(vm)).toEqual(['Dragon']);
    });
    test('C: a game loaded during the fetch: load, the new game is untouched', async () => {
        const vm = await newVm();
        const bytes = await sprite3('Dragon');
        const game = await gameWith('Dragon');
        const {deps, log} = depsFor(vm, bytes, {
            generation: generationOf(vm),
            fetchBytes: async () => {
                await vm.loadProject(game);
                return bytes;
            }
        });
        await runRestore(ask, deps);
        expect(answers(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(namesOf(vm)).toEqual(['Dragon']);
    });
    test('D: a bitmap of resolution 1 (the VM gives its costume another assetId): a half add is removed, asking again leaves one copy', async () => {
        const vm = await newVm();
        const zip = new JSZip();
        const assetId = 'b'.repeat(32);
        zip.file(`${assetId}.png`, new Uint8Array([137, 80, 78, 71]));
        zip.file('sprite.json', JSON.stringify({
            isStage: false, name: 'Photo', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
            currentCostume: 0, sounds: [], volume: 100, visible: true, x: 0, y: 0, size: 100, direction: 90,
            draggable: false, rotationStyle: 'all around',
            costumes: [{name: 'p', bitmapResolution: 1, dataFormat: 'png', assetId, md5ext: `${assetId}.png`, rotationCenterX: 1, rotationCenterY: 1}]
        }));
        const bytes = await zip.generateAsync({type: 'arraybuffer'});
        // what load-costume.js does to such a costume where there is a renderer (none in this run): another assetId,
        // one the file's bytes do not name
        const install = vm.installTargets.bind(vm);
        vm.installTargets = (targets, ...rest) => {
            targets.forEach(t => t.sprite.costumes.forEach(c => {
                c.assetId = 'c'.repeat(32);
                c.md5 = `${c.assetId}.png`;
            }));
            return install(targets, ...rest);
        };
        // the add fails after the sprite entered the game
        const update = vm.emitWorkspaceUpdate.bind(vm);
        let failed = false;
        vm.emitWorkspaceUpdate = () => {
            if (failed) return update();
            failed = true;
            expect(sprites(vm)).toHaveLength(1); // the half add is in
            throw new Error('the install broke');
        };
        const first = depsFor(vm, bytes);
        await runRestore(ask, first.deps);
        expect(answers(first.log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(idsOf(vm)).toEqual([]);
        const second = depsFor(vm, bytes);
        expect((await runRestore({...ask, request: 2}, second.deps)).ok).toBe(true);
        expect(namesOf(vm)).toEqual(['Photo']);
        expect(sprites(vm)[0].sprite.costumes[0].assetId).toBe('c'.repeat(32));
    });
    // the editor's wiring (kishufiya.jsx): a change of the VM is the child's unless held, and a held one is said again
    const wired = vm => {
        const seen = {marked: 0, replayed: 0};
        const held = changeHold(() => {
            seen.replayed += 1;
            seen.marked += 1;
        });
        vm.on('PROJECT_CHANGED', () => {
            if (held.heard()) return;
            seen.marked += 1;
        });
        return {seen, held};
    };
    test('E: the child moves a block during a hanging install: the game is marked changed when the hold ends, though the add failed', async () => {
        const vm = await newVm();
        const g = gate();
        slowInstall(vm, g);
        const {seen, held} = wired(vm);
        const {deps, log} = depsFor(vm, await sprite3('Dragon'), {loadMs: 60, holdChange: held.hold});
        const run = runRestore(ask, deps);
        await tick(20);
        vm.runtime.emitProjectChanged(); // the child's change
        expect(seen.marked).toBe(0); // held back, not lost
        await run;
        expect(answers(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(seen.marked).toBe(1);
        expect(log).not.toContain('changed');
        vm.runtime.emitProjectChanged(); // nothing is held after the deadline
        expect(seen.marked).toBe(2);
        g.release();
        await tick(100);
        expect(idsOf(vm)).toEqual([]);
    });
    test('E: while the file is only read nothing is held: the child\'s change is marked at once', async () => {
        const vm = await newVm();
        const g = gate();
        slowRead(vm, g);
        const {seen, held} = wired(vm);
        const {deps} = depsFor(vm, await sprite3('Dragon'), {loadMs: 60, holdChange: held.hold});
        const run = runRestore(ask, deps);
        await tick(20);
        vm.runtime.emitProjectChanged();
        expect(seen.marked).toBe(1);
        await run;
        expect(seen.replayed).toBe(0);
        g.release();
        await tick(100);
        expect(idsOf(vm)).toEqual([]);
        expect(seen.marked).toBe(1); // a file read late changes nothing
    });
    test('a restore that works: every change of the VM\'s own add is held, none passes as the child\'s before the answer', async () => {
        const vm = await newVm();
        const {seen, held} = wired(vm);
        const {deps, log} = depsFor(vm, await sprite3('Dragon'), {holdChange: held.hold});
        let markedAtAnswer = null;
        deps.say = m => {
            markedAtAnswer = seen.marked - seen.replayed;
            log.push(m);
        };
        expect((await runRestore(ask, deps)).ok).toBe(true);
        expect(markedAtAnswer).toBe(0);
        expect(seen.replayed).toBe(1);
    });
    test('a file that is no sprite and a child who did nothing: nothing is marked changed', async () => {
        const vm = await newVm();
        const {seen, held} = wired(vm);
        const {deps} = depsFor(vm, new TextEncoder().encode('not a zip').buffer, {holdChange: held.hold});
        await runRestore(ask, deps);
        expect(seen.marked).toBe(0);
    });
});
