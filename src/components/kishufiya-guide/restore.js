// A start sprite put back on the platform's request (platform U7 plan, card U7d).
// The page says {type:'restore', session, request, kind:'sprite', key, url} and the editor answers
// {type:'restored', session, request, ok, reason?, spriteKey?} and then, as after every add, the game (`project`).
// The capability is RESTORE_CAPS, said on 'editor-ready' next to session.js's CAPS (the same file in every editor).
// Every decision is here and pure of the page: kishufiya.jsx hands in the editor's signals and its doing (`deps`).
// - exactly one `restored` per request, then the game, on every path (a failure too);
// - only a file of this page's own origin, fetched with no redirect;
// - busy (a block dragged, a window or paint editor open, project running, another restore, a load): nothing
//   is changed and the answer is 'busy';
// - a failure leaves nothing behind: a sprite half added is deleted, the editing target stays;
// - the VM is told `kishufiyaQuiet` for the add: a sprite put back is never the child's pick (picks.js).
// Reasons: 'fetch' (the file did not come), 'load' (the VM did not take it, or the message is not one this editor
// does),
// 'no-page' (no game is open here), 'busy'.
export const RESTORE_CAPS = Object.freeze(['restore']);
export const RESTORE_TIMEOUT_MS = 20000; // the file's fetch
export const RESTORE_LOAD_MS = 20000; // the VM's taking it
export const REASONS = Object.freeze(['fetch', 'load', 'no-page', 'busy']);

const numbered = value => typeof value === 'number' && Number.isFinite(value);
const filled = value => typeof value === 'string' && value !== '';

// Only a file of this page's own origin is fetched: the url is the platform's, a relative path or the same origin.
export const sameOriginUrl = (url, origin) => {
    if (!filled(url)) return null;
    try {
        const resolved = new URL(url, origin);
        return resolved.origin === origin ? resolved.href : null;
    } catch (e) {
        return null;
    }
};

// Anything the child is doing now, or this editor is in the middle of:
// `signals` {carried, dragging, dialog, paint, sound, restoring, loading}
// A running project is NOT busy: adding a sprite while the game runs is normal.
// carried: a block dragged; dragging: a sprite dragged on the stage; paint / sound: the costumes / sounds tab is open.
export const BUSY_SIGNALS = Object.freeze(['carried', 'dragging', 'dialog', 'paint', 'sound', 'restoring', 'loading']);
export const isBusy = signals => Boolean(signals) && BUSY_SIGNALS.some(name => Boolean(signals[name]));

// -> {ok: true, url, key} to go on, or {ok: false, reason} for the answer. `now`: {hasGame, signals}
export const readRestore = (msg, now, origin) => {
    if (!now.hasGame) return {ok: false, reason: 'no-page'};
    if (isBusy(now.signals)) return {ok: false, reason: 'busy'};
    // a message of no session is not the page's engine: the session check (session.js) lets only a live session through
    if (!msg || !numbered(msg.session) || msg.kind !== 'sprite' || !filled(msg.key)) return {ok: false, reason: 'load'};
    const url = sameOriginUrl(msg.url, origin);
    if (!url) return {ok: false, reason: 'fetch'};
    return {ok: true, url, key: msg.key};
};

// The answer to `msg`: its session and request as they came. `spriteKey` is the key the page asked for: the
// platform's check pairs the sprite by its pictures, so the key is the page's own, handed back, never read from the VM.
export const restoredMessage = (msg, result) => {
    const said = {type: 'restored'};
    if (msg && numbered(msg.session)) said.session = msg.session;
    if (msg && numbered(msg.request)) said.request = msg.request;
    if (result.ok) return {...said, ok: true, spriteKey: result.key};
    return {...said, ok: false, reason: REASONS.includes(result.reason) ? result.reason : 'load'};
};

// The welcome the contract says to the opening (session.js) carries the shared caps; this editor adds its own.
export const withRestoreCap = message => {
    if (!message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...RESTORE_CAPS.filter(cap => !message.caps.includes(cap))]};
};

// The answer for a restore that arrived where no game is ready to take it: before the editor is up (busy while a game
// loads, else no-page). The page hears one `restored` for every request.
export const earlyAnswer = (msg, loading) => restoredMessage(msg, {ok: false, reason: loading ? 'busy' : 'no-page'});

