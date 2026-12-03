// A start sprite put back on the platform's request (restore.js) and what the VM does with its variables.
//   npx jest test/unit/kishufiya-guide/restore
import {
    readRestore, restoredMessage, sameOriginUrl, runRestore, isBusy, REASONS, RESTORE_CAPS, BUSY_SIGNALS, withRestoreCap,
    changeHold, addOwned
} from '../../../src/components/kishufiya-guide/restore.js';
import {CAPS} from '../../../src/components/kishufiya-guide/session.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';
import {heard, hearWith, opens} from '../../../src/components/kishufiya-guide/session.js';

const ORIGIN = 'https://kesemhacode.co.il';
const ask = {type: 'restore', session: 3, request: 9, kind: 'sprite', key: 'dragon', url: '/api/kishufiya/lesson/x/start-thing?sprite=dragon'};
const quiet = {hasGame: true, signals: {}};
const FILE = new TextEncoder().encode('sprite.json abc.svg').buffer;
// a sprite the add makes, and one the child adds: `sameAs` - with the very same costumes (the same library sprite)
const mine = id => ({id, isOriginal: true, isStage: false, dispose: jest.fn(), sprite: {costumes: [{assetId: 'abc', name: 'a'}]}});
const childs = id => ({id, isOriginal: true, isStage: false, sprite: {costumes: [{assetId: 'zzz', name: 'z'}]}});
const sameAs = id => ({id, isOriginal: true, isStage: false, sprite: {costumes: [{assetId: 'abc', name: 'a'}]}});

describe('restore: the message', () => {
    test('the capability is the editor\'s own, the shared CAPS are untouched', () => {
        expect(RESTORE_CAPS).toEqual(['restore']);
        expect(CAPS).not.toContain('restore');
    });
    test('a sprite of the same origin goes on', () => {
        expect(readRestore(ask, quiet, ORIGIN)).toEqual({ok: true, url: `${ORIGIN}${ask.url}`, key: 'dragon'});
    });
    test('no game open: no-page, before anything else', () => {
        expect(readRestore(ask, {hasGame: false, signals: {carried: true}}, ORIGIN)).toEqual({ok: false, reason: 'no-page'});
    });
    test.each(BUSY_SIGNALS)('busy by %s: busy', name => {
        expect(isBusy({[name]: true})).toBe(true);
        expect(readRestore(ask, {hasGame: true, signals: {[name]: true}}, ORIGIN)).toEqual({ok: false, reason: 'busy'});
    });
    test('a kind this editor does not do, or no key: load', () => {
        expect(readRestore({...ask, kind: 'costume'}, quiet, ORIGIN).reason).toBe('load');
        expect(readRestore({...ask, key: ''}, quiet, ORIGIN).reason).toBe('load');
        expect(readRestore(null, quiet, ORIGIN).reason).toBe('load');
    });
    test('no url, or another origin: fetch (nothing is fetched)', () => {
        expect(readRestore({...ask, url: ''}, quiet, ORIGIN).reason).toBe('fetch');
        expect(readRestore({...ask, url: 'https://evil.example/x.sprite3'}, quiet, ORIGIN).reason).toBe('fetch');
        expect(sameOriginUrl('//evil.example/x', ORIGIN)).toBeNull();
        expect(sameOriginUrl('http://[bad', ORIGIN)).toBeNull();
    });
});

describe('restore: the answer', () => {
    test('ok carries the session, the request and the key', () => {
        expect(restoredMessage(ask, {ok: true, key: 'dragon'})).toEqual({type: 'restored', session: 3, request: 9, ok: true, spriteKey: 'dragon'});
    });
    test('a failure carries its reason, an unknown one is load', () => {
        REASONS.forEach(reason => expect(restoredMessage(ask, {ok: false, reason})).toEqual({type: 'restored', session: 3, request: 9, ok: false, reason}));
        expect(restoredMessage(ask, {ok: false, reason: 'weird'}).reason).toBe('load');
    });
    test('a message with no session or request is answered with none', () => {
        expect(restoredMessage({type: 'restore'}, {ok: false, reason: 'busy'})).toEqual({type: 'restored', ok: false, reason: 'busy'});
    });
});

