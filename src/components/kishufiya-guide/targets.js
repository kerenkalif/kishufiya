// כישופייה guide: where a target of the guide is on the screen right now.
// Targets (all optional fields; exactly one kind per target):
//   {block: opcode, in: 'palette'}            a block in the block palette (flyout)
//   {block: opcode, in: 'code', inside?: opcode}
//                                              a block in the open sprite's code; inside: prefer the one
//                                              that sits inside a block of that kind (e.g. control_forever)
//   {block, in: 'code', field}                 one of its inputs or fields, by Scratch's name (X, DY,
//                                              STOP_OPTION, TOUCHINGOBJECTMENU...): where to type a number
//                                              or open a menu; its value is reported with it
//   {block, in: 'palette' | 'code', to: {block, inside?, top?, where}}
//                                              a palette block, and where in the code it goes: under that
//                                              block (where 'next'), into its mouth ('substack'; an if-else's
//                                              "else" 'substack2') or into one of its inputs ('input:NAME') -
//                                              that place is outlined
//                                              (`drop`, or the input's `slot`). A block of the code moves
//                                              with the ones under it. top: of several such blocks, the one
//                                              under that hat; nth: 'last', the newest of them
//   {blockId}                                  one block of the open sprite's code, by id
//   {blockId | block, in: 'code', script: true}
//                                              the whole script that block is in, from its top block
//                                              down: every block under it, in its mouths and in its
//                                              inputs (via 'script'). Ringed alone - no arrow, no
//                                              words (guide.js): where the block a pointing question
//                                              asks for is, without singling it out (platform
//                                              point-help, 2026-11-08). The way to it (its sprite's
//                                              tile, the code tab) as for a block. An editor before
//                                              this rings the block itself, with the arrow
//   {category: id}                             a category of the palette (motion, looks, control, ...)
//   {ui: name}                                 a part of the editor, see UI below
//   {ui: 'add-asset'}                          the add button of the open costumes / sounds tab (the library's opener)
//                                              the sprite info's fields (sprite-name, -x, -y, -size, -direction, -visible):
//                                              missing 'pane-hidden' while the pane is folded away or not drawn (decision 65)
//   {sprite: name}                             a sprite's tile in the sprite list; with a block, a category
//                                              or a button, the sprite they belong to
//   {library: name}                            an item of the open library (sprites, backdrops...) by
//                                              the name it shows; while it is not in sight, the library's
//                                              search box (via 'search') - the child searches, nothing is
//                                              searched for them. Missing: 'library' while no library is
//                                              open, 'not-in-library' when it is open and the item is not in
//                                              it (detect.js libraryMissing)
//   {libraryTag: label}                        a category button of the open library, by its label (via
//                                              'library-tag'; platform decision 46, 2026-11-02). Missing:
//                                              'library' while no library is open, 'library-tag' when it is
//                                              open and has no such button. Pressing it is not the target's
//   {ui: 'stage', stageSprite: name}           a sprite on the stage itself, to click (via 'stage-sprite');
//                                              missing 'stage-hidden' / 'hidden' / 'offstage' / 'covered'
//                                              (with `by`, the sprite on it) when it cannot be clicked
//                                              (detect.js). An editor before 2026-10-28 rings the whole stage
//   {ui: 'stage', stagePoint: {x?, y?, sprite?}}
//                                              a point on the stage itself, in Scratch's coordinates (via
//                                              'stage-point'): a small round mark there, following the stage's
//                                              size and place. A coordinate left out is that sprite's own at
//                                              that moment (sprite: its name on the stage) - "set y to 0"
//                                              points at the sprite's x, y 0 (platform decision 28, stage 2);
//                                              missing 'stage-hidden' / 'offstage' / 'sprite' (a coordinate
//                                              left out and no such sprite). An editor before 2026-10-31 rings
//                                              the whole stage
//   {..., pressKey: true}                      any target, for a key to press: missing 'typing' while the
//                                              focus is in a box of the editor (the key would go there),
//                                              'stage-hidden' while the stage is hidden
// A palette block whose category is not in view resolves to its category: the child opens the
// category (the palette then scrolls to a block low in it, once). Any target that names a sprite (or
// 'Stage') other than the one open resolves to that sprite's tile first (ownerTile).

// Scratch's own prefix of each opcode → the palette's category id.
const CATEGORY_OF_PREFIX = {
    motion: 'motion',
    looks: 'looks',
    sound: 'sound',
    event: 'events',
    control: 'control',
    sensing: 'sensing',
    operator: 'operators',
    data: 'variables',
    procedures: 'myBlocks',
    argument: 'myBlocks',
    pen: 'pen',
    music: 'music',
    videoSensing: 'videoSensing',
    text2speech: 'text2speech',
    // every extension a lesson may add (the platform's schema add_extension): its category's id is its own (K12)
    translate: 'translate'
};
export const categoryOf = opcode => CATEGORY_OF_PREFIX[String(opcode).split('_')[0]] || null;

