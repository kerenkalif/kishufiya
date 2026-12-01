// What the editor does when its 500ms timer for a 'project-please' fires (kishufiya.jsx sendProject). Pure, so it is
// tested (project-reply.test.js). Keren's rule (29.11): the child is guided exactly as before when the editor's answer
// is not the one waited for. A request with NO nonce (the lesson's "which sprite has this block", a pick's question)
// wants the game as it is NOW: it is answered after the 500ms also while an add is in flight and a nonce waits for
// that add (`send` true, `echo` false: the waiting nonces stay owed, the add's end answers them with the game after it).
// A request with a nonce waits for the add (`send` false while held).
export const projectPlan = (replies, now, plainAsked) => {
    const held = replies.held(now);
    return {send: !held || Boolean(plainAsked), echo: !held};
};
