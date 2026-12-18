// pick-ui (contract cap 'pick-ui'): the page asks about a BUTTON of the editor, not a block. A press on an element that has a button
// name is told as `picked {ui: name}`; a press on anything else is told nothing and runs nothing. The editor says the fact only; the
// platform judges (decision 0124). The names are the existing target names (targets.js `UI`, the platform's `ui:<name>` keys): this
// is the reverse of targets.js (an element → its name), with no second list of selectors.
// Pure: guide.js hands in the element, the selectors and what the page looks like (the open tab, a sprite under the press).
import {isPick, pressOn} from './pick-press.js';

// The names a pick-ui may ask (the contract). `category` is not asked; the buttons this editor cannot resolve (add-asset, make-block,
// block-*) are not here, so they are never named and never asked. `add-page` has no button in this editor.
export const ASKED_UI = Object.freeze([
    'green-flag', 'stop', 'add-backdrop', 'add-sprite', 'add-extension', 'code-tab', 'costumes-tab', 'sounds-tab', 'library-search',
    'stage', 'stage-tile', 'sprite-list', 'make-variable', 'tidy-blocks', 'costume-list', 'costume-tile', 'sound-list',
    'variable-name', 'variable-kept'
]);

// Parts with no entry of targets.js `UI`: found by their own mark
export const OWN_SELECTORS = Object.freeze({
    'costume-tile': '[data-guide="costume-tile"]',
    'variable-name': '[class*="prompt_variable-name-text-input_"]'
});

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
        for (const name of ASKED_UI) {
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
// swallow: the editor's own handler must not see it (the flag does not run, add-sprite does not open). Nothing else is ever said.
export const uiPickStep = (press, phase, el, point, ctx, viewOnly = false) => {
    const name = nameOfElement(el, ctx);
    const swallow = !viewOnly;
    if (phase === 'press') return {press: name ? pressOn(name, point) : null, swallow, tell: null};
    if (phase === 'release') return {press: null, swallow, tell: isPick(press, name, point) ? name : null};
    return {press, swallow, tell: null};
};

// The screen rect of every part of the page that has an asked name (what a spotlight opens during a pick-ui): `selectorOf` as above,
// `root` the document. A part that is not drawn (no size) opens nothing.
export const askedUiRects = (selectorOf, root = document) => {
    const out = [];
    for (const name of ASKED_UI) {
        const css = selectorOf(name);
        if (!css) continue;
        for (const el of root.querySelectorAll(css)) {
            const r = el.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0) out.push(r);
        }
    }
    return out;
};

// What a `pick` message asks: {picking, ui}. `ui` only with `ui: true` and only while on; without it the pick is the block pick as it was.
export const pickMode = msg => ({picking: Boolean(msg.on), ui: Boolean(msg.on && msg.ui === true)});

// said on 'editor-ready' and 'engine-welcome' next to the shared caps (an extra cap outside the shared session contract, like restore.js
// and snap-only.js): a page that never hears it is never sent `pick {ui: true}`.
export const PICK_UI_CAPS = Object.freeze(['pick-ui']);
export const withPickUiCap = message => {
    if (!message || message.type !== 'engine-welcome' || !Array.isArray(message.caps)) return message;
    return {...message, caps: [...message.caps, ...PICK_UI_CAPS.filter(cap => !message.caps.includes(cap))]};
};
