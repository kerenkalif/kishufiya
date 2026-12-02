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
// Reasons: 'fetch' (the file did not come), 'load' (the VM did not take it, or the message is not one this editor does),
// 'no-page' (no game is open here), 'busy'.
export const RESTORE_CAPS = Object.freeze(['restore']);
export const RESTORE_TIMEOUT_MS = 20000;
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
// `signals` {carried, dialog, paint, running, restoring, loading}
export const isBusy = signals => Boolean(signals) &&
    ['carried', 'dialog', 'paint', 'running', 'restoring', 'loading'].some(name => Boolean(signals[name]));

// -> {ok: true, url, key} to go on, or {ok: false, reason} for the answer. `now`: {hasGame, signals}
export const readRestore = (msg, now, origin) => {
    if (!now.hasGame) return {ok: false, reason: 'no-page'};
    if (isBusy(now.signals)) return {ok: false, reason: 'busy'};
    if (!msg || msg.kind !== 'sprite' || !filled(msg.key)) return {ok: false, reason: 'load'};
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

const spriteIds = vm => vm.runtime.targets.filter(t => t.isOriginal && !t.isStage).map(t => t.id);

// Does one restore. deps: {origin, now: () => {hasGame, signals}, fetchBytes(url, signal) -> ArrayBuffer, vm,
// setRestoring(on), setQuiet(on), beginAdd() -> add, endAdd(add) (the game is said), say(message) (the `restored`),
// changed(), timeoutMs}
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
    const add = deps.beginAdd();
    const before = new Set(spriteIds(vm));
    const owner = vm.editingTarget;
    let result = {ok: false, reason: 'load'};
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
            // The add is local (the file is in hand) and awaited to its end, so nothing arrives after the answer.
            deps.setQuiet(true);
            try {
                await vm.addSprite(bytes);
                result = {ok: true, key: read.key};
            } catch (e) {
                result = {ok: false, reason: 'load'};
            } finally {
                deps.setQuiet(false);
            }
        }
        if (!result.ok) {
            // nothing left behind: a sprite the failed add did put in is taken out again
            const added = spriteIds(vm).filter(id => !before.has(id));
            added.forEach(id => {
                try {
                    vm.deleteSprite(id);
                } catch (e) {
                    // ignored: the sprite was not there to delete
                }
            });
        }
        // the add selects the new sprite: the child goes on with the one they were editing, if it is still there
        if (owner && vm.runtime.getTargetById(owner.id) && vm.editingTarget !== owner) vm.setEditingTarget(owner.id);
    } catch (e) {
        result = {ok: false, reason: 'load'};
    } finally {
        deps.setRestoring(false);
    }
    finish(result);
    if (result.ok) deps.changed();
    deps.endAdd(add);
    return result;
};