// Parts of the editor by the names of their CSS modules ("[file]_[class]_[hash]", webpack.config.js):
// the file and class names stay put across builds, only the hash changes.
const UI = {
    'green-flag': '[class*="green-flag_green-flag_"]',
    'stop': '[class*="stop-all_stop-all_"]',
    'add-sprite': '[class*="sprite-selector_add-button_"]',
    'add-backdrop': '[class*="stage-selector_add-button_"]',
    // the "add extension" button at the palette's bottom-left (gui.jsx extension-button); the extension's tile is then a library item
    'add-extension': '[class*="gui_extension-button_"]',
    // the tile's own pressable part (header + thumbnail, stage-selector.jsx data-guide): not the whole box, which also holds the add-backdrop button
    'stage-tile': '[data-guide="stage-tile"]',
    'stage': '[class*="stage_stage_"]',
    'sprite-info': '[class*="sprite-info_sprite-info_"]',
    'code-tab': '[class*="gui_tab-list_"] > li:nth-child(1)',
    'costumes-tab': '[class*="gui_tab-list_"] > li:nth-child(2)',
    'sounds-tab': '[class*="gui_tab-list_"] > li:nth-child(3)',
    // the "add" button (the action menu's main button) of the open costumes / sounds / backdrops tab (asset-panel/selector.jsx
    // passes data-guide to action-menu.jsx): one asset panel is mounted at a time, so it is that tab's. Not by class: the sprite
    // and backdrop add buttons are the same component, and the build has no stable class for the panel's own (selector_ is shared)
    'add-asset': '[data-guide="add-asset"]',
    // the whole list of the open tab's costumes (backdrops) or sounds - one asset panel is mounted at a time -
    // and the sprites beside the stage (platform: a "look" step, SPEC-lesson-flow 3.2.3)
    'costume-list': '[class*="selector_list-area_"]',
    'sound-list': '[class*="selector_list-area_"]',
    'sprite-list': '[class*="sprite-selector_items-wrapper_"]',
    'menu-bar': '[class*="menu-bar_menu-bar_"]',
    // the "ארגן בלוקים" button of the menu bar (menu-bar.jsx data-guide): the lesson rings it when scripts lie on each other
    'tidy-blocks': '[data-guide="tidy-blocks"]',
    // the sprite info's fields by the editor's own marks (data-guide in sprite-info.jsx, direction-picker.jsx,
    // toggle-buttons.jsx): no index, no label text (translated) - a field cannot be taken for its neighbour
    'sprite-name': '[data-guide="sprite-name"]',
    'sprite-x': '[data-guide="sprite-x"]',
    'sprite-y': '[data-guide="sprite-y"]',
    'sprite-size': '[data-guide="sprite-size"]',
    // the direction box itself: it is in the DOM also while the dial popover is closed (the popover opens on its focus)
    'sprite-direction': '[data-guide="sprite-direction"]',
    // the show / hide pair of buttons (both, as the child sees them)
    'sprite-visible': '[data-guide="sprite-visible"]',
    'variable-kept': '[class*="prompt_cloud-option_"]',
    // the way out of a window opened during a button question (freeze-contract windowClose, the `window-close` name: always allowed through the veil): the X or back of a modal's header (library) and the cancel and OK row of the variable window
    'window-close': '[class*="modal_header-item-close_"], [class*="prompt_button-row_"]',
    // the fan of the add-sprite / add-backdrop button (surprise, paint, upload): pickUi.inert, swallowed and never told
    'add-menu-item': '[class*="action-menu_more-buttons-outer_"]',
    // the parts of the open "make a block" window (data-guide in custom-procedures.jsx; cap 'my-blocks'); the window's own
    // labels are the editor's Hebrew: הוסיפו קלט (מספר או טקסט | בוליאני), הוסיפו תווית, הפעלה ללא רענון מסך, ביטול, אישור
    'block-add-value': '[data-guide="block-add-value"]',
    'block-add-boolean': '[data-guide="block-add-boolean"]',
    'block-add-label': '[data-guide="block-add-label"]',
    'block-warp': '[data-guide="block-warp"]',
    'block-ok': '[data-guide="block-ok"]',
    'block-cancel': '[data-guide="block-cancel"]',
    'library-search': '[class*="library_filter-input_"], [class*="filter_filter-input_"]'
};
import {codeWorkspace} from '../../lib/code-workspace.js';
import {bringIntoView} from './reveal.js';
import {blockPartRect, procOf, protoArgBlock} from './my-blocks.js';
import {tileEndOf, tilePlace, paletteEndOf} from './value-mark.js';
import {SCRIPTS_ID, coveredBy, fieldInPane, firstScriptSpot, libraryMissing, samplePoints, scriptsScrollX, scriptsScrollY, scriptsScroller, spriteOnStage, stagePointOf, stagePointOnScreen,
    typing} from './detect.js';

// The tab a list lives in: while another tab is open the tab is pointed at first, like a closed category.
export const TAB_OF_LIST = {'costume-list': 'costumes-tab', 'costume-tile': 'costumes-tab', 'sound-list': 'sounds-tab'};

// The sprite info pane's parts: when the pane is collapsed or not drawn, they are missing 'pane-hidden' (not 'ui').
const PANE_FIELDS = new Set(['sprite-name', 'sprite-x', 'sprite-y', 'sprite-size', 'sprite-direction', 'sprite-visible']);
export const isPaneField = name => PANE_FIELDS.has(name);
// The delete x of a selected sprite, costume or sound tile (delete-button.jsx data-guide): it sits on the tile's corner, inside the
// tile's box, and is never the step's press - a press on it is not told as a press of the tile (press-tell.js `holes`).
export const deleteHoles = () => Array.from(document.querySelectorAll('[data-guide="tile-delete"]')).map(rectOf).filter(Boolean);
export const uiSelector = name => UI[name] || null;
// Is a visible sprite of the stage under this screen point? (scratch-render picks the top one: a press on a sprite is the sprite)
export const spriteAtPoint = (vm, point) => {
    if (!vm || !vm.renderer || !point) return false;
    const canvas = rectOf(vm.renderer.canvas);
    if (!canvas || point.x < canvas.left || point.x > canvas.right || point.y < canvas.top || point.y > canvas.bottom) return false;
    const ids = vm.runtime.targets.filter(t => !t.isStage && t.visible).map(t => t.drawableID);
    try {
        return vm.renderer.pick(point.x - canvas.left, point.y - canvas.top, 1, 1, ids) >= 0;
    } catch (e) {
        return false; // ignored: no skin yet, so no sprite to press
    }
};
// The palette's "Make a Variable" button, found by its callback (the way resolve finds it): its flyout button, or null
const makeVariableButton = () => {
    const ws = workspace();
    const flyout = ws && ws.getFlyout && ws.getFlyout();
    const create = ws && ws.getButtonCallback && ws.getButtonCallback('CREATE_VARIABLE');
    if (!flyout || !create) return null;
    const button = (flyout.buttons_ || []).find(one => one.callback_ === create);
    return button && button.svgGroup_ ? {button, flyout} : null;
};
// the palette's "Make a Variable" button's box on screen, or null (rects-dom.js openerBoxes)
export const makeVariableButtonBox = () => {
    const found = makeVariableButton();
    const r = found && found.button.svgGroup_.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? r : null;
};
// 'make-variable' when `el` is inside that button
export const makeVariableButtonOf = el => {
    const found = el && el.closest ? makeVariableButton() : null;
    return found && found.button.svgGroup_.contains(el) ? 'make-variable' : null;
};
export const uiElement = name => (UI[name] ? document.querySelector(UI[name]) : null);
// The words that say what a box to type in is (the "y" over the sprite's y number; "Variable name" over the new variable's box):
// the page keeps its bubble off them too (guide-at `label`, bubble-marks.ts). Two shapes in the editor: the box inside a <label>
// with the words in a span (the sprite info), or the words in their own element above it (the prompt's `prompt_label_`).
// null for a box with none.
const PROMPT_LABEL = '[class*="prompt_label_"]';
export const inputLabel = el => {
    if (!el || el.tagName !== 'INPUT' || !el.closest) return null;
    const label = el.closest('label');
    const words = label ?
        Array.from(label.querySelectorAll('span')).find(span => !span.contains(el) && span.textContent.trim()) :
        el.closest('[class*="prompt_body_"]') && el.closest('[class*="prompt_body_"]').querySelector(PROMPT_LABEL);
    return words ? rectOf(words) : null;
};
// A box to type in together with the words that say what it is: the one rectangle around both (Keren 25.11.2026: an
// explanation of a property of the sprite talks about its name and its value, "כיוון" and the number - the soft mark
// of what is talked about goes around both, never around the number alone). null for a box with no words: the box
// itself is all there is.
export const withLabel = (rect, label) => {
    if (!rect || !label) return null;
    const left = Math.min(rect.left, label.left);
    const top = Math.min(rect.top, label.top);
    const right = Math.max(rect.right, label.right);
    const bottom = Math.max(rect.bottom, label.bottom);
    return {left, top, right, bottom, width: right - left, height: bottom - top};
};
// What the SOFT mark is drawn around (guide.js: a window's soft mark, a place's): the target with its words when
// it has them (`named`), else the target. The red ring - where to act - stays on the box alone, and so does what
// guide-at tells (`rect`, with `label` apart): nothing the page reads changes.
export const softFound = found => {
    if (!found || !found.named) return found;
    return {...found, rect: found.named};
};

