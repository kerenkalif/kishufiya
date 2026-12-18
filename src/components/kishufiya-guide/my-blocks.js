// My Blocks (custom blocks): the editor's side of the platform contract (my-blocks plan 2.2, cards D1-D2; platform
// block-dialog.ts is the one reader of what is said here). What this file knows:
//   - the "make a block" window: whether it is open, its parts in order and the "run without screen refresh" box, read
//     from the live `procedures_declaration` block of the window's own mini workspace (probe P0, 30.11: the editor
//     does not keep it anywhere else). Told as {type: 'block-dialog', open, parts, warp}; a window that cannot be read
//     says open with no parts, and never throws.
//   - where a part of that window is, and where an input of a made block's prototype is (the reporter a child drags out).
//   - the proccode of a block, to tell two made blocks apart (the same proccode can exist twice in one sprite: never
//     assume it is unique; the first one found answers).
// Parts: {label} | {input: 'value' | 'boolean', name}. Never an argument id or a default (argumentdefaults is not kept in
// step with argumentids, probe P0).
// Pure but for the objects it is handed (the ScratchBlocks namespace, a workspace, a document): no globals.

// said on 'editor-ready' and 'engine-welcome' next to the shared caps (an extra cap outside the shared session contract, like
// restore.js and snap-only.js): a page that never hears it shows words only for a step that makes a block.
export const MY_BLOCKS_CAPS = Object.freeze(['my-blocks']);
export const withMyBlocksCap = message => {
    if (!message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...MY_BLOCKS_CAPS.filter(cap => !message.caps.includes(cap))]};
};

const shown = rect => rect && rect.width > 0 && rect.height > 0;
const rectOf = el => {
    if (!el || !el.getBoundingClientRect) return null;
    const rect = el.getBoundingClientRect();
    return shown(rect) ? rect : null;
};

const ARGUMENT_KIND = {argument_editor_string_number: 'value', argument_editor_boolean: 'boolean'};

// The window's declaration block (the window's workspace is not the main one and not a flyout), or null
export const dialogDeclaration = SB => {
    const all = SB && SB.Workspace && SB.Workspace.WorkspaceDB_;
    if (!all) return null;
    for (const ws of Object.values(all)) {
        if (!ws || ws.isFlyout || !ws.getAllBlocks) continue;
        const found = ws.getAllBlocks(false).find(b => b.type === 'procedures_declaration');
        if (found) return found;
    }
    return null;
};

// The declaration's parts in order, each {kind: 'label' | 'value' | 'boolean', text, node} (node: what is drawn for it)
export const partsOf = declaration => {
    const out = [];
    for (const input of declaration.inputList || []) {
        const label = input.fieldRow && input.fieldRow[0];
        const filler = input.connection && input.connection.targetBlock && input.connection.targetBlock();
        const kind = filler && ARGUMENT_KIND[filler.type];
        if (kind) out.push({kind, text: String(filler.getFieldValue('TEXT')), node: filler.getSvgRoot()});
        else if (!input.connection && label && label.getText) out.push({kind: 'label', text: String(label.getText()), node: label.getSvgRoot && label.getSvgRoot()});
    }
    return out;
};

const warpOf = declaration => {
    if (typeof declaration.getWarp === 'function') return declaration.getWarp() === true;
    const mutation = declaration.mutationToDom && declaration.mutationToDom(true);
    return Boolean(mutation && mutation.getAttribute('warp') === 'true');
};

// What the window holds now, for the page. `isOpen`: the window is on the screen (its OK button); `SB`: ScratchBlocks.
// A window that is open but cannot be read (nothing found, or reading throws) is open with no parts: the page then rings
// the buttons in their order and the editor logs it (`failed`).
export const blockDialogNow = (SB, isOpen) => {
    if (!isOpen) return {open: false, parts: [], warp: false};
    try {
        const declaration = dialogDeclaration(SB);
        if (!declaration) return {open: true, parts: [], warp: false, failed: true};
        return {
            open: true,
            parts: partsOf(declaration).map(part => (part.kind === 'label' ? {label: part.text} : {input: part.kind, name: part.text})),
            warp: warpOf(declaration)
        };
    } catch (e) {
        return {open: true, parts: [], warp: false, failed: true};
    }
};

// What to say now, like tab-fact.js: `last` is the key of what was told last (null: nothing yet), `now` what the window holds.
// A closed window is said once, after an open one (the page starts with it closed). -> {last, message}
export const blockDialogToTell = (last, now) => {
    const key = now.open ? JSON.stringify([now.parts, now.warp]) : 'closed';
    if (key === last || (last === null && !now.open)) return {last, message: null};
    return {last: key, message: {type: 'block-dialog', open: now.open, parts: now.parts, warp: now.warp}};
};

// Where the nth part (0-based) of the open window is: {rect, text} or null
export const blockPartRect = (SB, n) => {
    try {
        const declaration = dialogDeclaration(SB);
        const part = declaration && partsOf(declaration)[n];
        const rect = part && rectOf(part.node);
        return rect ? {rect, text: part.text} : null;
    } catch (e) {
        return null;
    }
};

// The proccode a block stands for: a call, a prototype or a definition (through its prototype); null for any other block
export const procOf = block => {
    if (!block) return null;
    if (block.type === 'procedures_definition') {
        const input = block.getInput && block.getInput('custom_block');
        return procOf(input && input.connection && input.connection.targetBlock());
    }
    if (block.type !== 'procedures_call' && block.type !== 'procedures_prototype') return null;
    if (typeof block.getProcCode === 'function') return block.getProcCode();
    return typeof block.procCode_ === 'string' ? block.procCode_ : null;
};

// The nth (1-based) input of the prototype under the define hat of `proc` in a workspace: the reporter the child drags out of it.
// Of several hats with the same proccode, the first. null when there is none.
export const protoArgBlock = (ws, proc, n) => {
    const hat = ws.getAllBlocks(false).find(b => b.type === 'procedures_definition' && procOf(b) === proc);
    const input = hat && hat.getInput('custom_block');
    const prototype = input && input.connection && input.connection.targetBlock();
    if (!prototype) return null;
    const arguments_ = (prototype.inputList || []).map(one => one.connection && one.connection.targetBlock && one.connection.targetBlock()).filter(Boolean);
    return arguments_[n - 1] || null;
};