// A VM that does what the real one does as far as restore.js asks: sprites, an editing target, an addSprite of the
// class that installs what it made through `this.installTargets`, deleteSprite. `add(vm, install)`: what the file's
// add does; `install(targets, failure?)` puts them in the game (and then fails, for a half add).
class FakeVm {
    constructor (add) {
        const targets = [{id: 's1', isOriginal: true, isStage: false}, {id: 'stage', isOriginal: true, isStage: true}];
        this.runtime = {targets, getTargetById: id => this.runtime.targets.find(t => t.id === id)};
        this.editingTarget = targets[0];
        this.add = add;
        this.count = {adds: 0};
        this.on = jest.fn();
        this.removeListener = jest.fn();
        this.deleteSprite = jest.fn(id => {
            this.runtime.targets.splice(this.runtime.targets.findIndex(t => t.id === id), 1);
        });
        this.setEditingTarget = jest.fn(id => {
            this.editingTarget = this.runtime.targets.find(t => t.id === id);
        });
    }
    addSprite () {
        this.count.adds += 1;
        return this.add(this, (targets, failure) => this.installTargets(targets, failure));
    }
    async installTargets (targets, failure) {
        targets.forEach(t => this.runtime.targets.push(t));
        this.editingTarget = targets[0];
        if (failure) throw failure;
    }
}
const fakeVm = ({addSprite}) => new FakeVm(async (vm, install) => addSprite(vm, install));

describe('restore: no pick', () => {
    test('the put-back sprite does not pass the picks wrapper: the lesson is told of no pick; a file of the child\'s is', async () => {
        const told = [];
        const vm = fakeVm({addSprite: (v, install) => install([mine('new')])});
        watchPicks(vm, msg => told.push(msg), () => {}, () => ({}));
        await addOwned(vm, FILE, (targets, go) => go());
        expect(vm.runtime.targets.map(t => t.id)).toContain('new');
        expect(told).toEqual([]);
        vm.addSprite(new ArrayBuffer(4));
        expect(told.map(m => m.source)).toEqual(['upload']);
    });
    test('a VM that says nothing of the sprite it adds: nothing is added', async () => {
        const plain = {addSprite: jest.fn(async () => {}), runtime: {targets: []}};
        await expect(addOwned(plain, FILE, (targets, go) => go())).rejects.toThrow();
        expect(plain.addSprite).not.toHaveBeenCalled();
    });
});

const setup = (opts = {}) => {
    const log = [];
    const vm = opts.vm || fakeVm({addSprite: (v, install) => install([mine('new')])});
    const deps = {
        origin: ORIGIN,
        now: () => (opts.nowFn ? opts.nowFn() : {hasGame: true, signals: opts.signals || {}}),
        fetchBytes: opts.fetchBytes || jest.fn(async () => FILE),
        vm,
        generation: opts.generation,
        holdChange: on => log.push(`hold:${on}`),
        restored: came => log.push({came}),
        setRestoring: on => log.push(`restoring:${on}`),
        beginAdd: () => {
            log.push('begin');
            return {};
        },
        endAdd: () => log.push('project'),
        say: m => log.push(m),
        changed: () => log.push('changed'),
        timeoutMs: opts.timeoutMs,
        loadMs: opts.loadMs
    };
    return {deps, vm, log};
};
const said = log => log.filter(x => x && x.type === 'restored');

