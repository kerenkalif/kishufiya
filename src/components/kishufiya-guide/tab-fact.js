// The open tab of the editor, told to the page (platform SPEC-editor-base 3.2.1, I-TAB): {type: 'tab', open: 'code' |
// 'costumes' |
// 'sounds'} on load and on every change. The page decides what it means (a step "open the costumes tab" is done by it);
// the editor
// only reports the fact. Pure: no DOM.

export const TABS = Object.freeze(['code', 'costumes', 'sounds']); // the order of the tab list (gui_tab-list_)

// The open tab from the class names of the tab list's items, in order: the one marked `is-selected`, or null
export const openTabOf = classNames => {
    const index = classNames.findIndex(name => /is-selected/.test(name));
    return index >= 0 && index < TABS.length ? TABS[index] : null;
};

// What to say now: `last` is the tab told last (null: none yet), `open` the tab open now (null: no tab list). -> {last,
// message}
export const tabToTell = (last, open) => {
    if (!open || open === last) return {last, message: null};
    return {last: open, message: {type: 'tab', open}};
};
