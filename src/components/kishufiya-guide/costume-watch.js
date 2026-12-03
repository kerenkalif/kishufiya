// When the editing sprite's current costume changes (a tile click, or a running "switch costume" block), the editor
// says the project to the lesson, because the lesson's costume ring reads currentCostume from the last project it got.
// One path: this only decides WHEN; it asks the existing sender (kishufiya.jsx sendProject) and builds no message.
// The vm fires targetsUpdate for both causes (a click's setCostume, a block's setCostume at the end of the frame).
// Debounced: the first change opens a window, every change inside it is folded into one ask at its end, which sends
// the game as it is then (the last costume). A target seen for the first time (another sprite opened, a load) and a
// costume that did not change ask for nothing.
export const COSTUME_SEND_MS = 300;

export const watchCostume = (vm, ask, {ms = COSTUME_SEND_MS, setTimer = setTimeout} = {}) => {
    const seen = new Map(); // target id -> the costume index last seen
    let pending = false;
    const onUpdate = () => {
        const target = vm.editingTarget;
        if (!target) return;
        const now = target.currentCostume;
        const before = seen.get(target.id);
        seen.set(target.id, now);
        if (before === undefined || before === now || pending) return;
        pending = true;
        setTimer(() => {
            pending = false;
            ask();
        }, ms);
    };
    vm.on('targetsUpdate', onUpdate);
    return () => vm.off('targetsUpdate', onUpdate);
};
