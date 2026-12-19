// pick-ui (contract cap 'pick-ui'): the page asks about a BUTTON of the editor, not a block. A press on an element that has a button
// name is told as `picked {ui: name}`; a press on anything else is told as `picked {ui: null}` ("not a button") and runs nothing. The editor says the fact only; the
// platform judges (decision 0124). The names are the existing target names (targets.js `UI`, the platform's `ui:<name>` keys): this
// is the reverse of targets.js (an element → its name), with no second list of selectors.
// Pure: guide.js hands in the element, the selectors and what the page looks like (the open tab, a sprite under the press).
import {isPick, pressOn} from './pick-press.js';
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

// every name a press can have: the asked ones, the way-only ones (`category`, `window-close`: never asked) and the inert ones (the fan menu items, the cloud option)
export const INERT_UI = Object.freeze([...contract.pickUi.inert]);
const NAMED_UI = Object.freeze([...ASKED_UI, ...contract.pickUi.neverAsked.filter(name => !ASKED_UI.includes(name)), ...INERT_UI]);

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

// One event of a pick-ui press → {press, swallow, tell}. `phase`: 'press' | 'release' | 'other' (a click, a menu...). `press`: what the
// press remembered (the same pressOn/isPick as a block pick: a click is told on release, over the same part, not moved).
// `viewOnly`: the press is on the code area's background (a pan of the code: viewing, never swallowed).
// THE VEIL (decision 0221, Keren 19.12): while a button question is open the whole editor is under a veil and nothing under it runs, not even the right answer. swallow: the editor's own handler must not see the press - except a name in `allow`, which the
// PLATFORM sent in `pick {ui: true, allow}` (pick-way.ts pickWayOf: the openers on the way to the asked button, and a window's closer): its press is told as any button's and ALSO reaches the editor, so the tab or window opens or closes.
// The editor never decides what passes (no list of its own: the old question-blind `navigation` of the contract is deleted). A name of `pickUi.inert` (a fan menu item, the cloud option) is swallowed
// and is said as "not a button" (`notButton`). Nothing else is ever said.
// A press elsewhere in the editor (a block, the background, a tile that has no button name) is remembered too, as NOT_A_BUTTON, and a click on it (let go there, not moved) is
// told as `notButton` (the message `picked {ui: null}`: the editor says the fact, the platform answers it). Nothing else is told for it.
export const NOT_A_BUTTON = '\u0000not-a-button';
export const uiPickStep = (press, phase, el, point, ctx, viewOnly = false, allow = []) => {
    const found = nameOfElement(el, ctx);
    // an inert part (a fan menu item, the cloud option) is swallowed and is no button: it says what a press on no button says, and counts for nothing
    const name = INERT_UI.includes(found) ? null : found;
    const swallow = !viewOnly && !(name && allow.includes(name));
    const where = name || NOT_A_BUTTON;
    if (phase === 'press') return {press: pressOn(where, point), swallow, tell: null, notButton: false};
    if (phase === 'release') {
        const picked = isPick(press, where, point);
        return {press: null, swallow, tell: picked && name ? name : null, notButton: picked && !name};
    }
    return {press, swallow, tell: null, notButton: false};
};

// What a `pick` message asks: {picking, ui, allow, asked}. `ui` only with `ui: true` and only while on; without it the pick is the block pick as it was. `allow`: the strings of the message's `allow` (the names the platform lets through the veil); `asked`: the name it asks about (never in `allow`: pressing it is the answer), whose box the code-area reports;
// `window-close` is always added here, even when the page sent none (contract windowClose), so a child is never trapped in a window.
export const pickMode = msg => {
    const ui = Boolean(msg.on && msg.ui === true);
    const sent = ui && Array.isArray(msg.allow) ? msg.allow.filter(name => typeof name === 'string') : [];
    return {picking: Boolean(msg.on), ui, allow: ui ? [...new Set([...sent, 'window-close'])] : [], asked: ui && typeof msg.asked === 'string' ? msg.asked : ''};
};

// said on 'editor-ready' and 'engine-welcome' next to the shared caps (an extra cap outside the shared session contract, like restore.js
// and snap-only.js): a page that never hears it is never sent `pick {ui: true}`.
export const PICK_UI_CAPS = Object.freeze(['pick-ui']);
export const withPickUiCap = message => {
    if (!message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...PICK_UI_CAPS.filter(cap => !message.caps.includes(cap))]};
};
