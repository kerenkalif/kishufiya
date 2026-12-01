// Which `project` answers which 'project-please' (platform SPEC-editor-base 3.2, decision 77). A page may ask for the
// game with a nonce of its own and stay silent until the game that carries it comes back; a request with no nonce is
// answered as before (the game as it is, after 0.5s). One rule,
// the same module in both editors (scratchjr-web src/editor/project-reply.js):
// - every nonce asked waits in a queue until a game is said; that game echoes ALL of them (`nonces`, and `nonce`: the
//   last, for a page that reads only one). A second request never writes over the first (two picks, a pick and a
//   "which sprite has this block" a moment apart).
// - while an add is in progress (picks.js: an asset still downloading) the game does not hold what was picked yet:
//   a nonce waits for the add to END, also when it fails. A slow add is waited for: answered meanwhile, the lesson
//   said "press the library's button" again and the add that ended a moment later took the words away (platform
//   decision 0060; until 22.11 the wait was 5 seconds, and on a slow network an add takes longer).
// - the last resort, ADD_DEADLINE_MS: an add that neither ends nor fails (a download that hangs for good) is answered
//   then with the game as it is, so no child is left with no guide for ever. With no nonce waiting nothing is held.
// - a nonce waiting forces the game to be said even when it did not change (the add failed).
// The cases are project-reply.cases.json, the same file in the platform and in both editors (its hash is in BUILD.txt).
// Pure: no timer and no vm here, the time is handed in; kishufiya.jsx owns the sending.
export const ADD_DEADLINE_MS = 30000;
export const projectReplies = () => {
    let waiting = [];
    const adds = []; // the adds in progress: {at}
    return {
        asked (nonce) {
            if (typeof nonce === 'undefined' || nonce === null || waiting.includes(nonce)) return;
            waiting.push(nonce);
        },
        // → the add, to hand back to addEnded / addExpired
        addStarted (now) {
            const add = {at: now};
            adds.push(add);
            return add;
        },
        // this add, or the oldest when it is not said which
        addEnded (add) {
            const at = add ? adds.indexOf(add) : 0;
            if (at >= 0) adds.splice(at, 1);
        },
        // the add has been on its way for the whole deadline: it holds nothing any more
        addExpired: (add, now) => now - add.at >= ADD_DEADLINE_MS,
        // a request waits for an add still within its deadline: no game is said now, the end of the add says it
        held: now => waiting.length > 0 && adds.some(add => now - add.at < ADD_DEADLINE_MS),
        // a request waits: the game is said even unchanged
        owed: () => waiting.length > 0,
        // the fields of the `project` said now; the queue is empty after it
        answer () {
            const nonces = waiting;
            waiting = [];
            return nonces.length ? {nonce: nonces[nonces.length - 1], nonces} : {};
        }
    };
};