describe('restore: a whole request', () => {
    test('ok: one restored, then changed and the game; the child keeps the sprite they edit; no pick while adding', async () => {
        const {deps, vm, log} = setup();
        expect((await runRestore(ask, deps)).ok).toBe(true);
        expect(said(log)).toEqual([{type: 'restored', session: 3, request: 9, ok: true, spriteKey: 'dragon'}]);
        expect(log.indexOf(said(log)[0])).toBeLessThan(log.indexOf('project'));
        expect(log.indexOf('changed')).toBeLessThan(log.indexOf('project'));
        expect(log.filter(x => x === 'project')).toHaveLength(1);
        expect(log.filter(x => x && x.came)).toEqual([{came: {id: 'new', name: undefined}}]);
        expect(vm.editingTarget.id).toBe('s1');
        expect(log).toContain('restoring:true');
        expect(log[log.length - 1]).toBe('project');
        expect(log.filter(x => x === 'changed')).toHaveLength(1);
    });
    test('the file is fetched from the same origin only, and the fetch gets an abort signal', async () => {
        const {deps} = setup();
        await runRestore(ask, deps);
        expect(deps.fetchBytes.mock.calls[0][0]).toBe(`${ORIGIN}${ask.url}`);
        expect(deps.fetchBytes.mock.calls[0][1]).toBeDefined();
        const other = setup();
        await runRestore({...ask, url: 'https://evil.example/a'}, other.deps);
        expect(other.deps.fetchBytes).not.toHaveBeenCalled();
        expect(said(other.log)[0].reason).toBe('fetch');
    });
    test('the fetch fails: fetch, nothing added, one restored, then the game', async () => {
        const {deps, vm, log} = setup({fetchBytes: async () => {
            throw new Error('HTTP 404');
        }});
        await runRestore(ask, deps);
        expect(said(log)).toEqual([{type: 'restored', session: 3, request: 9, ok: false, reason: 'fetch'}]);
        expect(vm.count.adds).toBe(0);
        expect(log.filter(x => x === 'project')).toHaveLength(1);
        expect(log).not.toContain('changed');
    });
    test('a fetch that hangs is aborted at the deadline: fetch', async () => {
        const hang = (url, signal) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
        const {deps, vm, log} = setup({fetchBytes: hang, timeoutMs: 20});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'fetch'});
        expect(vm.count.adds).toBe(0);
    });
    test('the VM refuses the file: load, and a sprite it half added is taken out again', async () => {
        const vm = fakeVm({addSprite: (v, install) => install([mine('half')], new Error('bad sprite3'))});
        const {deps, log} = setup({vm});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.deleteSprite).toHaveBeenCalledWith('half');
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage']);
        expect(vm.editingTarget.id).toBe('s1');
        expect(log.filter(x => x === 'project')).toHaveLength(1);
    });
    test('the answer comes after the add has ended: nothing arrives late', async () => {
        let ended = false;
        const vm = fakeVm({addSprite: async (v, install) => {
            await new Promise(r => setTimeout(r, 30));
            await install([mine('new')]);
            ended = true;
        }});
        const {deps, log} = setup({vm});
        deps.say = m => log.push({...m, afterAdd: ended});
        await runRestore(ask, deps);
        expect(said(log)[0].afterAdd).toBe(true);
    });
    test.each(BUSY_SIGNALS)('busy by %s: busy, nothing fetched or changed, one restored, then the game', async name => {
        const {deps, vm, log} = setup({signals: {[name]: true}});
        await runRestore(ask, deps);
        expect(said(log)).toEqual([{type: 'restored', session: 3, request: 9, ok: false, reason: 'busy'}]);
        expect(deps.fetchBytes).not.toHaveBeenCalled();
        expect(vm.count.adds).toBe(0);
        expect(log).not.toContain('changed');
        expect(log.filter(x => x === 'project')).toHaveLength(1);
        expect(log).not.toContain('restoring:true');
    });
    test('no game open: no-page', async () => {
        const {deps, log} = setup();
        deps.now = () => ({hasGame: false, signals: {}});
        await runRestore(ask, deps);
        expect(said(log)[0].reason).toBe('no-page');
    });
});

describe('restore: a project that runs is not busy; a sprite dragged is', () => {
    test('the signals', () => {
        expect(BUSY_SIGNALS).not.toContain('running');
        expect(isBusy({running: true})).toBe(false);
        expect(isBusy({dragging: true})).toBe(true);
        expect(isBusy({sound: true})).toBe(true);
    });
});