// guide-at `stage` (platform side-rule.ts): the stage's box for a target inside it (a sprite, a point, the flag, the stage
// itself), in the same pixels as `rect`; null for any other target, and an old base ignores it.
export const stageFrame = more => (more && more.stage ? frameOf(more.stage) : null);

// A DOMRect as guide-at says a place: {left, top, width, height}, whole pixels (width and height from right and bottom).
export const frameOf = rect => rect ? {
    left: Math.round(rect.left),
    top: Math.round(rect.top),
    width: Math.round(rect.right - rect.left),
    height: Math.round(rect.bottom - rect.top)
} : null;

// A window of the editor over it (a library, a prompt), and in a prompt the box to name a new message or
// variable.
const WINDOW = '[class*="modal_modal-overlay"]';
const NAME_BOX = '[class*="prompt_variable-name-text-input_"]';
const TAG_BUTTON = '[class*="tag-button_tag-button_"]';
const TAG_ACTIVE = '[class*="tag-button_active_"]';
const labelOf = el => String(el.textContent).trim();
// The category the open library is showing, by its button's label: null when no library with categories is open
// (platform decision 46: the page rings the category first, and the item once the library is on the right one)
const libraryTag = () => {
    const overlay = document.querySelector(WINDOW);
    const active = overlay && overlay.querySelector(TAG_BUTTON + TAG_ACTIVE);
    return active ? labelOf(active) : null;
};
const libraryTagButton = label => {
    const overlay = document.querySelector(WINDOW);
    const wanted = String(label).trim()
        .toLowerCase();
    if (!overlay) return null;
    for (const el of overlay.querySelectorAll(TAG_BUTTON)) {
        if (labelOf(el).toLowerCase() === wanted) return el;
    }
    return null;
};
// A library window also says `categories` (has it a category row at all) and `settled` (items drawn and the
// opening category applied; library.jsx puts it on data-kishufiya-settled). Left out when no library is open.
// `failed`: the library's list never came (data-kishufiya-load-failed, library-load.js) - it will not settle. The platform
// ends its wait for the library and logs it; the child sees what he saw before (the spinner): no sentence yet (platform
// decision pending, guide-settled report). Said only when it is so.
export const editorWindow = () => {
    const overlay = document.querySelector(WINDOW);
    const mark = overlay && overlay.querySelector('[data-kishufiya-settled]');
    const extra = mark ? {
        settled: mark.getAttribute('data-kishufiya-settled') === 'true',
        categories: overlay.querySelectorAll(TAG_BUTTON).length > 0,
        ...(mark.getAttribute('data-kishufiya-load-failed') === 'true' ? {failed: true} : {})
    } : {};
    return {
        open: Boolean(overlay),
        naming: Boolean(document.querySelector(NAME_BOX)),
        tag: libraryTag(),
        ...extra
    };
};

const libraryItem = name => {
    const wanted = String(name).trim()
        .toLowerCase();
    for (const el of document.querySelectorAll('[class*="library-item_library-item-name_"]')) {
        if (el.textContent.trim().toLowerCase() === wanted) {
            return el.closest('[class*="library-item_library-item_"]') || el;
        }
    }
    return null;
};

export const workspace = codeWorkspace;

const shown = rect => rect && rect.width > 0 && rect.height > 0;
const rectOf = el => {
    if (!el || !el.getBoundingClientRect) return null;
    const rect = el.getBoundingClientRect();
    return shown(rect) ? rect : null;
};

const flyoutSvg = ws => {
    const flyout = ws && ws.getFlyout && ws.getFlyout();
    return flyout && flyout.svgGroup_ ? flyout.svgGroup_ : null;
};

// The code area: the workspace's SVG without the palette's categories and blocks beside it.
export const codeArea = () => {
    const ws = workspace();
    const svg = rectOf(ws && ws.getParentSvg());
    if (!svg) return null;
    let left = svg.left;
    let right = svg.right;
    const side = [rectOf(flyoutSvg(ws)), rectOf(document.querySelector('.blocklyToolboxDiv'))];
    for (const r of side) {
        if (!r) continue;
        const center = (r.left + r.right) / 2;
        if (center > (svg.left + svg.right) / 2) right = Math.min(right, r.left);
        else left = Math.max(left, r.right);
    }
    if (right - left < 20) return null;
    // below the top and above the bottom the base keeps for its strips (guide.js reserve; SPEC-editor-base 15.1): no drop is accepted there
    const kept = ws.kishufiyaReserved > 0 ? ws.kishufiyaReserved : 0;
    const keptBottom = ws.kishufiyaReservedBottom > 0 ? ws.kishufiyaReservedBottom : 0;
    return {left, right, top: svg.top + kept, bottom: svg.bottom - keptBottom, width: right - left, height: Math.max(0, svg.bottom - svg.top - kept - keptBottom)};
};

const realBlock = block => {
    let b = block;
    while (b && b.isShadow && b.isShadow()) b = b.getParent();
    return b;
};

// The kinds of the blocks around a block, innermost first ("inside" a forever, an if...).
export const surrounding = block => {
    const kinds = [];
    let b = block && block.getSurroundParent();
    while (b) {
        kinds.push(b.type);
        b = b.getSurroundParent();
    }
    return kinds;
};

// The scrolling box a target sits in, as the base asks for it (guide-at `scroller`, SPEC-editor-base 3.3 item 7): which box, as much of
// it as the window shows, and its scroll. The editor decides nothing about it: the base asks for the scroll ('guide-scroll') and the
// editor does it (scrollContainer).
const spanOf = rect => ({top: Math.max(rect.top, 0), bottom: Math.min(rect.bottom, window.innerHeight || rect.bottom)});
const listBoxes = {}; // the scrolling lists by the id the base knows them by, as last reported

