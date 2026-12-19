// pick-ui (contract cap 'pick-ui'): the page asks about a BUTTON of the editor, not a block. A press on an element that has a button
// name is told as `picked {ui: name}`; a press on anything else is told nothing and runs nothing. The editor says the fact only; the
// platform judges (decision 0124). The names are the existing target names (targets.js `UI`, the platform's `ui:<name>` keys): this
// is the reverse of targets.js (an element → its name), with no second list of selectors.
// Pure: guide.js hands in the element, the selectors and what the page looks like (the open tab, a sprite under the press).
import {isPick, pressOn} from './pick-press.js';

// The names a pick-ui may ask (the contract). `category` is not asked; `add-asset` cannot be resolved here, and `make-block` and the
// block-* dialog parts are resolved (targets.js) but not offered as a pick, so none of them is named or asked. `add-page` has no button.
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
// A press elsewhere in the editor (a block, the background, a tile that has no button name) is remembered too, as NOT_A_BUTTON, and a click on it (let go there, not moved) is
// told as `notButton` (the message `picked {ui: null}`: the editor says the fact, the platform answers it). Nothing else is told for it.
export const NOT_A_BUTTON = '\u0000not-a-button';
export const uiPickStep = (press, phase, el, point, ctx, viewOnly = false) => {
    const name = nameOfElement(el, ctx);
    const swallow = !viewOnly;
    const where = name || NOT_A_BUTTON;
    if (phase === 'press') return {press: pressOn(where, point), swallow, tell: null, notButton: false};
    if (phase === 'release') {
        const picked = isPick(press, where, point);
        return {press: null, swallow, tell: picked && name ? name : null, notButton: picked && !name};
    }
    return {press, swallow, tell: null, notButton: false};
};

// WHAT IS ON THE SCREEN NOW, as a fact for the page (contract `pickUi.pressable`, message `ui-pressable {names}`) and for the spotlight (the rect of each is a hole while a button is asked: one decision, so a
// button the page is told can be pressed is a button the gate lets through). A part is on the screen when it is drawn (it has a size), inside the window, pressable now (pressableAt), in the tab that is open (the lists of the costumes and
// the sounds share one element), and not behind a window of the editor (a library, a prompt: then only what is inside the window). The palette's "Make a Variable" button has no selector of its own: `ctx.makeVariableRect()`
// (its rect when the palette shows it, else null; targets.js). ctx: selectorOf, tabOpen, modal() → the open window's element or null, view() → {width, height}, makeVariableRect(). → [{name, rect}]
const visibleRect = (rect, view) => Boolean(rect && rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < view.width && rect.top < view.height);
// PRESSABLE NOW, as a type (a press on the middle of the rectangle reaches the part): the element on top at the middle of the part's visible rectangle is the part, or inside it. A stage that is full screen, a recording
// window, a menu or a keyboard drawn over the part leave it in the DOM with a size and a place, but a press lands on them: such a part is on the screen and cannot be pressed, so it is not told. `make`: the part has no
// element of its own (the palette's svg button): the element on top is named make-variable by ctx.buttonOf.
export const pressableAt = (rect, view, root, own, ctx = null) => {
    const x = (Math.max(rect.left, 0) + Math.min(rect.right, view.width)) / 2;
    const y = (Math.max(rect.top, 0) + Math.min(rect.bottom, view.height)) / 2;
    // the page's own layer (the veil of a freeze, the marks) is not "something on top": the platform's own gate for a question must never
    // make the very button it asks about unpressable (it would turn the question gone, and the freeze off, in a loop of two ticks)
    const isOwn = ctx && ctx.isOwn ? ctx.isOwn : null;
    const top = isOwn && root.elementsFromPoint ? root.elementsFromPoint(x, y).find(el => !isOwn(el)) || null : root.elementFromPoint ? root.elementFromPoint(x, y) : null;
    if (!top) return false;
    if (own) return top === own || Boolean(own.contains && own.contains(top));
    return Boolean(ctx && ctx.buttonOf && ctx.buttonOf(top) === 'make-variable');
};
export const buttonsOnScreen = (ctx, root = document) => {
    const view = ctx.view();
    const modal = ctx.modal();
    const out = [];
    for (const name of ASKED_UI) {
        if (LIST_TAB[name] && !ctx.tabOpen(LIST_TAB[name])) continue;
        const css = ctx.selectorOf(name);
        if (!css) continue;
        for (const el of root.querySelectorAll(css)) {
            if (modal && !modal.contains(el)) continue;
            const rect = el.getBoundingClientRect();
            if (visibleRect(rect, view) && pressableAt(rect, view, root, el, ctx)) out.push({name, rect});
        }
    }
    const make = modal ? null : ctx.makeVariableRect();
    if (visibleRect(make, view) && pressableAt(make, view, root, null, ctx)) out.push({name: 'make-variable', rect: make});
    return out;
};
// The names of what is on the screen, once each, in the contract's order: what the page is told (a fact only: the page decides what to ask)
export const pressableNames = buttons => ASKED_UI.filter(name => buttons.some(button => button.name === name));

// Told on load, on every change, and again now and then (a page that came up later still hears it): the sentence to say now, or null.
// `last`: {key, ticks} of what was told. → {last, message}
export const RESEND_TICKS = 10;
export const pressableToTell = (last, names) => {
    const key = names.join('|');
    if (last && last.key === key && last.ticks + 1 < RESEND_TICKS) return {last: {key, ticks: last.ticks + 1}, message: null};
    return {last: {key, ticks: 0}, message: {type: 'ui-pressable', names: [...names]}};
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
