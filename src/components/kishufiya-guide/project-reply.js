// Which `project` answers which 'project-please' (platform SPEC-editor-base 3.2, decision 77). The lesson asks for the
// game with a nonce of its own after a pick, and stays silent until the game that carries it comes back. One rule:
// - every nonce asked waits in a queue until a game is said; that game echoes ALL of them (`nonces`, and `nonce`: the
//   last, for a page that reads only one). A second request never writes over the first (two picks, a pick and a
//   "which sprite has this block" a moment apart).
// - while an add is in progress (picks.js: an asset still downloading) the game does not hold what was picked yet:
//   a nonce waits for the add to end, also when it fails. With no nonce waiting nothing is held.
// - a nonce waiting forces the game to be said even when it did not change (the add failed).
// Pure: no timer and no vm here; kishufiya.jsx owns the sending.
export const projectReplies = () => {
    let waiting = [];
    let adding = 0;
    return {
        asked (nonce) {
            if (typeof nonce === 'undefined' || nonce === null || waiting.includes(nonce)) return;
            waiting.push(nonce);
        },
        addStarted () {
            adding += 1;
        },
        addEnded () {
            if (adding > 0) adding -= 1;
        },
        // a request waits for an add: no game is said now, the end of the add says it
        held: () => adding > 0 && waiting.length > 0,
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
