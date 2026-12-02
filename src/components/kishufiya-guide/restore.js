// A start sprite put back on the platform's request (platform U7 plan, card U7d).
// The page says {type:'restore', session, request, kind:'sprite', key, url} and the editor answers
// {type:'restored', session, request, ok, reason?, spriteKey?} and then, as after every add, the game (`project`).
// The capability is RESTORE_CAPS, said on 'editor-ready' next to session.js's CAPS (the same file in every editor).
// Every decision is here and pure of the page: kishufiya.jsx hands in the editor's signals and its doing (`deps`).
// - exactly one `restored` per request, then the game, on every path (a failure too);
// - only a file of this page's own origin, fetched with no redirect;
// - busy (a block or a sprite dragged, a window or the costumes or sounds tab open, another restore, a load):
//   nothing is changed and the answer is 'busy'; a project that runs is not busy;
// - a failure leaves nothing behind: a sprite half added is deleted, the editing target stays;
// - one owner of "the sprite this restore made": the targets the VM's add itself created (`addOwned`). Every later
//   step (the answer, the history, the removal) goes by them only - never by a costume's md5, a name, or "it was not
//   there before": a sprite the child added meanwhile, the same one from the library too, is never taken out;
// - one restore in flight: `restoring` stays on until the add settles, a late one too; another request is 'busy';
// - a game loaded meanwhile (`generation` moved): the answer is 'load', only our own sprite goes out of the game that
//   is there now, and an add that has not been installed yet is never installed;
// - the add does not pass the picks wrapper (picks.js): a sprite put back is never the child's pick;
// - nothing the child did is lost: a change heard while the add's own changes are held is said again (`changeHold`).
// Reasons: 'fetch' (the file did not come), 'load' (the VM did not take it, another game was loaded, or the message
// is not one this editor does), 'no-page' (no game is open here), 'busy'.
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
    // a game still loading (the editor is not up yet) is busy, not absent: the page asks again at the next rest
    if (!now.hasGame) return {ok: false, reason: now.signals && now.signals.loading ? 'busy' : 'no-page'};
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

// The VM's own add, with the targets it creates handed to `install(targets, go)` right before they enter the game:
// `go()` installs them (the VM's installTargets). The add runs on an object that inherits the VM, so `this.
// installTargets` inside the VM's addSprite is ours and everything else is the VM's own. The picks wrapper (an own
// property of the VM, picks.js) is not passed: a sprite put back is no pick. A VM that gives no such way in adds
// nothing (the add fails closed).
export const addOwned = (vm, bytes, install) => {
    const add = Object.getPrototypeOf(vm).addSprite;
    if (typeof add !== 'function' || typeof vm.installTargets !== 'function') {
        return Promise.reject(new Error('this VM says nothing of the sprite it adds'));
    }
    const through = Object.create(vm);
    through.installTargets = (targets, ...rest) => install(
        (targets || []).filter(Boolean),
        () => vm.installTargets(targets, ...rest)
    );
    try {
        return Promise.resolve(add.call(through, bytes));
    } catch (e) {
        return Promise.reject(e);
    }
};

// The VM calls its own doings a change (an add, the removal of a half add): held, they are no change of the child's.
// What the child does meanwhile is a change like any other and is never lost: a change heard while held is said again
// (`replay`) when the last hold ends, whatever the outcome. The two cannot be told apart, so a failed add that had
// entered the game is said too (a game marked changed for nothing, never a change lost).
// -> {hold(on), heard() -> true when the change is held back}
export const changeHold = replay => {
    let held = 0;
    let missed = false;
    return {
        hold: on => {
            held = Math.max(0, held + (on ? 1 : -1));
            if (held > 0 || !missed) return;
            missed = false;
            replay();
        },
        heard: () => {
            if (held === 0) return false;
            missed = true;
            return true;
        }
    };
};

