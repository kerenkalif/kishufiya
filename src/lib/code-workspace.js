// The one owner of "the code workspace": the Blockly workspace of the code area (blocks.jsx inject), the one the
// guide, the tidy button and the backpack read. Blockly's own global (`getMainWorkspace`, "last focused") is NOT that:
// every inject sets it (the make-a-block dialog injects its own workspace) and a dispose never gives it back, so after
// the dialog closed it was a dead workspace (root: spec-diffs-pending/my-blocks/revival-1812/root-mainworkspace.md).
// Nothing else in src (addons excluded, they are third party) calls getMainWorkspace: test/unit/code-workspace.test.js.
// The Blocks container sets it at mount and clears it at unmount; AddonHooks.blocklyWorkspace is the same workspace
// for the addons. `codeWorkspace()` never returns a disposed one (a disposed workspace has `svgGroup_ === null`).
let live = null;

const isDisposed = ws => !ws || ws.svgGroup_ === null;
const blockly = () => (typeof window === 'undefined' ? null : window.ScratchBlocks);

export const setCodeWorkspace = ws => {
    live = ws || null;
};

// clears only when `ws` is still the registered one (a late unmount must not wipe a newer registration)
export const clearCodeWorkspace = ws => {
    if (!ws || live === ws) live = null;
};

// -> the live code workspace, or null. Before any registration (a page with no Blocks container) it falls back to
// Blockly's global, still never a disposed one.
export const codeWorkspace = () => {
    if (live) return isDisposed(live) ? null : live;
    const SB = blockly();
    const main = SB && SB.getMainWorkspace ? SB.getMainWorkspace() : null;
    return isDisposed(main) ? null : main;
};

// Give Blockly's global back to the code workspace (after the dialog's inject and after its dispose), so scratch-blocks'
// keys (undo, delete, copy, paste) act on the code area. Set directly, not markFocused: that also grabs the browser
// focus, which would pull it out of the dialog that is still open.
export const reclaimMainWorkspace = () => {
    const SB = blockly();
    if (!SB || !live || isDisposed(live)) return false;
    SB.mainWorkspace = live;
    return true;
};