// The name a sprite has once its trailing digits (the editor's rename on a clash: דמות1 -> דמות2) are taken off.
export const baseName = name => String(name || '').replace(/\d+$/, '');

const spriteIds = vm => vm.runtime.targets.filter(t => t.isOriginal && !t.isStage).map(t => t.id);

// Does one restore. deps: {origin, now: () => {hasGame, signals}, fetchBytes(url, signal) -> ArrayBuffer, vm,
// setRestoring(on), setQuiet(on) (the VM add is no pick), holdChange(on) (the add and the removal of a half add mark
// nothing changed), beginAdd() -> add, endAdd(add) (the game is said), say(message) (the `restored`),
// restored({id, name}) (the sprite that came in: the editor's history), changed(), timeoutMs, loadMs}
export const runRestore = async (msg, deps) => {
    let answered = false;
    const finish = result => {
        if (answered) return;
        answered = true;
        deps.say(restoredMessage(msg, result));
    };
    const read = readRestore(msg, deps.now(), deps.origin);
    if (!read.ok) {
        finish(read);
        deps.endAdd(deps.beginAdd()); // the game is said after the answer on every path
        return read;
    }
    const {vm} = deps;
    deps.setRestoring(true);
    deps.holdChange(true);
    const add = deps.beginAdd();
    let result = {ok: false, reason: 'load'};
    let came = null;
    // a sprite that came in since `before` goes out again (a half add, or one that arrived after the answer)
    const takeOut = before => {
        deps.holdChange(true);
        try {
            const added = spriteIds(vm).filter(id => !before.has(id));
            added.forEach(id => {
                try {
                    vm.deleteSprite(id);
                } catch (e) {
                    // ignored: the sprite was not there to delete
                }
            });
        } finally {
            deps.holdChange(false);
        }
    };
    try {
        let bytes = null;
        const control = new AbortController();
        const timer = setTimeout(() => control.abort(), deps.timeoutMs || RESTORE_TIMEOUT_MS);
        try {
            bytes = await deps.fetchBytes(read.url, control.signal);
        } catch (e) {
            result = {ok: false, reason: 'fetch'};
        } finally {
            clearTimeout(timer);
        }
        if (bytes) {
            // the child may have started something during the fetch: looked at again, right before the add
            const now = deps.now();
            if (!now.hasGame || isBusy({...now.signals, restoring: false})) {
                result = {ok: false, reason: now.hasGame ? 'busy' : 'no-page'};
            } else {
                const before = new Set(spriteIds(vm));
                const owner = vm.editingTarget;
                let pending;
                // quiet only for the synchronous call: the picks wrapper decides there, and no later pick is hidden
                deps.setQuiet(true);
                try {
                    pending = Promise.resolve(vm.addSprite(bytes));
                } catch (e) {
                    pending = Promise.reject(e);
                } finally {
                    deps.setQuiet(false);
                }
                let late = false;
                let loadTimer;
                const outcome = await Promise.race([
                    pending.then(() => 'ok', () => 'load'),
                    new Promise(resolve => {
                        loadTimer = setTimeout(() => {
                            late = true;
                            resolve('timeout');
                        }, deps.loadMs || RESTORE_LOAD_MS);
                    })
                ]);
                clearTimeout(loadTimer);
                const target = vm.runtime.targets.find(t => t.isOriginal && !t.isStage && !before.has(t.id));
                if (outcome === 'ok' && target) {
                    const name = target.getName ? target.getName() : target.sprite && target.sprite.name;
                    came = {id: target.id, name};
                    result = {ok: true, key: read.key};
                } else {
                    result = {ok: false, reason: 'load'};
                    takeOut(before);
                    // a sprite that arrives after the timeout is removed when it does
                    if (late) pending.then(() => takeOut(before), () => takeOut(before));
                }
                // the add selects the new sprite: the child goes on with the one they were editing, if it is still there
                const stays = owner && vm.runtime.getTargetById(owner.id) && vm.editingTarget !== owner;
                if (stays) vm.setEditingTarget(owner.id);
            }
        }
    } catch (e) {
        result = {ok: false, reason: 'load'};
    } finally {
        deps.holdChange(false);
        deps.setRestoring(false);
    }
    if (came) deps.restored(came);
    finish(result);
    if (result.ok) deps.changed();
    deps.endAdd(add);
    return result;
};