// Does one restore. deps: {origin, now: () => {hasGame, signals}, generation() (a number that moves with every game
// loaded), fetchBytes(url, signal) -> ArrayBuffer, vm, setRestoring(on), holdChange(on) (changeHold: around the
// install and the removal only, never over the fetch or the file's reading), beginAdd() -> add, endAdd(add) (the game
// is said), say(message) (the `restored`), restored({id, name}) (the sprite that came in: the editor's history),
// changed(), timeoutMs, loadMs}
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
    const game = () => (deps.generation ? deps.generation() : 0);
    const started = game();
    deps.setRestoring(true);
    const add = deps.beginAdd();
    let result = {ok: false, reason: 'load'};
    let came = null;
    let made = []; // the targets the add created: the only sprites this restore ever touches
    let holding = false;
    let pendingLate = null; // an add that outlived its deadline: the restore is in flight until it settles
    const hold = on => {
        if (holding === on) return;
        holding = on;
        deps.holdChange(on);
    };
    const mine = () => made.filter(target => vm.runtime.targets.includes(target));
    // the sprite this restore made goes out again (a half add, one that arrived late or into another game)
    const takeOut = () => {
        const there = mine();
        if (!there.length) return;
        const wasHolding = holding;
        hold(true);
        try {
            there.forEach(({id}) => {
                try {
                    vm.deleteSprite(id);
                } catch (e) {
                    // ignored: the sprite was not there to delete
                }
            });
        } finally {
            hold(wasHolding);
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
            if (game() !== started) {
                result = {ok: false, reason: 'load'}; // another game: this one's sprite has no place in it
            } else if (!now.hasGame || isBusy({...now.signals, restoring: false})) {
                result = {ok: false, reason: now.hasGame ? 'busy' : 'no-page'};
            } else {
                let late = false;
                const pending = addOwned(vm, bytes, async (targets, go) => {
                    // given up (the deadline passed, another game was loaded): what was read never enters the game
                    if (late || game() !== started) {
                        targets.forEach(target => {
                            try {
                                // its drawable and its place in its sprite, as the VM does for a deleted one
                                target.dispose();
                            } catch (e) {
                                // ignored: a target that never entered the game has nothing more to let go of
                            }
                        });
                        throw new Error('the restore was given up');
                    }
                    made = targets;
                    // the sprite the child edits: the one selected last that is not ours (they may pick another
                    // while the install waits)
                    let owner = vm.editingTarget;
                    const selected = () => {
                        if (!made.includes(vm.editingTarget)) owner = vm.editingTarget;
                    };
                    vm.on('targetsUpdate', selected);
                    hold(true); // the install's own changes
                    try {
                        await go();
                    } finally {
                        vm.removeListener('targetsUpdate', selected);
                        // the add selects the new sprite: the child goes on with the one they were editing
                        const stays = owner && vm.editingTarget !== owner && vm.runtime.targets.includes(owner);
                        if (stays) vm.setEditingTarget(owner.id);
                    }
                });
                let loadTimer;
                let outcome;
                try {
                    outcome = await Promise.race([
                        pending.then(() => 'ok', () => 'load'),
                        new Promise(resolve => {
                            loadTimer = setTimeout(() => {
                                late = true;
                                resolve('timeout');
                            }, deps.loadMs || RESTORE_LOAD_MS);
                        })
                    ]);
                } finally {
                    clearTimeout(loadTimer);
                    hold(false);
                }
                const target = mine()[0];
                if (outcome === 'ok' && target && game() === started) {
                    const name = target.getName ? target.getName() : target.sprite && target.sprite.name;
                    came = {id: target.id, name};
                    result = {ok: true, key: read.key};
                } else {
                    result = {ok: false, reason: 'load'};
                    takeOut();
                    if (outcome === 'timeout') pendingLate = pending;
                }
            }
        }
    } catch (e) {
        result = {ok: false, reason: 'load'};
    } finally {
        hold(false);
        // an add still on its way keeps the restore in flight: when it settles, what it installed goes out
        if (pendingLate) {
            const settled = () => {
                takeOut();
                deps.setRestoring(false);
            };
            pendingLate.then(settled, settled);
        } else deps.setRestoring(false);
    }
    if (came) deps.restored(came);
    finish(result);
    if (result.ok) deps.changed();
    deps.endAdd(add);
    return result;
};
