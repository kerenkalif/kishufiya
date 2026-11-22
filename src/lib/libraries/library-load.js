// How long a library's list is waited for (tw-async-libraries.js), and what the library window says of a list that
// never came. Until 22.11 a fetch that hung, or failed with no bundled list to fall back on, left the window on its
// spinner for ever: it never said `settled`, so the lesson's guide stayed silent and the child had nothing to go by
// (platform decision 77: no child is ever stuck). Now every wait has an end: the list arrives, or the load FAILS -
// by itself or by this deadline - and the window says so (`window.failed`, platform SPEC-editor-base 3.2).
// LIBRARY_LOAD_MS is the one number: the whole load, the platform's list and the bundled fallback together. It is
// long on purpose (a slow school network takes several seconds for the list): the deadline is the last resort of a
// request that hangs, not a judgement of a slow one. A load that ends after it still fills the cache, so the library
// opened again is there at once.
export const LIBRARY_LOAD_MS = 20000;

// `promise`, or a rejection once `ms` have passed with no answer. `timers`: handed in by the test.
export const withDeadline = (promise, ms, timers = {set: setTimeout, clear: clearTimeout}) => (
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
    library.then(onData, () => onFailed());
};
