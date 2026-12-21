// The editor's boxes for the page's conductor, read off the page (rects.js decides their shape): the open dialog, the control the
// child presses next, the visible box of the target's scroll container, and whether a block is being carried.
import {visibleOf, rectsOf, keepOf} from './rects.js';
import {openMenuRects} from './open-menus.js';
import {scrollerBox, workspace, uiSelector, makeVariableButtonBox} from './targets.js';
import {OWN_SELECTORS} from './ui-names.js';

// The dialog itself only: its overlay is a full-screen ancestor (modal.css), never the dialog's rect. When the content box is not
// found the dialog is unknown, and an unknown dialog is an absent field (rects.js), not the whole window.
const MODAL_CONTENT = '[class*="modal_modal-content"]';
const NEXT = '[class*="ok-button"]';
const openModal = doc => doc.querySelector(MODAL_CONTENT);

const sized = el => {
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return r && r.width > 0 && r.height > 0 ? r : null;
};

// The open modal (a library, a prompt), else the first open menu or field editor.
export const dialogBox = doc => {
    const modal = sized(openModal(doc));
    if (modal) return modal;
    return openMenuRects(doc)[0] || null;
};

// The control that closes the open modal, when the editor has one (a prompt's OK); null otherwise.
export const nextBox = doc => {
    const modal = openModal(doc);
    return sized(modal && modal.querySelector(NEXT));
};

// The closer of the open window (the `window-close` name of targets.js, the one selector the freeze gate lets through too): its own field of the report, never `next`. Only inside the open modal; none when no window is open or it has no closer on screen.
export const closeBox = doc => {
    const modal = openModal(doc);
    const css = uiSelector('window-close');
    return modal && css ? unionOf(Array.from(modal.querySelectorAll(css)).map(sized)) : null;
};

// Where one named button of the editor is on screen now: the union of the elements that carry the name (one box), or null. The closer (`window-close`) is `close`, never read here.
const boxOfName = (doc, name) => {
    if (name === 'make-variable') return makeVariableButtonBox();
    const css = OWN_SELECTORS[name] || uiSelector(name);
    return css ? unionOf(Array.from(doc.querySelectorAll(css)).map(sized)) : null;
};

// While a button question is on (`pick` with `ui`): the box of the asked button and of every opener the platform let through the veil (pick `allow`, platform pickWayOf), one box each; names with no element on screen are left out.
// What the child must see, where it is on screen now (#109; the platform's mustSeeOf decides what no bubble covers): the block flyout, the category column beside it, the tab strip. Each is null while it is not on screen (another tab is open).
const FLYOUT = '.blocklyFlyout';
const CATEGORIES = '.blocklyToolboxDiv';
const TAB_STRIP = '[class*="gui_tab-list_"]';
export const seenBoxes = doc => ({palette: sized(doc.querySelector(FLYOUT)), categories: sized(doc.querySelector(CATEGORIES)), tabs: sized(doc.querySelector(TAB_STRIP))});

export const keepBoxes = (doc, pick) => ({
    close: closeBox(doc),
    ...seenBoxes(doc),
    ...(pick ? {
        asked: pick.asked && pick.asked !== 'window-close' ? boxOfName(doc, pick.asked) : null,
        openers: (pick.allow || []).filter(name => name !== 'window-close').map(name => boxOfName(doc, name)).filter(Boolean)
    } : {})
});

const unionOf = rects => {
    const some = rects.filter(Boolean);
    if (!some.length) return null;
    return {
        left: Math.min(...some.map(r => r.left)),
        top: Math.min(...some.map(r => r.top)),
        right: Math.max(...some.map(r => r.right)),
        bottom: Math.max(...some.map(r => r.bottom))
    };
};

export const carriedNow = () => {
    const ws = workspace();
    return Boolean(ws && ws.isDragging && ws.isDragging());
};

// -> the optional fields of one guide-at / located answer. `scroller`: what was told of the target's scroll container, if any.
export const readRects = (doc, scroller, view) => {
    const box = scroller && scroller.id ? scrollerBox(scroller.id) : null;
    return rectsOf({dialog: dialogBox(doc), next: nextBox(doc), clip: visibleOf(box, view), carried: carriedNow()});
};

// -> the optional fields of the 'code-area' report: the closer of the open window and, in a button question (`pick` {allow, asked}), the asked button and the openers (rects.js keepOf).
export const readKeep = (doc, pick = null) => keepOf(keepBoxes(doc, pick));
