// pick-ui (contract cap 'pick-ui'): the page asks about a BUTTON of the editor, not a block. A press on an element that has a button
// name is told as `picked {ui: name}`; a press on anything else is told as `picked {ui: null}` ("not a button") and runs nothing. The editor says the fact only; the
// platform judges (decision 0124). The names are the existing target names (targets.js `UI`, the platform's `ui:<name>` keys): this
// is the reverse of targets.js (an element → its name), with no second list of selectors.
// Pure: guide.js hands in the element, the selectors and what the page looks like (the open tab, a sprite under the press). THE DECISION about the press (swallow, tell, not a button, a window's closer) is veil-gate.js (veilStep, pickMode, decision 0262):
// this file only says which named part an element is.
import contract from './freeze-contract.cases.json';

// The names a pick-ui may ask (the contract). `category` and `window-close` are navigation only, never asked; `variable-kept` is inert (its box exists only for some projects); `add-asset` cannot be resolved here, and `make-block` and the
// block-* dialog parts are resolved (targets.js) but not offered as a pick, so none of them is named or asked. `add-page` has no button.
export const ASKED_UI = Object.freeze([
    'green-flag', 'stop', 'add-backdrop', 'add-sprite', 'add-extension', 'code-tab', 'costumes-tab', 'sounds-tab', 'library-search',
    'stage', 'stage-tile', 'sprite-list', 'make-variable', 'tidy-blocks', 'costume-list', 'costume-tile', 'sound-list',
    'variable-name'
]);

// Parts with no entry of targets.js `UI`: found by their own mark
export const OWN_SELECTORS = Object.freeze({
    'costume-tile': '[data-guide="costume-tile"]',
    'variable-name': '[class*="prompt_variable-name-text-input_"]',
    category: '[class*="scratchCategoryId-"]'
});

// every name an element can have, so the innermost named part is found: the asked ones, the way-only ones (`category`, `window-close`) and the inert parts (the fan menu items, the cloud option). Which of them is asked or inert is veil-gate.js's: here they are names to find, not decisions.
const NAMED_UI = Object.freeze([...ASKED_UI, ...contract.pickUi.neverAsked.filter(name => !ASKED_UI.includes(name)), ...contract.pickUi.inert]);

// costume-list and sound-list share one element: the open tab says which it is
const LIST_TAB = {'costume-list': 'costumes-tab', 'sound-list': 'sounds-tab'};

// ctx: {selectorOf(name) → css | null, tabOpen(tabName) → boolean, onSprite(el) → boolean (the press is on a sprite of the stage),
//       buttonOf(el) → 'make-variable' | null (a palette button drawn in svg, which has no selector)}
// → the name of the innermost named part around `el`, or null. The innermost wins: the add-backdrop button inside the stage tile
// is add-backdrop, a costume tile inside the costume list is costume-tile.
export const nameOfElement = (el, ctx) => {
    const own = ctx.buttonOf ? ctx.buttonOf(el) : null;
    if (own) return own;
    for (let at = el; at && at.matches; at = at.parentElement) {
        for (const name of NAMED_UI) {
            const css = ctx.selectorOf(name);
            if (!css || !at.matches(css)) continue;
            if (LIST_TAB[name] && !ctx.tabOpen(LIST_TAB[name])) continue;
            // a sprite on the stage is the sprite, not the stage (the stage only when the press is not on a sprite)
            if (name === 'stage' && ctx.onSprite && ctx.onSprite(el)) return null;
            return name;
        }
    }
    return null;
};

// said on 'editor-ready' and 'engine-welcome' next to the shared caps (an extra cap outside the shared session contract, like restore.js
// and snap-only.js): a page that never hears it is never sent `pick {ui: true}`.
export const PICK_UI_CAPS = Object.freeze(['pick-ui']);
export const withPickUiCap = message => {
    if (!message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...PICK_UI_CAPS.filter(cap => !message.caps.includes(cap))]};
};