// The nearest ancestor that scrolls by itself (the sprite list's wrapper, the library's grid), null for none.
const scrollerOf = el => {
    for (let up = el && el.parentElement; up; up = up.parentElement) {
        if (up.scrollHeight > up.clientHeight + 1 && /auto|scroll/.test(window.getComputedStyle(up).overflowY)) return up;
    }
    return null;
};
const listScroller = (id, el) => {
    const list = scrollerOf(el);
    const box = list && rectOf(list);
    if (!box) return null;
    listBoxes[id] = list;
    return {id, ...spanOf(box), scrollTop: list.scrollTop, maxScrollTop: list.scrollHeight - list.clientHeight};
};
// The box of the scrolling container the base knows by `id` (guide-at `scroller`): the palette's area, the code area, or a list as last
// reported. For guide-at `clip` (rects.js); null when it is not on screen.
export const scrollerBox = id => {
    if (id === 'palette') return rectOf(flyoutSvg(workspace()));
    if (id === 'scripts') return codeArea();
    return rectOf(listBoxes[id]);
};
// The palette's own scroll is in px of the screen here (-scrollY); the flyout's scrollTo takes workspace units
const paletteScroller = (fws, area) => {
    const metrics = fws.getMetrics();
    return {id: 'palette', ...spanOf(area), scrollTop: Math.max(0, -fws.scrollY), maxScrollTop: metrics.contentHeight - metrics.viewHeight};
};
// A palette block's box on the screen. scratch-blocks does not draw a block that is wholly out of the palette's view (its
// intersection_observer.js hides the block's group), and a group that is not drawn has no box: in a low window "קבע y" is under the
// palette's edge, was "not there", and the arrow stayed on its category for ever (Keren, 2026-11-17, laptops). Its place then comes from
// the block itself - where it is in the palette and its size, as the palette would draw it - so the base can ask for the scroll.
// `area`: the palette's box; RTL: a block's x is its right edge.
export const paletteBlockBox = ({area, scrollX, scrollY, scale, rtl, x, y, width, height}) => {
    const left = area.left + scrollX + ((rtl ? x - width : x) * scale);
    const top = area.top + scrollY + (y * scale);
    return {left, top, width: width * scale, height: height * scale, right: left + (width * scale), bottom: top + (height * scale)};
};
const paletteBlockRect = (block, fws, area) => {
    const drawn = rectOf(block.getSvgRoot());
    if (drawn || !area || !block.getRelativeToSurfaceXY || !block.getHeightWidth) return drawn;
    const at = block.getRelativeToSurfaceXY();
    const size = block.getHeightWidth();
    const box = paletteBlockBox({area, scrollX: fws.scrollX || 0, scrollY: fws.scrollY || 0, scale: fws.scale || 1, rtl: Boolean(fws.RTL),
        x: at.x, y: at.y, width: size.width, height: size.height});
    return shown(box) ? box : null;
};
// Whether the whole of a rect is within what the box shows: only to hold the mark back until the base has scrolled to it
const within = (rect, scroller) => Boolean(rect && scroller) && rect.top >= scroller.top && rect.bottom <= scroller.bottom;

// The code area's scroll, for a dock frame the base wants whole inside it (guide-at `dropScroller`); null without a workspace.
export const codeScroller = () => {
    const ws = workspace();
    return ws && ws.getMetrics ? scriptsScroller(ws.getMetrics()) : null;
};

// The base's 'guide-scroll' {container, top}: scrolls the box (top in the screen's px, as the scroller said it). Not 0 for the
// palette: scratch-blocks takes a target of 0 for none, and does not scroll.
export const scrollContainer = (container, top, left) => {
    if (container === 'palette') {
        const ws = workspace();
        const flyout = ws && ws.getFlyout();
        const fws = flyout && flyout.getWorkspace();
        if (fws) flyout.scrollTo(Math.max(1, top / fws.scale));
        return;
    }
    if (container === SCRIPTS_ID) {
        const ws = workspace();
        if (ws && ws.scroll && ws.getMetrics) {
            const m = ws.getMetrics();
            ws.scroll(Number.isFinite(left) ? scriptsScrollX(m, left) : ws.scrollX, scriptsScrollY(m, top));
        }
        return;
    }
    if (listBoxes[container]) listBoxes[container].scrollTop = top;
};

// The base's 'guide-reveal' (the target it said is found but not in the child's sight): the target is brought into view by the ONE
// mechanism (reveal.js bringIntoView) - every scrollable box it sits in is scrolled so that it is centred. The element is found by the
// same finders `resolve` uses. A palette block is centred in the open category's own scroll (the palette is no DOM box); a block of a
// category that is not open stays as it is: the guide rings the category's tab, the child opens it (Keren, 2026-10-25: no auto switch). A block of the
// code is centred by the workspace's centerOnBlock (another sprite's block: false).
// -> whether anything was found to scroll to
export const revealTarget = (target, vm, mayScrollCode = false) => {
    if (!target) return false;
    if (target.in === 'palette' && target.block && !target.category) {
        const ws = workspace();
        const flyout = ws && ws.getFlyout && ws.getFlyout();
        const fws = flyout && flyout.getWorkspace();
        const area = rectOf(flyoutSvg(ws));
        const block = paletteBlockOf(fws, target);
        const rect = block && area && paletteBlockRect(block, fws, area);
        const toolbox = ws && ws.getToolbox && ws.getToolbox();
        const selected = toolbox && toolbox.getSelectedItem && toolbox.getSelectedItem();
        if (!rect || !(selected && selected.id_ === categoryOf(target.block))) return false;
        const now = paletteScroller(fws, area);
        const top = now.scrollTop + ((rect.top + (rect.bottom - rect.top) / 2) - (area.top + (area.bottom - area.top) / 2));
        scrollContainer('palette', Math.max(0, Math.min(top, now.maxScrollTop)));
        return true;
    }
    // a block of the CODE: the code area scrolls to it - the same centerOnBlock the guide's own scroll to a block uses (guide.js centerOn).
    // A block of another sprite stays as it is (the editor does not switch the sprite by itself, as for a closed category): false.
    if ((target.block || target.blockId) && target.in !== 'palette' && !target.category && !target.library && !target.ui) {
        const ws = workspace();
        // a bare `draw` never scrolls the code (SPEC-editor-base 3.2.1, draw-mark.js scrollsFor): the caller says whether this guide may
        if (!mayScrollCode || !ws || !ws.centerOnBlock || ownerTile(target, vm)) return false;
        const block = codeBlock(ws, target);
        if (!block) return false;
        ws.centerOnBlock(block.id);
        return true;
    }
    let el = null;
    if (target.library) el = libraryItem(target.library);
    else if (target.ui === 'costume-tile' && Number.isInteger(target.costume)) el = document.querySelector(`[data-guide="costume-tile"][data-index="${target.costume}"]`);
    else if (target.ui) el = uiElement(target.ui);
    else if (target.sprite && !target.block && !target.blockId && !target.category) el = tileOf(vm, target.sprite);
    if (!el) return false;
    bringIntoView(el);
    return true;
};

