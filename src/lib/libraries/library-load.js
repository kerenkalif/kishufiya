// How long a library's list is waited for (tw-async-libraries.js), and what the library window says of a list that
// never came. Until 22.11 a fetch that hung, or failed with no bundled list to fall back on, left the window on its
// spinner for ever and the editor said nothing: the platform's wait for the library had no end but its own fixed ceiling.
// Now every wait has an end: the list arrives, or the load FAILS - by itself or by this deadline - and the window says so
// (`window.failed`, platform SPEC-editor-base 3.2): the platform ends its wait and writes a line to its log. The child
// sees what he saw before, the spinner (no sentence to him: Keren decides, guide-settled report).
// LIBRARY_LOAD_MS is the one number: the whole load, the platform's list and the bundled fallback together. It is
// long on purpose (a slow school network takes several seconds for the list): the deadline is the last resort of a
// request that hangs, not a judgement of a slow one. A load that ends after it still fills the cache, so the library
// opened again is there at once.
export const LIBRARY_LOAD_MS = 20000;

// `promise`, or a rejection once `ms` have passed with no answer. `timers`: handed in by the test.
// Arrow wrappers, not the bare functions: a built-in stored as a property and called as `timers.set(...)` runs with
// `this` = the object and throws "Illegal invocation" (the library spinner never ended, 22.11-03.12).
const DEFAULT_TIMERS = {set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id)};

export const withDeadline = (promise, ms, timers = DEFAULT_TIMERS) => (
    new Promise((resolve, reject) => {
        const timer = timers.set(() => reject(new Error('library load timed out')), ms);
        promise.then(value => {
            timers.clear(timer);
            resolve(value);
        }, err => {
            timers.clear(timer);
            reject(err);
        });
    })
);

// What a library container keeps of its list (sprite-, backdrop-, costume-, sound-library.jsx): `onData` with the
// items, or `onFailed` when the load failed. One place, so no container waits on a promise with no catch again.
export const whenLoaded = (library, onData, onFailed) => {
    if (!library || typeof library.then !== 'function') return;
    library.then(onData, () => onFailed()).catch(() => {
        // ignored: a container's own setState failing after it unmounted has nothing more to tell; the load's own
        // failure is already onFailed above, so it is never an unhandled rejection
    });
};

// A library list for a button that needs it at once (the "surprise me" buttons): the items, or null when the load failed -
// the button then does nothing, instead of an unhandled rejection 20 seconds after the click.
export const loadedOrNull = async library => {
    try {
        return await library;
    } catch (e) {
        return null;
    }
};