describe('restore: the page\'s session', () => {
    const live = {session: 5, locates: []};
    const through = msg => {
        const handled = [];
        hearWith(live, msg, () => {}, m => handled.push(m), () => {});
        return handled.filter(m => m.type === 'restore');
    };
    test('a restore of a session that is over is dropped before the editor handles it', () => {
        expect(through({...ask, session: 3})).toEqual([]);
        expect(heard(live, {...ask, session: 3}).heard).toBe('stale');
    });
    test('a live session reaches the handler', () => expect(through({...ask, session: 5})).toHaveLength(1));
    test('a restore with no session is no restore of the page\'s engine: load', () => {
        expect(readRestore({...ask, session: undefined}, quiet, ORIGIN).reason).toBe('load');
    });
    test('kishufiya.jsx has one way in: through the contract (handleGuide), never straight to the restore', () => {
        const fs = require('fs');
        const page = fs.readFileSync(`${__dirname}/../../../src/playground/kishufiya.jsx`, 'utf8');
        expect(page).not.toMatch(/msg\.type === 'restore'\) restoreSprite/);
        expect(page).toMatch(/setRestoreHandler\(restoreSprite\)/);
        // a restore before the editor is up goes the same way in (the session check), with no answer of its own
        expect(page).not.toMatch(/earlyAnswer/);
        expect(page).toMatch(/\(opens\(e\.data\.msg\) \|\| \(e\.data\.msg && e\.data\.msg\.type === 'restore'\)\)/);
    });
});

describe('restore: the welcome and the editor that is not up', () => {
    test('the welcome the contract says gets the restore cap, session.js untouched', () => {
        const welcome = heard({session: null, locates: []}, {type: 'engine-hello'}).say[0];
        expect(opens({type: 'engine-hello'})).toBe(true);
        expect(welcome.caps).not.toContain('restore');
        expect(withRestoreCap(welcome).caps).toEqual([...welcome.caps, 'restore']);
        expect(withRestoreCap(withRestoreCap(welcome)).caps.filter(c => c === 'restore')).toHaveLength(1);
        expect(withRestoreCap({type: 'other', caps: []})).toEqual({type: 'other', caps: []});
    });
    test('a game still loading (no game yet) is busy, a page with no game at all is no-page', () => {
        expect(readRestore(ask, {hasGame: false, signals: {loading: true}}, ORIGIN)).toEqual({ok: false, reason: 'busy'});
        expect(readRestore(ask, {hasGame: false, signals: {}}, ORIGIN)).toEqual({ok: false, reason: 'no-page'});
    });
    test('a foreign game (a file, "my games"): the editor says it has no game for the lesson', async () => {
        const {deps, log} = setup({nowFn: () => ({hasGame: false, signals: {}})});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'no-page'});
        expect(deps.fetchBytes).not.toHaveBeenCalled();
    });
});