// a sprite's tile: held back (told, not drawn) until the sprite list shows all of it, and the list's box said for the base
const spriteScroller = tile => {
    const scroller = listScroller('sprite-list', tile);
    return scroller ? {scroller, scrolling: !within(rectOf(tile), scroller)} : {};
};
const editingTarget = vm => (vm && vm.editingTarget) || null;
const spriteTile = name => {
    for (const el of document.querySelectorAll('[class*="sprite-selector-item_sprite-name_"]')) {
        if (el.textContent.trim() === name) {
            return el.closest('[class*="sprite-selector-item_sprite-selector-item_"]') || el;
        }
    }
    return null;
};

// Sizes of the editor's blocks the guide measures with, in workspace units (x ws.scale on the screen).
const METRICS = {
    notch: 8, // a block's bottom notch: 'next' joins this far above its bottom
    arm: 16, // a C-block's top arm: its empty mouth starts this far in
    row: 48, // one row of a block: an empty mouth is this far below the C-block's top
    scriptGap: 32 // a new script goes this far under the lowest one
};
// ...and on the screen, in pixels

// The tile of a sprite - or the backdrop's, for the stage's name ('Stage') - in the sprite list.
const tileOf = (vm, name) => {
    const stage = vm && vm.runtime.getTargetForStage && vm.runtime.getTargetForStage();
    return stage && stage.getName() === name ? uiElement('stage-tile') : spriteTile(name);
};

// The palette's block a target names (a variable's reporter by its name: all of them are one kind of block)
const paletteBlockOf = (fws, target) => {
    const ofIt = b => b.type === target.block &&
        (!target.variable || (b.getField('VARIABLE') && b.getField('VARIABLE').getText() === target.variable)) &&
        (!target.proc || procOf(b) === target.proc);
    return fws ? fws.getTopBlocks(false).find(ofIt) : null;
};

// Where a block is let go when the guide's end is a sprite's tile (the target's `toTile`, a place like `to`): that tile's box and centre, for the
// guide to report as the place (guide-at drop / dropRect / accept = the sprite list's visible box, 'clip') - the base draws the outline there.
// null: the guide has no tile end, or the tile is not on the screen. `found`: the guide's ring (only a block of the code is dragged).
export const tileEnd = (target, found, vm) => {
    const name = tileEndOf(target);
    if (!found || found.via !== 'block' || name === null) return null;
    const tile = tileOf(vm, name);
    const rect = rectOf(tile);
    if (!rect) return null;
    const list = spriteScroller(tile).scroller;
    return tilePlace(rect, list ? scrollerBox(list.id) : null);
};

// Where a block to delete is let go: the block palette's visible box (the target's `toPalette`; both editors delete a block by dragging it
// there), reported like a tile end (drop / dropRect / accept all that box, 'clip'). null: no palette end, the ring is not a block, or no palette on screen.
export const paletteEnd = (target, found) => {
    // a block of the CODE only (same as the scratchjr 'code' via): a palette block is not deleted
    if (!paletteEndOf(target) || !found || found.via !== 'block' || target.in === 'palette') return null;
    const box = scrollerBox('palette');
    return box ? tilePlace(box, box) : null;
};

// A target of one sprite while another is open: that sprite's tile, to open it first - a palette block,
// a category, a button (its costumes tab) or a block of the code all belong to the sprite they name.
// -> {rect, via: 'sprite'}; {missing: 'sprite'} when there is no such tile; null when it is open already.
const ownerTile = (target, vm) => {
    const open = editingTarget(vm);
    if (!target.sprite || !open || open.getName() === target.sprite) return null;
    const tile = tileOf(vm, target.sprite);
    const rect = rectOf(tile);
    return rect ? {rect, via: 'sprite', way: {kind: 'sprite', name: target.sprite}, ...spriteScroller(tile)} : {missing: 'sprite'};
};

// `exclude`: a block that is not it (the block being moved is not its own anchor)
const codeBlock = (ws, target, exclude) => {
    if (target.blockId) return realBlock(ws.getBlockById(target.blockId));
    let all = ws.getAllBlocks(false).filter(b => b.type === target.block && !b.isShadow() && b.id !== exclude);
    // top: the one in the script that starts with that hat (two forevers: the flag's, not the clone's)
    if (target.top) all = all.filter(b => b.getRootBlock().type === target.top);
    // proc: of several made blocks, the one with that proccode - the script under its define hat (top: 'procedures_definition'), or the block itself
    if (target.proc) all = all.filter(b => procOf(target.top === 'procedures_definition' ? b.getRootBlock() : b) === target.proc);
    if (target.inside) {
        const within = all.find(b => surrounding(b).includes(target.inside));
        if (within) return within;
    }
    // last: the newest of them (the second "when key pressed" the child just added)
    if (target.nth === 'last') return all[all.length - 1] || null;
    return all[0] || null;
};

