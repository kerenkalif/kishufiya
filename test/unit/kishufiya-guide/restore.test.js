// A start sprite put back on the platform's request (restore.js) and what the VM does with its variables.
//   npx jest test/unit/kishufiya-guide/restore
import {readRestore, restoredMessage, sameOriginUrl, runRestore, isBusy, REASONS, RESTORE_CAPS} from '../../../src/components/kishufiya-guide/restore.js';
import {CAPS} from '../../../src/components/kishufiya-guide/session.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';

const ORIGIN = 'https://kesemhacode.co.il';
const ask = {type: 'restore', session: 3, request: 9, kind: 'sprite', key: 'dragon', url: '/api/kishufiya/lesson/x/start-thing?sprite=dragon'};
const quiet = {hasGame: true, signals: {}};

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
    test.each(['carried', 'dialog', 'paint', 'running', 'restoring', 'loading'])('busy by %s: busy', name => {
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

describe('restore: no pick', () => {
    test('a sprite added while the editor is quiet is not told as the child\'s pick', () => {
        const told = [];
        const vm = {addSprite: jest.fn(() => Promise.resolve())};
        watchPicks(vm, msg => told.push(msg), () => {}, () => ({}));
        vm.kishufiyaQuiet = true;
        vm.addSprite(new ArrayBuffer(4));
        expect(told).toEqual([]);
        vm.kishufiyaQuiet = false;
        vm.addSprite(new ArrayBuffer(4));
        expect(told.map(m => m.source)).toEqual(['upload']);
    });
});

// A VM that does what the real one does as far as restore.js asks: sprites, an editing target, addSprite, deleteSprite.
const fakeVm = ({addSprite}) => {
    const vm = {
        targets: [{id: 's1', isOriginal: true, isStage: false}, {id: 'stage', isOriginal: true, isStage: true}],
        quietDuring: null
    };
    const api = {
        runtime: {targets: vm.targets, getTargetById: id => vm.targets.find(t => t.id === id)},
        editingTarget: vm.targets[0],
        addSprite: jest.fn(async bytes => {
            api.quietDuring = api.kishufiyaQuiet;
            await addSprite(vm, bytes);
            api.editingTarget = vm.targets[vm.targets.length - 1];
        }),
        deleteSprite: jest.fn(id => {
            vm.targets.splice(vm.targets.findIndex(t => t.id === id), 1);
        }),
        setEditingTarget: jest.fn(id => {
            api.editingTarget = vm.targets.find(t => t.id === id);
        })
    };
    return api;
};
const setup = (opts = {}) => {
    const log = [];
    const vm = opts.vm || fakeVm({addSprite: async v => v.targets.push({id: 'new', isOriginal: true, isStage: false})});
    const deps = {
        origin: ORIGIN,
        now: () => ({hasGame: true, signals: opts.signals || {}}),
        fetchBytes: opts.fetchBytes || jest.fn(async () => new ArrayBuffer(8)),
        vm,
        setQuiet: on => {
            vm.kishufiyaQuiet = on;
        },
        setRestoring: on => log.push(`restoring:${on}`),
        beginAdd: () => {
            log.push('begin');
            return {};
        },
        endAdd: () => log.push('project'),
        say: m => log.push(m),
        changed: () => log.push('changed'),
        timeoutMs: opts.timeoutMs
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
        expect(vm.quietDuring).toBe(true);
        expect(vm.kishufiyaQuiet).toBe(false);
        expect(vm.editingTarget.id).toBe('s1');
        expect(log).toContain('restoring:true');
        expect(log[log.length - 1]).toBe('project');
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
        expect(vm.addSprite).not.toHaveBeenCalled();
        expect(log.filter(x => x === 'project')).toHaveLength(1);
        expect(log).not.toContain('changed');
    });
    test('a fetch that hangs is aborted at the deadline: fetch', async () => {
        const hang = (url, signal) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
        const {deps, vm, log} = setup({fetchBytes: hang, timeoutMs: 20});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'fetch'});
        expect(vm.addSprite).not.toHaveBeenCalled();
    });
    test('the VM refuses the file: load, and a sprite it half added is taken out again', async () => {
        const vm = fakeVm({addSprite: async v => {
            v.targets.push({id: 'half', isOriginal: true, isStage: false});
            throw new Error('bad sprite3');
        }});
        const {deps, log} = setup({vm});
        await runRestore(ask, deps);
        expect(said(log)[0]).toMatchObject({ok: false, reason: 'load'});
        expect(vm.deleteSprite).toHaveBeenCalledWith('half');
        expect(vm.runtime.targets.map(t => t.id)).toEqual(['s1', 'stage']);
        expect(vm.editingTarget.id).toBe('s1');
        expect(vm.kishufiyaQuiet).toBeFalsy();
        expect(log.filter(x => x === 'project')).toHaveLength(1);
    });
    test('the answer comes after the add has ended: nothing arrives late', async () => {
        let ended = false;
        const vm = fakeVm({addSprite: async v => {
            await new Promise(r => setTimeout(r, 30));
            v.targets.push({id: 'new', isOriginal: true, isStage: false});
            ended = true;
        }});
        const {deps, log} = setup({vm});
        deps.say = m => log.push({...m, afterAdd: ended});
        await runRestore(ask, deps);
        expect(said(log)[0].afterAdd).toBe(true);
    });
    test.each(['carried', 'dialog', 'paint', 'running', 'restoring', 'loading'])('busy by %s: busy, nothing fetched or changed, one restored, then the game', async name => {
        const {deps, vm, log} = setup({signals: {[name]: true}});
        await runRestore(ask, deps);
        expect(said(log)).toEqual([{type: 'restored', session: 3, request: 9, ok: false, reason: 'busy'}]);
        expect(deps.fetchBytes).not.toHaveBeenCalled();
        expect(vm.addSprite).not.toHaveBeenCalled();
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