describe('restore: what happens during the fetch and the add', () => {
    test('a sprite the child added during the fetch stays when the add fails, and the child keeps their new target', async () => {
        const vm = fakeVm({addSprite: async () => {
            throw new Error('bad');
        }});
        const {deps, log} = setup({
            vm,
            fetchBytes: async () => {
                vm.runtime.targets.push(childs('childs'));
                vm.editingTarget = vm.runtime.targets[vm.runtime.targets.length - 1];
                return FILE;
            }
        });
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.deleteSprite).not.toHaveBeenCalled();
        expect(vm.runtime.targets.map(t => t.id)).toContain('childs');
        expect(vm.editingTarget.id).toBe('childs');
        expect(vm.setEditingTarget).not.toHaveBeenCalled();
    });
    test('busy again right before the add (a load began during the fetch): busy, nothing added', async () => {
        let calls = 0;
        const {deps, vm, log} = setup({nowFn: () => {
            calls += 1;
            return {hasGame: true, signals: calls > 1 ? {loading: true} : {}};
        }});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'busy'});
        expect(vm.count.adds).toBe(0);
        expect(log).not.toContain('changed');
        expect(log.filter(x => x === 'project')).toHaveLength(1);
    });
    test('an add that hangs: load at the deadline, one restored, then the game', async () => {
        const vm = fakeVm({addSprite: () => new Promise(() => {})});
        const {deps, log} = setup({vm, loadMs: 20});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(log.filter(x => x === 'project')).toHaveLength(1);
    });
    test('a file read only after the timeout never enters the game, and nothing more is said', async () => {
        let release;
        const late = mine('late');
        const vm = fakeVm({addSprite: async (v, install) => {
            await new Promise(resolve => {
                release = resolve;
            });
            await install([late]);
        }});
        const {deps, log} = setup({vm, loadMs: 20});
        await runRestore(ask, deps);
        expect(said(log)).toHaveLength(1);
        release();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(vm.deleteSprite).not.toHaveBeenCalled();
        expect(late.dispose).toHaveBeenCalledTimes(1);
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage']);
        expect(vm.editingTarget.id).toBe('s1');
        expect(said(log)).toHaveLength(1);
        expect(log.filter(x => x === 'changed')).toHaveLength(0);
        expect(log.filter(x => typeof x === 'string' && x.startsWith('hold'))).toEqual([]);
    });
    test('an install that ends only after the timeout: the sprite it put in is taken out when it does', async () => {
        let release;
        const vm = fakeVm({addSprite: (v, install) => install([mine('late')])});
        vm.installTargets = async function (targets) {
            await new Promise(resolve => {
                release = resolve;
            });
            targets.forEach(t => this.runtime.targets.push(t));
            this.editingTarget = targets[0];
        };
        const {deps, log} = setup({vm, loadMs: 20});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        release();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(vm.deleteSprite).toHaveBeenCalledTimes(1);
        expect(vm.deleteSprite).toHaveBeenCalledWith('late');
        expect(vm.editingTarget.id).toBe('s1');
        expect(said(log)).toHaveLength(1);
    });
    test('the VM says ok but no sprite came in: load', async () => {
        const {deps, log} = setup({vm: fakeVm({addSprite: async () => {}})});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
    });
    test('the VM says ok and a sprite of the child\'s came in meanwhile, ours did not: load, theirs is not taken for ours', async () => {
        const vm = fakeVm({addSprite: async v => {
            v.runtime.targets.push(sameAs('childs'));
        }});
        const {deps, log} = setup({vm});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.deleteSprite).not.toHaveBeenCalled();
        expect(log.filter(x => x && x.came)).toEqual([]);
    });
    test('changes of the VM are held during the add and the removal, and released', async () => {
        const vm = fakeVm({addSprite: (v, install) => install([mine('half')], new Error('x'))});
        const {deps, log} = setup({vm});
        await runRestore(ask, deps);
        const holds = log.filter(x => typeof x === 'string' && x.startsWith('hold'));
        expect(holds.filter(h => h === 'hold:true')).toHaveLength(holds.filter(h => h === 'hold:false').length);
        expect(log).not.toContain('changed');
    });
    test('the child adds a sprite while the add runs: it stays, the restored one is the one reported', async () => {
        const vm = fakeVm({addSprite: async (v, install) => {
            v.runtime.targets.push(childs('childs'));
            await new Promise(r => setTimeout(r, 5));
            await install([mine('new')]);
        }});
        const {deps, log} = setup({vm});
        await runRestore(ask, deps);
        expect(log.filter(x => x && x.came)).toEqual([{came: {id: 'new', name: undefined}}]);
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage', 'childs', 'new']);
    });
    test('the add fails after the child added a sprite: only ours goes out', async () => {
        const vm = fakeVm({addSprite: (v, install) => {
            v.runtime.targets.push(sameAs('childs')); // the same sprite, from the library
            return install([mine('half')], new Error('x'));
        }});
        const {deps} = setup({vm});
        await runRestore(ask, deps);
        expect(vm.deleteSprite).toHaveBeenCalledTimes(1);
        expect(vm.deleteSprite).toHaveBeenCalledWith('half');
        expect(vm.runtime.targets.map(t => t.id)).toContain('childs');
    });
    test('B: the child adds the same sprite from the library after the timeout: it stays, the late one never comes in', async () => {
        let release;
        const vm = fakeVm({addSprite: async (v, install) => {
            await new Promise(resolve => {
                release = resolve;
            });
            await install([mine('late')]);
        }});
        const {deps} = setup({vm, loadMs: 20});
        await runRestore(ask, deps);
        vm.runtime.targets.push(sameAs('childs2')); // after the timeout, before the file arrives
        release();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(vm.deleteSprite).not.toHaveBeenCalled();
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage', 'childs2']);
    });
    test('the child adds a sprite after a timeout that never ends: nothing of theirs is taken out', async () => {
        const vm = fakeVm({addSprite: () => new Promise(() => {})});
        const {deps} = setup({vm, loadMs: 20});
        await runRestore(ask, deps);
        vm.runtime.targets.push(childs('childs3'));
        await new Promise(resolve => setTimeout(resolve, 20));
        expect(vm.deleteSprite).not.toHaveBeenCalled();
    });
    test('changes are held for the add only: not during the fetch, and a failed fetch holds nothing', async () => {
        const order = [];
        const {deps, log} = setup({fetchBytes: async () => {
            order.push('fetch');
            await Promise.resolve();
            return FILE;
        }});
        const hold = deps.holdChange;
        deps.holdChange = on => {
            order.push(`hold:${on}`);
            hold(on);
        };
        await runRestore(ask, deps);
        expect(order.indexOf('fetch')).toBeLessThan(order.indexOf('hold:true'));
        expect(order.filter(x => x === 'hold:true')).toHaveLength(order.filter(x => x === 'hold:false').length);
        const failed = setup({fetchBytes: async () => {
            throw new Error('x');
        }});
        const spy = jest.fn();
        failed.deps.holdChange = spy;
        await runRestore(ask, failed.deps);
        expect(spy).not.toHaveBeenCalled();
        expect(log).toBeDefined();
    });
});