// Where a dragged block goes, measured on the blocks as drawn (the connections' own coordinates came
// out shifted in a right-to-left editor): the anchor block's starting corner and its bottom ('next'),
// the top of its mouth ('substack', an if-else's "else" mouth 'substack2'), or the input's slot
// ('input:NAME'); or the anchor block to scroll
// to when it is out of the code area's view.
const dropPoint = (ws, to, moved) => {
    const anchor = codeBlock(ws, to, moved);
    if (!anchor) return {missing: 'no-anchor'};
    const own = rectOf(anchor.svgPath_ || anchor.getSvgRoot());
    if (!own) return {offscreen: anchor};
    const startX = r => (ws.RTL ? r.right : r.left);
    if (to.where && to.where.startsWith('input:')) {
        const input = anchor.getInput(to.where.slice(6));
        const filler = input && input.connection && input.connection.targetBlock();
        // an empty slot with nothing in it (a condition's hexagon): the shape scratch-blocks draws for it - there
        // was no outline at all for "לא" into "חכה עד ש" (donuts 8.9, 2026-10-26)
        const shape = !filler && input && input.outlinePath;
        const slot = filler ? rectOf(filler.svgPath_ || filler.getSvgRoot()) : (shape && rectOf(shape));
        // the slot itself is outlined: a block's width stuck out of it into empty space (2026-10-25)
        return slot ? {point: {x: startX(slot), y: slot.top}, slot, anchor} : {missing: 'no-connection'};
    }
    if (to.where === 'substack' || to.where === 'substack2') {
        const mouth = anchor.getInput(to.where === 'substack2' ? 'SUBSTACK2' : 'SUBSTACK');
        const first = mouth && mouth.connection && mouth.connection.targetBlock();
        const inside = first && rectOf(first.svgPath_ || first.getSvgRoot());
        if (inside) return {point: {x: startX(inside), y: inside.top}, anchor};
        const arm = METRICS.arm * ws.scale;
        const x = ws.RTL ? own.right - arm : own.left + arm;
        // an empty "else": as far down the block as its mouth's connection is (only its height is used - the
        // connections' own coordinates came out shifted sideways in a right-to-left editor)
        if (to.where === 'substack2') {
            const conn = mouth && mouth.connection;
            const top = anchor.getRelativeToSurfaceXY();
            if (!conn || typeof conn.y_ !== 'number') return {missing: 'no-connection'};
            return {point: {x, y: own.top + ((conn.y_ - top.y) * ws.scale)}, anchor};
        }
        // an empty mouth: under the C-block's top arm, one row down
        return {point: {x, y: own.top + (METRICS.row * ws.scale)}, anchor};
    }
    // next: right under the block's own row (its notch at the bottom left aside)
    return {point: {x: startX(own), y: own.bottom - (METRICS.notch * ws.scale)}, anchor};
};

// A free spot for a new script, in screen pixels: under the lowest script of the open sprite, lined up with
// the scripts' starting edge; with no code at all, the code area's top corner on the side the scripts start
// from (detect.js firstScriptSpot, `anchor` null: nothing to scroll to) - the very first hat of an empty sprite
// had no outline, every later one did (2026-10-31); null when the spot is out of the code area's view.
// With `anchor`, the lowest script: the guide scrolls to it when the spot is out of sight (donuts 11.9,
// 2026-10-26: the outline was under the code area's bottom, and nothing scrolled). {anchor, out: true}: that
// script is not drawn at all (out of view), so there is no spot to measure yet.
const findFreeSpot = ws => {
    const tops = ws.getTopBlocks(false);
    if (!tops.length) {
        const spot = firstScriptSpot({area: codeArea(), rtl: Boolean(ws.RTL)});
        return spot ? {...spot, anchor: null} : null;
    }
    // the lowest by the workspace's own coordinates: a script out of view is not drawn, and has no rect
    const bottomOf = b => b.getRelativeToSurfaceXY().y + b.getHeightWidth().height;
    const lowest = tops.reduce((a, b) => (bottomOf(b) > bottomOf(a) ? b : a));
    const low = rectOf(lowest.getSvgRoot());
    if (!low) return {anchor: lowest, out: true};
    const rects = tops.map(b => rectOf(b.getSvgRoot())).filter(Boolean);
    const x = ws.RTL ? Math.max(...rects.map(r => r.right)) : Math.min(...rects.map(r => r.left));
    const y = Math.max(...rects.map(r => r.bottom)) + (METRICS.scriptGap * ws.scale);
    return {x, y, anchor: lowest};
};
// While a block is dragged it is among the top blocks: the spot found before the drag stays.
let lastFreeSpot = null;
const freeSpot = ws => {
    if (ws.isDragging && ws.isDragging()) return lastFreeSpot;
    lastFreeSpot = findFreeSpot(ws);
    return lastFreeSpot;
};

// One input or field of a block: the field itself (a menu on the block), or what fills the input (the
// number's own shadow block, a menu block, or a block the child put there). With its value as shown.
const fieldOf = (block, name) => {
    const field = block.getField && block.getField(name);
    // `raw`: the value itself, not as shown - a menu shows it translated ("חץ ימינה" for 'right arrow')
    if (field) return {rect: rectOf(field.getSvgRoot()), value: field.getText(), raw: String(field.getValue())};
    const input = block.getInput && block.getInput(name);
    const filler = input && input.connection && input.connection.targetBlock();
    if (!filler) return null;
    const row = filler.inputList && filler.inputList[0] && filler.inputList[0].fieldRow;
    const own = row && row[0];
    return {
        rect: rectOf(filler.svgPath_ || filler.getSvgRoot()),
        value: filler.isShadow() && own ? own.getText() : null,
        raw: filler.isShadow() && own && own.getValue ? String(own.getValue()) : null
    };
};

// A palette button found by its callback (its words are translated): its box when it is in the palette's view; out of the
// palette's view, its category - as for a block
const paletteButtonTarget = (callbackKey, category) => {
    const ws = workspace();
    const flyout = ws && ws.getFlyout();
    const create = ws && ws.getButtonCallback && ws.getButtonCallback(callbackKey);
    const button = flyout && create && (flyout.buttons_ || []).find(one => one.callback_ === create);
    const rect = button && rectOf(button.svgGroup_);
    const area = rectOf(flyoutSvg(ws));
    if (rect && area && rect.top >= area.top && rect.bottom <= area.bottom) return {rect, via: 'ui'};
    const item = rectOf(document.querySelector(`.scratchCategoryId-${category}`));
    return item ? {rect: item, via: 'category', category, way: {kind: 'category', name: category}} : {missing: 'ui'};
};

// A block of the code and where it goes (`to`): the ring on the block and the outline of the place it is let go
const dropAnswer = (ws, to, block, own) => {
    const drop = dropPoint(ws, to, block.id);
    if (drop.offscreen) return {rect: own, via: 'block', block: drop.offscreen};
    if (!drop.point) return {rect: own, via: 'block', block};
    return {rect: own, via: 'block', block, drop: drop.point, slot: drop.slot, anchor: drop.anchor};
};

// → {rect, via, way?} where via says what is pointed at: 'block', 'category', 'ui', 'sprite', 'field', 'script';
// {offscreen: true, block} for a block of the code out of the code area's view;
// or {missing: reason} when it is nowhere on the screen.
// `way` (guide-at, SPEC-editor-base 3.2.1): absent when the target itself is in sight (guide.js tells it as null); else what is in
// the way and shown instead, {kind: 'category' | 'sprite' | 'tab' | 'search', name} - said where it is known (the places below that
// set it), never derived from `via`.
export const resolve = (target, vm) => {
    if (!target) return {missing: 'no-target'};
    // a key to press, while the focus is in a box of the editor: the key would go there (any target - an older
    // lesson's key step points anywhere)
    if (target.pressKey && typing(document.activeElement)) return {missing: 'typing'};
    // A sprite's own target while another sprite is open: its tile first. With no such tile a target of
    // the code is missing (a block of that kind in the open sprite is not it); a palette block, a category
    // or a button is shown as it is (a sprite the child named otherwise).
    const owner = (target.block || target.blockId || target.category || target.ui || target.protoArg) && ownerTile(target, vm);
    if (owner && (owner.rect || !(target.in === 'palette' || target.category || target.ui))) return owner;
    // A target of the code or the palette while the costumes or the sounds are open: the code tab first
    // (a step that drew a costume left the child there, and the next block was "nowhere" - donuts 12.2,
    // 2026-10-26)
    if (target.block || target.blockId || target.category || target.ui === 'make-variable' || target.ui === 'variable-name' ||
        target.ui === 'tidy-blocks' || target.ui === 'make-block' || target.protoArg) {
        const tab = uiElement('code-tab');
        const rect = tab && !/is-selected/.test(tab.className) && rectOf(tab);
        if (rect && !document.querySelector(NAME_BOX)) return {rect, via: 'ui', way: {kind: 'tab', name: 'code'}};
    }
    if (target.ui === 'variable-name') {
        // the name box of the "new variable" (or new message) window while it is open; until then, the
        // button that opens it (Keren, 2026-10-25: the ring stayed on the category, behind the window)
        const input = document.querySelector(NAME_BOX);
        const rect = rectOf(input);
        if (rect) return {rect, via: 'ui', value: input.value, raw: input.value, input: true, label: inputLabel(input)};
        return resolve({ui: 'make-variable'}, vm);
    }
    if (target.ui === 'make-variable') return paletteButtonTarget('CREATE_VARIABLE', 'variables');
    // the palette's "Make a Block" button, the same way: by its callback, else its category
    if (target.ui === 'make-block') return paletteButtonTarget('CREATE_PROCEDURE', 'myBlocks');
    // the nth part of the prototype in the open "make a block" window (0-based); no window, no such part: missing
    if (Number.isInteger(target.blockPart)) {
        const part = blockPartRect(window.ScratchBlocks, target.blockPart);
        return part ? {rect: part.rect, via: 'ui', value: part.text, raw: part.text, input: false} : {missing: 'ui'};
    }
    if (target.stageSprite) {
        const sprite = vm && vm.runtime.getSpriteTargetByName(target.stageSprite);
        if (!sprite) return {missing: 'sprite'};
        let bounds = null;
        try {
            bounds = vm.renderer.getBounds(sprite.drawableID);
        } catch (e) { /* no skin yet */ }
        const canvas = rectOf(vm.renderer.canvas);
        const stage = {width: vm.runtime.stageWidth || 480, height: vm.runtime.stageHeight || 360};
        const ghost = sprite.effects ? sprite.effects.ghost : 0;
        const on = spriteOnStage({visible: sprite.visible, ghost, bounds, stage, canvas});
        if (!on.rect) return on;
        // another sprite on top of it takes the click (scratch-render picks the top one)
        const ids = vm.runtime.targets.filter(t => !t.isStage && t.visible).map(t => t.drawableID);
        const picks = samplePoints(on.rect).map(p => vm.renderer.pick(p.x - canvas.left, p.y - canvas.top, 1, 1, ids));
        const top = coveredBy(picks, sprite.drawableID);
        if (top !== null) {
            const other = vm.runtime.getTargetByDrawableId(top);
            return {missing: 'covered', by: other ? other.getName() : null};
        }
        return {rect: on.rect, via: 'stage-sprite', stage: canvas};
    }
    if (target.ui === 'stage' && target.stagePoint) {
        // a point on the stage: measured every look, so it follows the stage's size and the sprite's place now
        const canvas = rectOf(vm && vm.renderer && vm.renderer.canvas);
        if (!canvas) return {missing: 'stage-hidden'};
        const name = target.stagePoint.sprite;
        const sprite = name ? vm.runtime.getSpriteTargetByName(name) : null;
        const point = stagePointOf(target.stagePoint, sprite ? {x: sprite.x, y: sprite.y} : null);
        if (point.missing) return point;
        const stage = {width: vm.runtime.stageWidth || 480, height: vm.runtime.stageHeight || 360};
        const on = stagePointOnScreen({x: point.x, y: point.y, stage, canvas});
        return on.rect ? {rect: on.rect, via: 'stage-point', stage: canvas} : on;
    }
    if (target.ui === 'stage' && !rectOf(uiElement('stage'))) return {missing: 'stage-hidden'};
    if (TAB_OF_LIST[target.ui]) {
        const tab = uiElement(TAB_OF_LIST[target.ui]);
        const rect = tab && !/is-selected/.test(tab.className) && rectOf(tab);
        if (rect) return {rect, via: 'ui', way: {kind: 'tab', name: TAB_OF_LIST[target.ui].replace(/-tab$/, '')}};
    }
    // ONE costume's tile of the open costumes list, by its place in the list (copies share names; the costumes tab was
    // pointed at above while another tab is open): no such place in the list is missing, never another tile
    if (target.ui === 'costume-tile') {
        const place = target.costume;
        if (!Number.isInteger(place) || place < 0) return {missing: 'ui'};
        const rect = rectOf(document.querySelector(`[data-guide="costume-tile"][data-index="${place}"]`));
        return rect ? {rect, via: 'ui'} : {missing: 'ui'};
    }
    if (target.ui) {
        const el = uiElement(target.ui);
        const rect = rectOf(el);
        // a field of the sprite info pane in a pane that is folded away (its inputs keep a rect, clipped to nothing)
        if (PANE_FIELDS.has(target.ui) && !fieldInPane(rectOf(uiElement('sprite-info')), rect)) {
            return {missing: 'pane-hidden'};
        }
        // a box to type in (the sprite's name, size...): its value, as for a block's field
        const value = el && el.tagName === 'INPUT' ? el.value : null;
        const input = Boolean(el && el.tagName === 'INPUT');
        if (!rect && target.ui === 'sprite-info') return {missing: 'pane-hidden'};
        if (!rect) return {missing: 'ui'};
        const label = inputLabel(el);
        // a field of the sprite info pane: its name is part of what an explanation of it talks about (softFound)
        const named = PANE_FIELDS.has(target.ui) ? withLabel(rect, label) : null;
        return {rect, via: 'ui', value, raw: value, input, label, ...(named ? {named} : {}), ...(target.ui === 'stage' ? {stage: rect} : {})};
    }
    if (target.libraryTag) {
        const rect = rectOf(libraryTagButton(target.libraryTag));
        if (rect) return {rect, via: 'library-tag'};
        return {missing: document.querySelector(WINDOW) ? 'library-tag' : 'library'};
    }
    if (target.library) {
        const item = libraryItem(target.library);
        const grid = item && item.closest('[class*="library_library-scroll-grid_"]');
        const rect = rectOf(item);
        const scroller = grid && listScroller('library', item);
        // out of the grid's view: told with the grid's box, not drawn, until the base has scrolled to it
        if (rect && scroller) return {rect, via: 'library', scroller, scrolling: !within(rect, scroller)};
        const area = rectOf(grid) || {top: 0, bottom: window.innerHeight};
        if (rect && rect.top >= area.top && rect.bottom <= area.bottom) return {rect, via: 'library'};
        const box = uiElement('library-search');
        const search = rectOf(box);
        const why = libraryMissing({
            open: Boolean(document.querySelector('[class*="library_library-scroll-grid_"]')) || Boolean(search),
            search: Boolean(search),
            searched: box && box.value,
            name: target.library
        });
        return why ? {missing: why} : {rect: search, via: 'search', way: {kind: 'search', name: 'library'}};
    }
    // a sprite alone: its tile (with a category it is only the sprite the category is opened in)
    if (target.sprite && !target.block && !target.blockId && !target.category) {
        const tile = tileOf(vm, target.sprite);
        const rect = rectOf(tile);
        return rect ? {rect, via: 'sprite', ...spriteScroller(tile)} : {missing: 'sprite'};
    }
    const ws = workspace();
    if (!ws) return {missing: 'workspace'};
    if (target.category) {
        const rect = rectOf(document.querySelector(`.scratchCategoryId-${target.category}`));
        return rect ? {rect, via: 'category'} : {missing: 'category'};
    }
    if (target.in === 'palette') {
        const flyout = ws.getFlyout();
        const fws = flyout && flyout.getWorkspace();
        const block = paletteBlockOf(fws, target);
        const area = rectOf(flyoutSvg(ws));
        // where the block is, drawn or not (paletteBlockRect): out of the palette's view it is told, never "not there"
        const rect = block && paletteBlockRect(block, fws, area);
        // The palette's box goes to the base with the block's place (guide-at `scroller`): the base decides whether the block is
        // seen there and asks for the scroll (SPEC-editor-base 3.3 item 7; Keren, 2026-11-14: "קבע y" in the donuts, 1911x915)
        const scroller = area && fws ? paletteScroller(fws, area) : null;
        // While the palette scrolls nothing is ringed: for a moment it was the block passing by (2026-10-25).
        // scratch-blocks itself takes a target of 0 for none (it never animates to 0, and the 0 stays).
        if (flyout && flyout.scrollTarget) return {missing: 'scrolling'};
        if (within(rect, scroller)) {
            if (!target.to) {
                // a new script's hat: a free spot under the code there is ("למקום ריק"), outlined like any drop
                const spot = block.nextConnection && !block.previousConnection ? freeSpot(ws) : null;
                if (spot && spot.out) return {rect, via: 'block', block: spot.anchor, scroller};
                if (!spot) return {rect, via: 'block', scroller};
                return {rect, via: 'block', drop: {x: spot.x, y: spot.y}, anchor: spot.anchor, scroller, free: true};
            }
            const drop = dropPoint(ws, target.to);
            if (drop.offscreen) return {rect, via: 'block', block: drop.offscreen, scroller};
            if (!drop.point) return {rect, via: 'block', scroller};
            return {rect, via: 'block', drop: drop.point, slot: drop.slot, anchor: drop.anchor, scroller};
        }
        const category = categoryOf(target.block);
        // The child opened the block's category, and the block is lower down in it (or above, after a scroll): the base
        // scrolls the palette to it - within the category the child chose, no switch of category (Keren, 2026-10-25: "הצג" is
        // low in "מראה", and the arrow went back to "מראה" for ever). Told, not drawn, until it has.
        const toolbox = ws.getToolbox && ws.getToolbox();
        const selected = toolbox && toolbox.getSelectedItem && toolbox.getSelectedItem();
        const inIt = Boolean(block && selected && selected.id_ === category);
        if (inIt && rect && scroller) return {rect, via: 'block', scroller, scrolling: true};
        const item = category && rectOf(document.querySelector(`.scratchCategoryId-${category}`));
        return item ? {rect: item, via: 'category', category, way: {kind: 'category', name: category}} : {missing: block ? 'palette' : 'not-in-palette'};
    }
    // the nth input of a made block's prototype, under its define hat: the reporter the child drags out of it (cap 'my-blocks')
    if (Number.isInteger(target.protoArg)) {
        const arg = protoArgBlock(ws, target.proc, target.protoArg);
        if (!arg) return {missing: 'not-in-code'};
        const box = rectOf(arg.getSvgRoot());
        if (!box) return {offscreen: true, block: arg};
        return target.to ? dropAnswer(ws, target.to, arg, box) : {rect: box, via: 'block', block: arg};
    }
    // in the code (of the sprite open: ownerTile above)
    const block = codeBlock(ws, target);
    if (!block) return {missing: 'not-in-code'};
    // the whole script it is in: the box of its top block's SVG group, which holds every block under it, in its
    // mouths and in its inputs (scratch-blocks BlockSvg.setParent puts a block's group in its parent's) - the box
    // guide.js tells as `clear` -, measured on every look, so it follows the scroll and the zoom. Not drawn (out of
    // the code area's view): its top block, to scroll to as for a block - centerOnBlock centres the whole stack
    // (the top block's getHeightWidth adds the blocks under it)
    if (target.script) {
        const top = block.getRootBlock();
        const box = rectOf(top.getSvgRoot());
        return box ? {rect: box, via: 'script', block: top} : {offscreen: true, block: top};
    }
    const rect = rectOf(block.getSvgRoot());
    // scratch-blocks does not draw blocks out of the code area's view: there, but not on the screen
    if (!rect) return {offscreen: true, block};
    if (target.to) return dropAnswer(ws, target.to, block, block.svgPath_ ? rectOf(block.svgPath_) : rect);
    if (target.field) {
        const field = fieldOf(block, target.field);
        if (!field || !field.rect) return {missing: 'no-field'};
        return {rect: field.rect, via: 'field', block, value: field.value};
    }
    // only the block's own row, not the blocks it holds (a forever's mouth)
    const path = block.svgPath_ ? rectOf(block.svgPath_) : null;
    return {rect: path || rect, via: 'block', block};
};

// The block a pointer event landed on, in the open sprite's code (not the palette), or null.
export const blockAt = eventTarget => {
    const el = eventTarget && eventTarget.closest ? eventTarget.closest('[data-id]') : null;
    if (!el || el.closest('.blocklyFlyout')) return null;
    const ws = workspace();
    if (!ws || !ws.getParentSvg().contains(el)) return null;
    return realBlock(ws.getBlockById(el.getAttribute('data-id')));
};