describe('restore: one in flight, another game, the child\'s change', () => {
    const hanging = () => {
        const gate = {};
        const vm = fakeVm({addSprite: (v, install) => install([mine(`r${v.count.adds}`)])});
        const own = FakeVm.prototype.installTargets;
        // the first install hangs until released, later ones go straight in
        vm.installTargets = async function (targets) {
            if (!gate.used) {
                gate.used = true;
                await new Promise(resolve => {
                    gate.release = resolve;
                });
            }
            return own.call(this, targets);
        };
        return {vm, gate};
    };
    test('A: restoring stays on after the timeout until the late add settles; a second request meanwhile is busy', async () => {
        const {vm, gate} = hanging();
        let restoring = false;
        const first = setup({vm, loadMs: 20, nowFn: () => ({hasGame: true, signals: {restoring}})});
        first.deps.setRestoring = on => {
            restoring = on;
        };
        await runRestore(ask, first.deps);
        expect(said(first.log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(restoring).toBe(true);
        const second = setup({vm, nowFn: () => ({hasGame: true, signals: {restoring}})});
        await runRestore({...ask, request: 10}, second.deps);
        expect(said(second.log)).toEqual([{type: 'restored', session: 3, request: 10, ok: false, reason: 'busy'}]);
        expect(vm.count.adds).toBe(1);
        gate.release();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(restoring).toBe(false);
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage']);
        // and now a restore goes in, once
        const third = setup({vm, nowFn: () => ({hasGame: true, signals: {restoring}})});
        third.deps.setRestoring = on => {
            restoring = on;
        };
        expect((await runRestore({...ask, request: 11}, third.deps)).ok).toBe(true);
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage', 'r2']);
    });
    test('A: even with no busy check, a late first add takes out only its own sprite, never the second restore\'s', async () => {
        const {vm, gate} = hanging();
        const first = setup({vm, loadMs: 20});
        await runRestore(ask, first.deps);
        const second = setup({vm});
        expect((await runRestore({...ask, request: 10}, second.deps)).ok).toBe(true);
        gate.release();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage', 'r2']);
    });
    test('C: another game loaded during the fetch: load, nothing added', async () => {
        let game = 1;
        const {deps, vm, log} = setup({generation: () => game, fetchBytes: async () => {
            game = 2;
            return FILE;
        }});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.count.adds).toBe(0);
    });
    test('C: another game loaded while the file is read: what was read never enters the new game', async () => {
        let game = 1;
        const read = mine('old');
        const vm = fakeVm({addSprite: async (v, install) => {
            await new Promise(r => setTimeout(r, 5));
            game = 2;
            vm.runtime.targets = [{id: 'stage2', isStage: true, isOriginal: true}, sameAs('start')]; // the new game
            vm.editingTarget = vm.runtime.targets[1];
            await install([read]);
        }});
        const {deps, log} = setup({vm, generation: () => game});
        await runRestore(ask, deps);
        expect(said(log)).toEqual([{type: 'restored', session: 3, request: 9, ok: false, reason: 'load'}]);
        expect(vm.editingTarget.id).toBe('start');
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['stage2', 'start']);
        expect(vm.deleteSprite).not.toHaveBeenCalled();
        expect(vm.setEditingTarget).not.toHaveBeenCalled();
        expect(read.dispose).toHaveBeenCalledTimes(1);
        expect(log).not.toContain('changed');
    });
    test('C: another game loaded during the install: only our own sprite goes out of it, its start sprite stays', async () => {
        let game = 1;
        const vm = fakeVm({addSprite: (v, install) => install([mine('ours')])});
        vm.installTargets = async function (targets) {
            await new Promise(r => setTimeout(r, 5));
            game = 2;
            this.runtime.targets = [{id: 'stage2', isStage: true, isOriginal: true}, sameAs('start')];
            targets.forEach(t => this.runtime.targets.push(t));
            this.editingTarget = targets[0];
        };
        const {deps, log} = setup({vm, generation: () => game});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.deleteSprite).toHaveBeenCalledTimes(1);
        expect(vm.deleteSprite).toHaveBeenCalledWith('ours');
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['stage2', 'start']);
        expect(log.filter(x => x && x.came)).toEqual([]);
    });
    test('the child selects another sprite while the file is read: they stay on it after the add', async () => {
        const vm = fakeVm({addSprite: async (v, install) => {
            vm.runtime.targets.push(childs('other'));
            vm.editingTarget = vm.runtime.targets[vm.runtime.targets.length - 1];
            await install([mine('new')]);
        }});
        const {deps} = setup({vm});
        expect((await runRestore(ask, deps)).ok).toBe(true);
        expect(vm.editingTarget.id).toBe('other');
    });
    test('changeHold: a change heard while held is said again when the last hold ends; none heard, none said', () => {
        const replay = jest.fn();
        const held = changeHold(replay);
        expect(held.heard()).toBe(false); // not held: the change goes its own way
        held.hold(true);
        held.hold(true);
        expect(held.heard()).toBe(true);
        held.hold(false);
        expect(replay).not.toHaveBeenCalled();
        held.hold(false);
        expect(replay).toHaveBeenCalledTimes(1);
        held.hold(true);
        held.hold(false);
        expect(replay).toHaveBeenCalledTimes(1);
        held.hold(false); // one release too many holds nothing back later
        expect(held.heard()).toBe(false);
    });
    test('E: the child changes the game while a hanging install is held: said again at the deadline, the add failed', async () => {
        const {vm} = hanging();
        const replay = jest.fn();
        const held = changeHold(replay);
        const {deps, log} = setup({vm, loadMs: 30});
        deps.holdChange = held.hold;
        const run = runRestore(ask, deps);
        await new Promise(resolve => setTimeout(resolve, 10));
        expect(held.heard()).toBe(true); // the child moved a block: held back for now
        expect(replay).not.toHaveBeenCalled();
        await run;
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(replay).toHaveBeenCalledTimes(1);
        expect(held.heard()).toBe(false); // a never-ending add holds nothing after its deadline
    });
    test('E: while the file is only read (no install yet) nothing is held: the child\'s change goes its own way', async () => {
        const vm = fakeVm({addSprite: () => new Promise(() => {})});
        const held = changeHold(() => {});
        const {deps} = setup({vm, loadMs: 30});
        deps.holdChange = held.hold;
        const run = runRestore(ask, deps);
        await new Promise(resolve => setTimeout(resolve, 10));
        expect(held.heard()).toBe(false);
        await run;
    });
    test('kishufiya.jsx: the change is held through changeHold and said again; every loaded game moves the generation', () => {
        const fs = require('fs');
        const page = fs.readFileSync(`${__dirname}/../../../src/playground/kishufiya.jsx`, 'utf8');
        expect(page).toMatch(/if \(loading \|\| changes\.heard\(\)\) return;/);
        expect(page).toMatch(/holdChange: changes\.hold/);
        expect(page).toMatch(/generation: \(\) => gameCount/);
        expect(page).toMatch(/RUNTIME_DISPOSED/);
        expect(page).not.toMatch(/heldChanges/);
    });
});
