// כישופייה guide (2026-10-23): the lesson points into the editor instead of showing screenshots.
// Generic on purpose - it knows nothing of lessons, children or answers; the platform decides what to
// show and what a pick means. Messages (msg.type), from the page around the editor:
//   guide-scroll {id, container, top, left?}  the base's decision (platform scroll-target.ts, SPEC-editor-base 3.3 item 7): scroll the box
//                                      'palette', 'sprite-list', 'library' or 'scripts' (the code area) to `top` (screen px). A target in such a box is told in
//                                      'guide-at' with its `rect` even out of the box's view, and `scroller` {id, top, bottom, scrollTop,
//                                      maxScrollTop}; until it is wholly in view nothing is drawn. The editor holds no rule for this.
//   guide-reveal {id?, target}          the base: the target it was told (guide-at) is found but not in the child's sight (`unseen`, or found with no scroller
//                                      and outside the visible box). The editor finds it as for guide-at (targets.js resolve) and scrolls EVERY scrollable
//                                      ancestor so that it is centred (reveal.js bringIntoView: palette flyout, sprite list, a library grid whose scroller
//                                      is not the grid, costume and sound lists), then answers as a fresh guide-at, the same message. A block of a
//                                      palette category that is not open is not revealed (no auto-open): the answer stays the ring on the category's tab.
//   guide-show {id, container, show}    the base's answer on whether the target is shown (platform scroll-target.ts, guide-at-answer.ts): nothing is drawn at a
//                                      target in a scrolling box until `show: true` for that box, and none at a target the base said `show: false` with no `container`
//   guide        {target, draw, text?, textCategory?, textSprite?}
//                                      draw: {at, way}, each {style: 'ring' | 'soft' | 'none', colour: '#rrggbb' |
//                                      null, arrow: boolean}
//                                      (platform SPEC-editor-base 3.2.1, draw-mark.js): what to draw at the target in
//                                      sight (`at`) and
//                                      at the thing in the way - its category, its sprite's tile, another tab, the
//                                      library's search box
//                                      (`way`, 'ring' or 'none'). The editor draws exactly that, and says in 'guide-at'
//                                      the `way` it found
//                                      and the mark it `drawn`. A `draw` it does not know (or none): nothing drawn,
//                                      'guide-missing'
//                                      with the reason 'unsupported'. No older field is read (quiet, locate, highlight,
//                                      markColour): the page's `draw` says what they said
//                                      ring the target (targets.js) and bounce an arrow at it; with a
//                                      text, also a speech bubble beside it (the page may draw its own
//                                      instead, where 'guide-at' says the target is). While the target is
//                                      reached through its category or its sprite's tile (the child has
//                                      to open it first), textCategory / textSprite replace text.
//                                      A whole script (a code target with `script: true`, targets.js) is ringed
//                                      alone: no arrow, no bubble, never the louder ring, cut to the code area -
//                                      'guide-at' says via 'script', arrow null and the rect of the part seen
//                                      (platform point-help, 2026-11-08) - in every mark of `draw` too (a soft mark
//                                      is cut so). The code scrolls to it,
//                                      as to a block, when it is not seen as well as the area can show it: all
//                                      of it, or half the view of one longer than the view - and not once it
//                                      was seen so: the child's own scrolling after that is left alone
//                                      A `locate` message (below) is a separate message and says every missing reason:
//                                      the two are told
//                                      apart by the message, never by `draw` (platform K24, 2026-10-29: the bubble
//                                      beside a new block)
//                                      Every press on the target the page named - drawn or not, the target or the way
//                                      to it - is told
//                                      (guide-clicked {id, via, way}, press-tell.js); whether it counts is the
//                                      platform's
//                                      clearOf: a block of the code (a target {blockId | block, in: 'code', sprite?})
//                                      whose whole script the page's window keeps off while it points at THIS target:
//                                      for a target that is no block (the stage), where 'guide-at' would say no `clear`
//                                      of its own (platform decision 44, 2026-11-01). Said as `clear` in 'guide-at';
//                                      none when that block is not in the open sprite's code. Older editors ignore it
//   library-opens {tag} | {clear: true}  the category the library opens on (platform issue 63): 'הכל' (or 'all') or a category button's label; the library
//                                      opens on it when it has it, else on its own (`initialTag`). A child's own choice of a category wins. Held while the
//                                      mark is on show; {clear: true} and 'guide-clear' end it. An older page never says it
//                                      A target {libraryTag: label} rings a category button of the open library
//                                      (platform decision 46)
//                                      While a guide's target is in a library ({library} or {libraryTag}) the editor picks
//                                      one item per click: marking several at once (Ctrl+click, a long press) is off,
//                                      so a one-sprite step behaves as ever (multi-pick, 2026-11-02)
//                                      unless the target says `multi: true` (platform decision 55: a step with several sprites to add
//                                      together): marking is on then, and each sprite arrives as its own library-pick
//   names        {name, kind: 'variable' | 'list' | 'message', ci, wrong, keptMissing?} | {clear: true}
//                (keptMissing: the window also stays until its "לזכור לפעם הבאה 📌" box is ticked, platform decision 58;
//                 the target ui 'variable-kept' rings that box)
//                                      the name the guide asks for in the name window (platform decision 52, 2026-11-02):
//                                      while it is set, OK in a window of that kind with any other name (spaces at the
//                                      start or end do not count; `ci`: any case) creates nothing - the window stays open,
//                                      what was typed stays, and `wrong` (the page's words) shows beside the box. Told apart
//                                      from `guide` on purpose: it holds at every guide level, whether or not a ring is drawn.
//                                      Other windows (a rename) and no 'names' at all: the window is as it was. A page
//                                      from before this never sends it; an editor from before ignores it
//   library-filter {kind: 'sprite', names, assets} | {clear: true}
//                                      in a step where the child chooses a sprite, the sprite window (and the surprise button)
//                                      offers only the sprites the platform listed (sprite-need.ts libraryFilterOf, 2026-11-28):
//                                      `names` the lower-case names (Hebrew or English) and `assets` the picture ids. The editor
//                                      has no rule of its own, it only checks membership. None listed: all are shown. Held while
//                                      the step's mark is on show, cleared with 'guide-clear' (the platform conductor then says it
//                                      again if it is still wanted). A page from before never sends it; an editor from before ignores it
//   guide-clear  {}
//   (session, platform SPEC-lesson-layers section 3, stage A1. The contract is session.js and its cases,
//   test/unit/kishufiya-guide/guide-contract.cases.json - the same two files in כישופונת, so read them, not a copy of
//   them here. In short: a page of the layered engine says {session} in every message, after this build said `caps` on
//   'editor-ready'. A session that begins - the first heard, or a higher number - starts from nothing: the mark, the
//   places asked, the freeze, the pick and the name asked of before are dropped. A message of a lower number than the
//   highest heard is dropped. Every answer about a message of a session says {session, request}, and its id is the
//   request (the guide's `request`, else its id); guide-at then also says `found`, and guide-missing says 'offscreen'
//   for no reason of its own. A page that says no session: all as it was)
//   engine-hello {}                    the opening of a page that loaded beside an editor already up (it heard no
//                                      'editor-ready'): answered with 'engine-welcome' {caps, session} - session: the
//                                      highest heard, 0 for none; the page starts at that + 1. Answered at any time, also
//                                      with no game open, and nothing changes by it. An older page never says it
//   (what the page says after a guide - guide-scroll, guide-frame, guide-typed - is gated by its session like any
//   message, and is for the guide of its request: its `request`, else its id)
//   locate       {session, request, want: {key, point, draw}}
//                                      where is this target (point: a guide's target) - asked apart from the guide, only in
//                                      a session, several at once, and answered with
//                                      'located' {id: request, key, session, request, found, via, rect, drop, scroller, stage?, reason?, by?}:
//                                      found true when the target itself is there, and on every change; found false with
//                                      a reason at once when a found one is lost, else once it stays missing. Only the
//                                      way to it on screen (a closed category, its sprite's tile): found true, `way`
//                                      {kind, name} and no reason, `via` the way. It never touches the mark: nothing is
//                                      ringed, no
//                                      arrow, the code is not scrolled, with
//                                      a soft draw, the soft mark at the target itself (never on the way; in a scrolling
//                                      box out of its view: told with its `scroller`, no mark, and the base's
//                                      'guide-scroll' {id: request} is done as for the guide's)
//   locate-clear {session, request}    that place is no longer asked for (no request: none of them is)
//   tidy         {}                    the base's decision (platform auto-tidy.ts, Keren 2026-11-17): the scripts of
//                                      the code shown are put in order, as the menu bar's "ארגן בלוקים" does
//                                      (kishufiya-tidy.js, 'wide'), once - never under a block being dragged (it
//                                      waits for the drop), and with no code area to tidy in (the costumes tab) it
//                                      waits for one. The guide then finds its target anew: the ring, the
//                                      arrow and 'guide-at' follow the blocks, and the code scrolls to the target
//                                      once more if the tidy left it out of view
//   focus-game   {}   blur what has the focus, so the keys reach the game (detect.js focusGame)
//   place-sprite {session, sprite, spriteKey?, x, y}
//                                      a drop the lesson counted, moved to the lesson's exact place (place-sprite.js;
//                                      platform SPEC-editor-base 3.9); the usual 'project' follows
//   key-press    {key, code, keyCode, down}
//                                      a key the child pressed while the focus was in the lesson, not here:
//                                      given to the game, and told back as 'key' like one pressed here (K12)
//   freeze       {on, note?, stop?, spotlight?}
//                                      a light veil over the editor (below the menu bar): no input of any kind
//                                      reaches the editor (freeze-gate.js), the code stays readable. note: a short line on the
//                                      veil. stop (default true): stop the game. spotlight: the code area
//                                      and the sprite list stay open, for a pick - the child opens the
//                                      right sprite by themselves; nothing is opened for them (Keren,
//                                      2026-10-23), the lesson may give a hint instead
//   reserve      {top, bottom}         the base's strips take `top` px at the top and `bottom` px at the bottom of the code area (SPEC-editor-base
//                                      15.1): the code area starts below the first and ends above the second (no block is dropped in them,
//                                      the scroll reaches every block, the zoom controls sit above the bottom one), 0 gives it back;
//                                      'code-area' is then told anew, measured after the moves, with `reserved` and `reservedBottom`
//   reserve-top  {px}                  alias: reserve {top: px, bottom: 0}
//   pick         {on}                  clicks on blocks in the code pick them (reported) instead of
//                                      running or dragging them
//   find         {id, opcode, inside?} which sprites' code has such a block (inside: within one of that
//                                      kind) - answered with 'found'
// and to it:
//   block-added / block-removed {opcode, sprite}   the child's own change to the open sprite's code
//   code-changed {sprite}                           any change to it (a block moved too), at most every 150ms
//   category-opened {id}                            the palette's category now in view
//   multi-add {on}                                  several marked sprites are being added one after the other (the
//                                                   library's multi-pick): on at the start, off at the end, also when
//                                                   one failed; the lesson keeps its guide quiet meanwhile (platform
//                                                   decision 55)
//   block-drag {on, refused?: true}                 (refused: the guide said snapOnly and this release was refused - snap-only.js)
//                                                   a block is being dragged (a palette block or one of the code): on
//                                                   when the drag starts, off when it ends wherever it is let go (a
//                                                   drop, or an abandoned one) - the page keeps its bubble off a block
//                                                   that is being dragged (platform decision 38, 2026-11-01)
//   picked {opcode, blockId, sprite, inside: [opcode], top}
//   (guide-missing, guide-at and guide-clicked carry the guide's `id`, as it was sent with 'guide', so the
//   page tells them apart from what was said about the guide before)
//   guide-missing {id, target, reason, by}          the target is nowhere on the screen, or cannot be clicked
//                                                   (for half a second): why - targets.js
//   guide-frame {id, frame}             the frame to draw at the drop, as the base decided it (drop-frame.ts); null: nothing left to draw
//   guide-at, located {dialog?, next?, clip?: {left, top, width, height}, carried?: true} (the open dialog, the
//   control pressed next, the visible box of the target's scroll container, a block being carried: rects.js)
//   guide-busy {on: boolean} (a busy phase starts or ends: a block in flight, a dialog opening or moving, a library not loaded yet)
//   guide-at {typing?: {text, fresh, pad: false}} (a box being typed in: its text now, and whether nothing was typed since it took the focus)
//   guide-at {stage?: {left, top, width, height}} (the stage's box, same pixels as rect, for a target inside it)
//   guide-at / located / guide-missing {running?: true} (the game runs, a fact of the game for any target; the platform decides what it freezes, decision 0227)
//   guide-at {way: null | {kind: 'category' | 'sprite' | 'tab' | 'search', name}, drawn: {style, colour}} (what is in
//   the way when only the
//                                                   way to the target is on screen - null: the target itself -, and the
//                                                   mark really drawn)
//   guide-at {rect: {left, top, width, height} | null, via, arrow: 'above' | 'below', value?, raw?, drop?, dropRect?, accept?, dropKind?, label?, keepOff?: [{left, top, width, height}, ...]}
//                                                   where the guided target is now, in this frame's pixels,
//                                                   and on which side of it the arrow is; a field's value as
//                                                   shown, and itself (raw: 'right arrow' for "חץ ימינה");
//                                                   a box's label {left, top, width, height}: the words that say what it is;
//                                                   a dragged block's drop point {x, y} - sent on change - with `dropRect`, the frame it
//                                                   would have (unclipped), `accept` (the code area) and `dropKind` 'dock'
//                                                   For a target with `toTile: {sprite, spriteKey}` (a place beside `to`: the block is let go on that
//                                                   sprite's tile; this editor finds the tile by `sprite`) the place is the tile: `drop` its centre,
//                                                   `dropRect` its box, `accept` the sprite list's visible box, `dropKind` 'clip'.
//                                                   With `toPalette: true` beside a 'delete' sign the place is the block palette's visible box (the same
//                                                   drop / dropRect / accept / 'clip'), the ring is on the block, the base outlines the place, and the trash can is drawn at its middle (reported as `label`).
//   target.signs.act 'delete': a trash can by the ring (at the palette's box with `toPalette`), drawn only at a ring on a block of the code (value-mark.js signShownAt)
//   ui {name: 'run' | 'flag' | 'stop'}              a run / the green flag itself / the stop sign
//   script-ran {hat, key?, sprites, from?, blocks, changed, done}
//                                                   scripts a hat started (the flag, a key - `key` its Scratch
//                                                   name -, a sprite clicked): their sprites, whether a block
//                                                   under the hat ran; changed/done for the record only (K17).
//                                                   A broadcast received (2026-11-01) is told only as a press: while
//                                                   the
//                                                   pointer (mouse or finger) is down on the sprite whose script sent it
//                                                   (once for each press-down); `from`: that sprite. Any other
//                                                   broadcast: nothing
//   key-read {key}                                  "מקש נלחץ?" of that key turned true in a running script (K17)
//   (editor-ready carries runs: true - this build says script-ran)
//   key {key}                                       a key pressed (KeyboardEvent.key) - not in a box being typed
//                                                   into, nor while frozen; always one the game got too (K12)
//   editing {sprite, thumb?}                        the sprite open in the editor ('Stage' for the stage): on
//                                                   load and whenever another one is opened. thumb: its costume as a small
//                                                   png data URL (sprite-thumb.js), drawn before its name in the strip
//   (target {ui: 'costume-tile', costume: <index>}: the tile of ONE costume of the open costumes list, by its place (copies
//   share names); the costumes tab first while another tab is open; an index with no tile is missing 'ui', never another tile)
//   costume-picked {sprite, editingKey, costume, index}     the child chose a costume in the costumes tab ('Stage' for a
//                                                   backdrop; editingKey: the sprite's id; costume: its name; index: its place in the
//                                                   list) - only on the child's own click that CHANGES the costume: never on load, a
//                                                   running "switch costume" block, an add, an undo or a restore. cap 'costume-picked'
//   sprite-clicked {sprite}                         a sprite (or the stage) clicked on the stage, as its
//                                                   "when this sprite clicked" scripts start
//   guide-clicked {id, via, way}                    the child pressed the element the guide names - every press, drawn
//   or
//                                                   not (press-tell.js); way true: on the thing in the way. The lesson
//                                                   decides
//                                                   whether it counts
//   tab {open}                                      the open tab ('code', 'costumes', 'sounds'), on load and on every
//   change
//                                                   (tab-fact.js; cap 'tab')
//   found {id, sprites: [name]}                     the answer to 'find' ('Stage' is the stage)
//   block-dialog {open, parts, warp}                the "make a block" window (my-blocks.js; cap 'my-blocks'): parts in order,
//                                                   {label} | {input: 'value' | 'boolean', name}; sent on every change and once with
//                                                   open:false on close; an unreadable open window says parts []
//   window {open, naming, tag}                      a window of the editor is open over it (a library, a
//                                                   prompt); naming: the box to name a new message or variable
//                                                   is in it; tag: the label of the category the open
//                                                   library shows, null with none (platform decision 46,
//                                                   2026-11-02; an older editor sends none) - sent on change,
//                                                   and with every new guide; for an open library also
//                                                   settled (items drawn, opening category applied) and
//                                                   categories:false (no category row); failed:true when
//                                                   its list never came (library-load.js) - SPEC-editor-base 3.2
//   library-pick {kind, source, name, label?, asset, spriteKey?}  a sprite, backdrop, costume or sound added: kind 'sprite' |
//                                                   'backdrop' | 'costume' | 'sound'; spriteKey (a sprite json pick only): the key the
//                                                   sprite gets in the game, minted at the pick and put in its json; label: the name the library
//                                                   tile showed, said at the pick itself; source 'library' | 'paint'
//                                                   (the brush, nothing drawn yet) | 'upload' (a file, the camera,
//                                                   a copy dragged from another sprite); asset: its first
//                                                   picture's or its sound's md5, or null - once it is in
//                                                   (platform auto-root, 2026-10-28: a pick is an event). Several marked
//                                                   in a library at once (multi-pick, 2026-11-02; off while a guide waits
//                                                   at a library) arrive as one library-pick each, in marking order, each
//                                                   told as its sprite starts to load - the next only after the one before
//                                                   is in
import {runningTold, ringFoundOf} from './running-fact.js';
import {readRects, readKeep, carriedNow, dialogBox} from './rects-dom.js';
import {pointerHeld, watchPointerHold} from './pointer-hold.js';
import {pressOn, isPick} from './pick-press.js';
import {OWN_SELECTORS, uiPickStep, pickMode} from './ui-names.js';
import {handHeld, watchHand, openWindowBox} from './child-hand.js';
import {busyTracker} from './rects.js';
import {toldOf, drawnBy, locateDrawnBy} from './show-told.js';
import {setKeptBottom, setKeptTop} from '../../lib/kishufiya-key-bar.js';
import {thumbFor, makeEditingTeller} from './sprite-thumb.js';
import {bringIntoView} from './reveal.js';
import {resolve, tileEnd, paletteEnd, scrollContainer, revealTarget, codeArea, blockAt, surrounding, uiElement, workspace, editorWindow, frameOf, codeScroller, softFound, stageFrame, deleteHoles, uiSelector, spriteAtPoint, makeVariableButtonOf} from './targets.js';
import {arrowScaleOf, drawnOf, drawPlan, locateMarkFor, louderOn, markColours, NO_MARK, scrollsFor} from './draw-mark.js';
import {pressTold} from './press-tell.js';
import {openTabOf, tabToTell} from './tab-fact.js';
import {blockDialogNow, blockDialogToTell} from './my-blocks.js';
import {installFreezeGate, PICK_UI_EVENTS, addButtonsDimmed, pointOf, endDragForFreeze, pressKindOf, isViewControl, isWindowCloser, isEscapeInWindow} from './freeze-gate.js';
import {letGoOfLift, letGoOfAll} from './freeze-release.js';
import {dragSurfaceHeld, putDragSurfacesBack} from './drag-surface.js';
import {dragHand, rememberDrag, isPaletteDragger} from './drag-hand.js';
import {lockOf, startDrag, vetoes, refusedAtEnd, bothInstalled} from './snap-only.js';
import {drawnBoxes, TOLD_HATS, GHOST_ROW, attachOf, dropBox, focusGame, forwardedKey, gameHeard, gameKey, gameState, keyReadNow,
    missingStep, passingBy, tidyStep, pointerPlace, pressingBroadcast, ranUnder, ringInScreen, scriptInView,
    scriptRan, scriptRing, mayRescroll, nextViewClock, viewSignature, reserveOf, reserveMetrics, codeAreaMessage, typing, typingOf, keptTyping, endEdit}
    from './detect.js';
import styles from './guide.css';
import {watchPicks} from './picks.js';
import {costumePickedMessage} from './costume-pick.js';
import {SNAP_RADIUS} from '../../lib/kishufiya-tidy-layout.js';
import tidyBlocks from '../../lib/kishufiya-tidy.js';
import {setNameAsk} from './name-ask.js';
import {setLibraryFilter} from './library-filter.js';
import {answerId, asking, guideOf, hearWith, heard, inSession, opens, locateOf, looked, newContract, reasonSaid, toldAnew} from './session.js';
import {openMenuRects} from './open-menus.js';
import {openWindowRect, veilCuts} from './window-hole.js';
import {count, watchCounts} from './editor-counts.js';
import {ownNow, withOwn} from '../../lib/kishufiya-showing.js';
import {scriptBoxes, topBlocksOf} from './script-boxes.js';
import {signTagOf, signShownAt, tagPlace, choiceOf, choiceIndex, openMenuItems} from './value-mark.js';

let vm = null;
let send = () => {};

// The library's multi-pick tells the lesson when it starts to add its marked sprites and when it is done (see multi-add above).
// Called once a library/paint/upload pick has been added to the game (or the add failed): the editor sends a
// `project` then even when the game did not change (kishufiya.jsx), so the lesson's step check always answers.
// `before`: the add starts; until it ends a 'project-please' with a nonce is not answered (project-reply.js).
// What `before` returns is handed to `fn` when that add is over.
let onPicked = () => {};
let onPicking = () => {};
export const setPickedHandler = (fn, before) => {
    onPicked = fn;
    if (before) onPicking = before;
};
// The page's 'restore' (restore.js) is heard through the contract like every message of the page: a session that is over
// is dropped there, and only a live one reaches the editor's own handler, set once by kishufiya.jsx.
let onRestore = () => {};
export const setRestoreHandler = fn => {
    onRestore = fn || (() => {});
};
export const tellMultiAdd = on => send({type: 'multi-add', on});
// The child chose a costume in the costumes tab (costume-tab.jsx, called BEFORE the vm switches, so a click on the costume
// already shown is no change). Nothing else calls it: not a running block, a load, an add or an undo.
export const tellCostumePicked = (target, index) => {
    const msg = costumePickedMessage(target, index);
    if (msg) send(msg);
};

let blockDialogTold = null; // what the "make a block" window held when it was told last (my-blocks.js); null: nothing told yet
let tabTold = null; // the open tab told last (tab-fact.js); declared here, used by the message handler and tellTab
const state = {
    guide: null, // {target, text}
    contract: newContract(), // the page's session and the places it asks for, apart from the guide (session.js)
    snapOnlyGuide: null, // the id of the guide that said snapOnly (snap-only.js); the lock is read from it at each drag
    frozen: null, // the freeze message while on
    picking: false,
    pickingUi: false, // the pick asks about a button of the editor (cap 'pick-ui', ui-names.js)
    pickAllow: [], // ...and the names the platform lets through the veil (pick {allow}, ui-names.js pickMode)
    pickAsked: '' // ...and the name it asks about (pick {asked}): its box is told in the code-area (rects-dom.js readKeep)
};

// ---- the layer: a veil (with holes for a spotlight), a ring and a bubble ----

let layer = null;
let panels = [];
let ring = null;
let bubble = null;
let bubbleText = null;
let note = null;
let flash = null;
let lockCue = null; // the lock where a press on the frozen editor was stopped (freeze-gate.js lockCueAt)
let pointer = null; // the bouncing arrow
let ghost = null; // a dragged block's way to where it goes
let valueTag = null; // the value to type, by the ringed field (value-mark.js)
let choiceRing = null; // the choice to pick, in the field's open menu

const div = className => {
    const el = document.createElement('div');
    el.className = className;
    return el;
};

const build = () => {
    layer = div(styles.layer);
    panels = [div(styles.veil)];
    layer.appendChild(panels[0]);
    note = div(styles.note);
    ring = div(styles.ring);
    flash = div(styles.flash);
    lockCue = div(styles.lockCue);
    bubble = div(styles.bubble);
    bubble.setAttribute('dir', 'rtl');
    bubble.setAttribute('role', 'status');
    bubbleText = div(styles.text);
    bubble.appendChild(bubbleText);
    bubble.appendChild(div(styles.arrow));
    pointer = div(styles.pointer);
    ghost = div(styles.ghost);
    valueTag = div(styles.valueTag);
    choiceRing = div(styles.choice);
    for (const el of [note, ring, flash, lockCue, ghost, pointer, valueTag, bubble]) layer.appendChild(el);
    document.body.appendChild(layer);
    // a field's menu is drawn over the guide's layer (the editor's own order), so the ring of its choice is its
    // own, over the menu
    document.body.appendChild(choiceRing);
};

// The lock where a press on the frozen editor was stopped, for a moment, then it fades (the cue is the CSS animation; no words).
const showLockCue = point => {
    closeFanMenus(); // a press the gate stopped never reaches the add menu's own touch-outside close
    if (!lockCue || !point) return;
    lockCue.style.left = `${Math.round(point.x)}px`;
    lockCue.style.top = `${Math.round(point.y)}px`;
    lockCue.classList.remove(styles.lockShown);
    void lockCue.offsetWidth; // a second press starts the fade again
    lockCue.classList.add(styles.lockShown);
};

const place = (el, r) => {
    if (!r) {
        el.style.display = 'none';
        return;
    }
    el.style.display = 'block';
    el.style.left = `${Math.round(r.left)}px`;
    el.style.top = `${Math.round(r.top)}px`;
    el.style.width = `${Math.max(0, Math.round(r.right - r.left))}px`;
    el.style.height = `${Math.max(0, Math.round(r.bottom - r.top))}px`;
};

const veilTop = () => {
    const bar = uiElement('menu-bar');
    return bar ? bar.getBoundingClientRect().bottom : 0;
};

// What a spotlight leaves open: the code area, and where the child picks a sprite (or the stage).
const SPOTLIGHT = ['[class*="sprite-selector_scroll-wrapper_"]', '[class*="stage-selector_stage-selector_"]'];
// ...but nothing there that changes the project: adding, deleting
const NOT_IN_SPOTLIGHT = '[class*="_add-button_"], [class*="delete-button"], [class*="action-menu_"]';

// The word of the clean-up item of the code area's context menu, in the editor's own language (the editor knows it, the gate never spells it).
const cleanUpWord = () => {
    const SB = window.ScratchBlocks;
    return SB && SB.Msg && typeof SB.Msg.CLEAN_UP === 'string' ? SB.Msg.CLEAN_UP.trim() : null;
};

const holes = () => {
    const out = [];
    const code = codeArea();
    if (code) out.push(code);
    for (const selector of SPOTLIGHT) {
        const el = document.querySelector(selector);
        const r = el && el.getBoundingClientRect();
        if (r && r.width > 0) out.push(r);
    }
    return out;
};

let lastClip = '';
const drawVeil = () => {
    const veil = panels[0];
    // a question about a button: the WHOLE editor under a veil with no hole (decision 0221). It only draws: it takes no press, so a press lands on the element under it and pickUiEvent reads it by position (the name under the point); everything not allowed
    // by the platform is swallowed there, and what is allowed (the openers on the way, a window's closer) reaches its own element. A veil that took the press would have to replay it into the editor.
    const full = Boolean(state.frozen) && state.pickingUi;
    veil.style.pointerEvents = full ? 'none' : '';
    veil.style.cursor = full ? 'default' : '';
    if (full) {
        place(veil, {left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight});
        veil.style.clipPath = '';
        lastClip = '';
        note.style.display = 'none';
        return;
    }
    if (!state.frozen) {
        place(veil, null);
        note.style.display = 'none';
        return;
    }
    const top = veilTop();
    const W = window.innerWidth;
    const H = window.innerHeight;
    place(veil, {left: 0, right: W, top, bottom: H});
    // holes cut with the even-odd rule: the veil neither shows nor catches the mouse there
    let clip = '';
    // a question leaves its holes open; a plain freeze leaves the code area (it scrolls, zooms and tidies: freeze-gate.js isViewControl)
    const code = codeArea();
    const open = veilCuts({spotlight: Boolean(state.frozen.spotlight), holes: state.frozen.spotlight ? holes() : [], code, openWindow: openWindowRect(document)});
    if (open.length) {
        const box = r => {
            const x = Math.round(r.left);
            const y = Math.round(r.top - top);
            return `M${x} ${y}H${Math.round(r.right)}V${Math.round(r.bottom - top)}H${x}Z`;
        };
        const cut = open.map(box)
            .join('');
        clip = `path(evenodd, "M0 0H${W}V${H - top}H0Z${cut}")`;
    }
    if (clip !== lastClip) {
        lastClip = clip;
        veil.style.clipPath = clip;
    }
    if (state.frozen.note) {
        note.textContent = state.frozen.note;
        note.style.display = 'block';
        note.style.top = `${Math.round(top + 8)}px`;
    } else {
        note.style.display = 'none';
    }
};

const GAP = 12;
const placeBubble = r => {
    bubble.style.display = 'block';
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const room = {
        left: r.left - GAP,
        right: W - r.right - GAP,
        below: H - r.bottom - GAP,
        above: r.top - GAP
    };
    let side;
    if (room.left >= bw || room.right >= bw) side = room.left >= room.right ? 'left' : 'right';
    else side = room.below >= room.above ? 'below' : 'above';
    let x;
    let y;
    if (side === 'left' || side === 'right') {
        x = side === 'left' ? r.left - GAP - bw : r.right + GAP;
        y = ((r.top + r.bottom) / 2) - (bh / 2);
    } else {
        x = ((r.left + r.right) / 2) - (bw / 2);
        y = side === 'below' ? r.bottom + GAP : r.top - GAP - bh;
    }
    x = Math.max(4, Math.min(W - bw - 4, x));
    y = Math.max(4, Math.min(H - bh - 4, y));
    bubble.style.left = `${Math.round(x)}px`;
    bubble.style.top = `${Math.round(y)}px`;
    bubble.setAttribute('data-side', side);
    // the arrow points at the target's middle, along the bubble's edge
    const arrow = bubble.lastChild;
    if (side === 'left' || side === 'right') {
        const middle = ((r.top + r.bottom) / 2) - y;
        arrow.style.top = `${Math.round(Math.max(10, Math.min(bh - 10, middle)))}px`;
        arrow.style.left = '';
    } else {
        const middle = ((r.left + r.right) / 2) - x;
        arrow.style.left = `${Math.round(Math.max(10, Math.min(bw - 10, middle)))}px`;
        arrow.style.top = '';
    }
};

// A target may be missing for a moment (a sprite's code being drawn): reported only if it stays so.
const MISSING_AFTER_MS = 500;
let missingSince = 0;
let reported = null;
let lastCategory = null;
let scrolledTo = null; // the code block brought into view for this guide, once...
// A zoom moves every block, but it is the child's view change: the target is brought back only by bringBack, after
// VIEW_IDLE_MS (viewIdleMs counts the zoom), never at once under a pinch.
const scrolledHere = id => scrolledTo === id;
const scrolled = id => {
    scrolledTo = id;
};
// How long the code view has stood still (a scroll, a zoom, a resize, or our own scroll below): the view is brought back to
// the target only after VIEW_IDLE_MS of that and with nothing in the child's hand (detect.js mayRescroll), never while they search.
// The clock restarts too while a pointer is down on the workspace (pointer-hold.js: a finger on the background, a
// pinch) or a block is in the hand (carriedNow), so the view is never moved under the child's hand.
let viewClock = {sig: '', movedAt: 0};
const viewIdleMs = area => {
    const ws = workspace();
    viewClock = nextViewClock(viewClock, {
        now: Date.now(), sig: ws ? viewSignature(ws, area) : '', held: pointerHeld() || carriedNow()
    });
    return viewClock.idleMs;
};
const bringBack = (idleMs, unseen) => mayRescroll({unseen, dragging: carriedNow() || pointerHeld(), idleMs});
const centerOn = id => {
    workspace().centerOnBlock(id);
    viewClock = {...viewClock, movedAt: Date.now()}; // our own scroll counts as a move: not repeated at once when the view cannot show it
};
const DROP_MARGIN = 24; // px: a drop's outline is this far inside the code area (its scrollbar at the bottom)
const inView = (r, area) => area &&
    r.top >= area.top && r.bottom <= area.bottom && r.left >= area.left && r.right <= area.right;
// Seen as the code area can show it - else the code scrolls to it: a block, all of it in view; a whole script, all
// of it or, one longer than the view, half the view of it (detect.js scriptInView; review, 2026-11-08: a long
// script was never in view, and every guide message for it scrolled the code under the child)
// where resolve reached a whole script (targets.js `script`): a place with a geometry of its own, not a rule of what to
// draw
const isScript = via => via === 'script';
const seenWell = (found, area) => (isScript(found.via) ? scriptInView(found.rect, area) : inView(found.rect, area));
// A whole script (targets.js `script`) is where it is seen: the part of it in the code area (detect.js scriptRing),
// in every marking - told so in guide-at, marked so (red or soft), and none of it there is as out of view. The cut
// was the red ring's alone: a soft mark went round all of it, over the tabs, and quiet told all of it seen, even
// under the palette (review, 2026-11-08). Any other target: as found.
const seenPart = (found, area) => {
    if (!isScript(found.via)) return found;
    const cut = scriptRing(found.rect, area, 4);
    return cut ? {...found, rect: cut.seen, cut} : {offscreen: true, block: found.block};
};

const uiRect = selector => {
    const el = document.querySelector(selector);
    return el ? el.getBoundingClientRect() : null;
};

// The block of the code the page's window keeps clear of while it points at a target that is no block
// (guide `clearOf`, decision 44).
const keepClearOf = () => {
    const named = state.guide && state.guide.clearOf;
    return named ? resolve(named, vm).block || null : null;
};

// The window's own box, for the part of a scroll container that shows (rects.js visibleOf)
const viewBox = () => ({left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight});

// 'guide-busy': told when a busy phase starts or ends (a block in flight, a dialog opening or moving, a library with nothing in it yet)
const busy = busyTracker();
const tellBusy = () => {
    const dialog = dialogBox(document) || openWindowBox(document);
    const grid = document.querySelector('[class*="library_library-scroll-grid_"]');
    const loading = Boolean(grid) && !grid.querySelector('[class*="library-item_library-item_"]');
    const edge = busy.look({carried: carriedNow(), dragging: handHeld(), dialog, loading});
    if (edge) send(edge);
};
// Nothing alive any more (guide cleared, locates gone): let go of busy, if it was told, so the page never waits for an on:false that never comes.
const settleBusy = () => {
    if (state.guide || state.contract.locates.length) return;
    const edge = busy.stop();
    if (edge) send(edge);
};

// The reason said for a `draw` this build does not know (draw-mark.js drawPlan)
const UNSUPPORTED = 'unsupported';

// Where the page is told the target is: sent only when it changes.
let lastAt = '';
// The game runs now (the same fact as the debugger addon's isRunning): a thread of the VM is alive
const vmRunning = () => Boolean(vm && vm.runtime && Array.isArray(vm.runtime.threads) && vm.runtime.threads.length > 0);
let restRing = null; // {id, found}: the last look of the guide's target drawn while the game did not run (running-fact.js ringFoundOf)
// The mark really drawn for the guide now (guide-at `drawn`): set by drawGuide at each branch, 'none' while nothing is
// drawn
let drawnNow = {style: 'none', colour: null};
let typedText = null; // the text the child's last key left in the focused box; kept only while the box still holds it (detect.js keptTyping)
const tellAt = (rect, via, arrow, extra) => {
    const at = frameOf(rect);
    const more = extra || {};
    const at0 = more.drop || more.tile;
    const drop = at0 ? {x: Math.round(at0.x), y: Math.round(at0.y)} : null;
    const value = typeof more.value === 'string' ? more.value : null;
    const raw = typeof more.raw === 'string' ? more.raw : null;
    // a block of the code, or one of its values: its whole script, for the page's bubble to keep clear of -
    // it covered the step's other value in the same script (donuts 8.11, 2026-10-26)
    const ofCode = state.guide && state.guide.target.in !== 'palette' && via !== 'category';
    // ...or, for a target that is no block of the code, the script of the block the guide names to keep
    // clear of (decision 44)
    const own = ofCode && more.block && !more.drop ? more.block : keepClearOf();
    const root = own && own.getRootBlock && own.getRootBlock();
    const box = root && root.getSvgRoot ? root.getSvgRoot().getBoundingClientRect() : null;
    const clear = box && box.width > 0 ? frameOf(box) : null;
    const lab = frameOf(more.label);
    const stage = stageFrame(more); // the stage's box, for a target inside it (the bubble stands beside the stage)
    const running = runningTold(vmRunning()); // ...and whether the game runs: the page decides what that freezes (decision 0227)
    const scroller = more.scroller || null; // the scrolling box the target is in: the base asks for its scroll
    // a dragged block's place: the frame it would have and where a release is accepted - reported, never decided here (platform
    // drop-frame.ts answers 'guide-frame', and only that is drawn)
    // ...or a sprite's tile (`more.tile`): the place is the tile itself, a 'clip' place accepted only there
    const tile = more.tile && rect ? more.tile : null;
    const whole = tile ? tile.rect : more.drop && rect ? dropBox(rect, more.drop, more.slot) : null;
    const dropRect = whole ? frameOf(whole) : null;
    const accept = whole ? frameOf(tile ? tile.accept : codeArea()) : null;
    // the code area's scroll, for a dock frame the base wants whole inside `accept` (it answers 'guide-scroll' {container: 'scripts'})
    const dropScroller = dropRect && !tile ? codeScroller() : null;
    // a free spot (a new script's hat) is no docking point: the frame is the box it would have, shifted or clipped by the base; a place
    // where a block joins attaches within Blockly's snap radius (zoomed), reported for the base's dock frame
    const free = Boolean(more.free);
    const ws = workspace();
    const snap = (typeof Blockly !== 'undefined' && Blockly.SNAP_RADIUS) || SNAP_RADIUS;
    const dropAttach = whole && !tile && !free && ws ? attachOf(whole, more.drop, snap, ws.scale || 1) : null;
    typedText = keptTyping(typedText, document.activeElement);
    const typed = typingOf(more, document.activeElement, typedText);
    // everything drawn beside the target, for the page's bubble to keep off (a tag, the outline as it is DRAWN - the frame the base
    // answered, not the one asked for -, a menu's choice, the label). Not the arrow: it grows for ten seconds and every step would
    // be a new report; the page keeps room for it already (`arrowRoom`)
    const shownBox = el => el && el.style.display !== 'none' && el.style.left !== '' ?
        {left: parseFloat(el.style.left), top: parseFloat(el.style.top), width: el.offsetWidth, height: el.offsetHeight} : null;
    // an open dropdown or field editor (Blockly's drop-down and widget divs): what the child picks from, so no window stands on it; it
    // opens and closes without the target moving, and the box is part of the key below, so each is told anew
    const openMenu = Array.from(document.querySelectorAll(OPEN_MENU_BOX)).map(el => el.getBoundingClientRect())
        .find(box => box.width > 0 && box.height > 0);
    const keepOff = drawnBoxes({
        menu: openMenu ? frameOf(openMenu) : null,
        tag: shownBox(valueTag),
        drop: dropRect && toldFrame ? toldFrame : null,
        choice: choiceRing && choiceRing.style.display !== 'none' ? frameOf(choiceRing.getBoundingClientRect()) : null,
        label: lab
    });
    const rects = readRects(document, scroller, viewBox()); // dialog, next, clip, carried (rects.js): reported, never decided here
    // what is in the way when only the way to the target is on screen (targets.js resolve)
    const way = more.way || null;
    const key = JSON.stringify([at, via, arrow, value, raw, typed, drop, clear, lab, scroller, dropRect, accept,
        dropScroller, free, dropAttach, keepOff, stage, running, rects, way, drawnNow]);
    if (key === lastAt) return;
    lastAt = key;
    const id = state.guide ? state.guide.id : null;
    send(inSession({
        type: 'guide-at',
        id,
        rect: at,
        via: via || null,
        way,
        drawn: drawnNow,
        arrow: arrow || null,
        value,
        raw,
        ...(typed ? {typing: typed} : {}),
        drop,
        clear,
        label: lab,
        scroller,
        ...(stage ? {stage} : {}),
        ...(running ? {running: true} : {}),
        ...(keepOff.length ? {keepOff} : {}),
        ...rects,
        ...(dropRect ? {dropRect, accept, dropKind: tile ? 'clip' : free ? 'free' : 'dock', dropScroller, ...(dropAttach ? {dropAttach} : {})} : {})
    }, state.guide && state.guide.ask, {found: Boolean(at)}));
};

// Where a dragged block goes: an outline of its first row, still, at its drop point, softly pulsing (Keren,
// 2026-10-25: a ghost sliding there over and over looked like a target in empty space, and faded just
// where the block goes).
// What is drawn is the frame the base told ('guide-frame', {left, top, width, height} | null): none until it comes, nothing on null
let toldFrame = null;
const locateTold = new Map(); // a place's request -> the base's last 'guide-show' for it (show-told.js locateDrawnBy)
let shownTold = null; // the base's last 'guide-show' for this guide (show-told.js); none yet: nothing drawn in a scrolling box
let lastGhost = '';
const placeGhost = (r, drop) => {
    const f = toldFrame;
    if (!r || !drop || !f || !(f.width > 0) || !(f.height > 0)) {
        ghost.style.display = 'none';
        lastGhost = '';
        return;
    }
    const key = [f.left, f.top, f.width, f.height].join();
    if (key === lastGhost) return;
    lastGhost = key;
    place(ghost, {left: f.left, right: f.left + f.width, top: f.top, bottom: f.top + f.height});
};

// The arrow bounces above the target, pointing down; below it, pointing up, when there is no room above -
// unless that covers something the child reads (2026-10-26), by `how`:
//   'beside'  a palette block or a button (the new-sprite one, whose menu opens above it): beside it, on the
//             code area's side - above it, it covered the block over it ("או" above "לא") or the menu's brush
//   'script'  a block of the code or its value: outside its script (`within`), at its height - in the script
//             it covered a neighbour's text ("0" in "=", "ניקוד")
//   'menu'    a category: above or below it inside the categories' column (`within`) - not on the "קוד" tab
//             above the column, nor on the palette's blocks beside it
const ARROW = 34;
// Not pressed for a while: the arrow grows slowly and stays (K11, Keren 2026-10-28; a new guide starts it again at its own
// size). Its size is its real width and height, so the placing below - room above, beside the code, inside the screen - keeps
// it off the target and inside the frame as it grows. When, how long and how big is the mark's `grow` (draw-mark.js
// arrowScaleOf): the platform's, none is the editor's.
let arrow = ARROW; // its size now, px
const sideways = (r, x, side) => {
    if (x < 0 || x + arrow > window.innerWidth) return null;
    pointer.style.display = 'block';
    pointer.style.left = `${Math.round(x)}px`;
    pointer.style.top = `${Math.round(((r.top + r.bottom) / 2) - (arrow / 2))}px`;
    pointer.setAttribute('data-side', side);
    return side;
};
// The buttons the arrow must not cover (the layer's own boxes are not among them)
// The open dropdown or field editor Blockly draws by a field (display none while closed: no box)
const OPEN_MENU_BOX = '.blocklyDropDownDiv, .blocklyWidgetDiv';
const NEIGHBOUR_BUTTONS = 'button, [role="button"], [class*="_add-button_"]';
// measured once per animation frame, however many times a draw places the arrow in it
let buttonBoxes = null;
const neighbourButtons = () => {
    if (!buttonBoxes) {
        buttonBoxes = Array.from(document.querySelectorAll(NEIGHBOUR_BUTTONS))
            .filter(el => !layer.contains(el))
            .map(el => el.getBoundingClientRect())
            .filter(box => box.width > 0 && box.height > 0);
        const forget = () => {
            buttonBoxes = null;
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(forget);
        else setTimeout(forget, 0);
    }
    return buttonBoxes;
};
const placePointer = (r, how, within) => {
    const area = how && codeArea();
    if (how === 'beside' && area) {
        const side = (area.left + area.right) / 2 < (r.left + r.right) / 2 ? 'left' : 'right';
        const done = sideways(r, side === 'left' ? r.left - arrow - 6 : r.right + 6, side);
        if (done) return done;
    }
    if (how === 'script' && area && within) {
        const left = within.left - arrow - 6;
        const right = within.right + 6;
        const done = (left >= area.left && sideways(r, left, 'left')) ||
            (right + arrow <= area.right && sideways(r, right, 'right'));
        if (done) return done;
    }
    const menu = how === 'menu' && within;
    // above, below, or - at the screen's edge, where those cover the neighbouring button - the free side
    // (detect.js pointerPlace; kept inside the screen as it grows). A category is among its own column's rows:
    // no neighbours there.
    const put = pointerPlace({
        rect: r,
        neighbours: menu ? [] : neighbourButtons(),
        screen: {width: window.innerWidth, height: window.innerHeight},
        size: arrow,
        bounds: menu ? within : null
    });
    pointer.style.display = 'block';
    pointer.style.left = `${put.left}px`;
    pointer.style.top = `${put.top}px`;
    pointer.setAttribute('data-side', put.side);
    return put.side;
};

// The place of the target the page named, for a press on it (press-tell.js): set whenever the target's place is
// known, drawn or not
// (in a scrolling box, before the base's guide-show, a quiet guide), never by what is shown.
let named = null;
const namedOf = found => {
    if (!found.rect) return null;
    return {rect: found.rect, via: found.via, way: Boolean(found.way)};
};

// A target shown and not pressed gets a louder ring after the mark's `louderAfterMs` (Keren, 2026-10-25; draw-mark.js
// louderOn). Counted only while it is shown: one that was hidden (missing, under a library) starts again when it shows.
let louderKey = '';
let louderSince = 0;
const louder = on => {
    ring.classList.toggle(styles.louder, on);
};
const sizeArrow = (waited, mark) => {
    arrow = Math.round(ARROW * arrowScaleOf(mark, waited));
    pointer.style.width = `${arrow}px`;
    pointer.style.height = `${arrow}px`;
};

// An open field editor (the direction dial, the number pad, a menu) belongs to the step that opened it:
// when the guide moves on it is closed, or it stays open over the code (Keren, 2026-10-25).
const closeFieldEditors = () => {
    const SB = window.ScratchBlocks;
    try {
        if (SB && SB.DropDownDiv) SB.DropDownDiv.hideWithoutAnimation();
        if (SB && SB.WidgetDiv) SB.WidgetDiv.hide();
    } catch (e) { /* the blocks are not loaded yet */ }
};

// A mark's colour from the guide message (`draw` mark `colour`, markColours in draw-mark.js; SPEC-editor-base 3.2.1),
// as the variables
// guide.css reads for the ring and the soft mark alike; none (null): no variable is set (a mark with no colour is not
// drawn: draw-mark.js
// drawKnown fails closed, 'unsupported')
let softColoured = false; // the variables are on the ring now
const setSoftColour = colours => {
    if (!colours && !softColoured) return;
    const vars = {
        '--mark-line': colours && colours.line,
        '--mark-glow': colours && colours.glow,
        '--mark-glow-point': colours && colours.glowPoint,
        '--mark-halo': colours && colours.halo
    };
    for (const name of Object.keys(vars)) {
        if (vars[name]) ring.style.setProperty(name, vars[name]);
        else ring.style.removeProperty(name);
    }
    softColoured = Boolean(colours);
};

// The base's strips cover the top and the bottom of the code area (SPEC-editor-base 15.1 `reserve` {top, bottom}; `reserve-top` {px} is
// reserve {top: px, bottom: 0}): only the code area starts `top` lower and ends `bottom` higher - the workspace's metrics (detect.js
// reserveMetrics), so the scroll still reaches every block - and the palette stays where it is. 0 gives it back. It is put on whichever
// workspace is there now (a rebuilt one, after the costumes tab and back, has none of it): looked at on every area tick. 'code-area' is
// told anew, measured after the move (tellCodeArea). The bottom is also kept for the stage's full-screen (lib/kishufiya-key-bar.js).
let reservedTop = 0;
let reservedBottom = 0;
const applyReserve = () => {
    const ws = workspace();
    if (!ws || !ws.getMetrics) return;
    if (!ws.kishufiyaOwnMetrics) {
        const own = ws.getMetrics;
        ws.kishufiyaOwnMetrics = own;
        ws.kishufiyaReserved = 0;
        ws.kishufiyaReservedBottom = 0;
        ws.getMetrics = function () {
            return reserveMetrics(own.call(this), this.kishufiyaReserved, this.kishufiyaReservedBottom);
        };
    }
    if (ws.kishufiyaReserved === reservedTop && ws.kishufiyaReservedBottom === reservedBottom) return;
    ws.kishufiyaReserved = reservedTop;
    ws.kishufiyaReservedBottom = reservedBottom;
    count('reserves');
    try {
        count('resizes');
        ws.resize();
    } catch (e) { // ignored: the workspace is not ready; the next area tick looks again
        count('resizeFailures');
        ws.kishufiyaReserved = -1;
    }
    lastArea = '';
};
const reserve = msg => {
    const asked = reserveOf(msg);
    if (!asked) return;
    reservedTop = asked.top;
    reservedBottom = asked.bottom;
    setKeptTop(asked.top); // the sprite's picture in the corner stands under the strip too (watermark.jsx)
    setKeptBottom(asked.bottom); // the stage's full-screen keeps it too, and the browser's full-screen gives way while it is there
    applyReserve();
};

const hideGuide = () => {
    named = null;
    louderKey = '';
    louder(false);
    sizeArrow(0);
    place(ring, null);
    ring.classList.remove(styles.soft);
    setSoftColour(null);
    ring.removeAttribute('data-open');
    ring.removeAttribute('data-edge');
    pointer.style.display = 'none';
    bubble.style.display = 'none';
    placeGhost(null, null);
    valueTag.style.display = 'none';
    place(choiceRing, null);
};

// What goes in the ringed field, as the base's signs say it (target.signs, value-mark.js): a value to type is drawn
// in a tag by the field or the box (never on the way to it: a sprite's tile, a category), and a value to pick is
// ringed in the menu the field opened, scrolled to once when the menu is long. → the tag's rectangle, for the page
// to keep its bubble off it (guide-at `label`)
let choiceShownFor = null;
const drawValue = found => {
    const signs = state.guide.target.signs;
    const onIt = found.via === 'field' || Boolean(found.input);
    // the sign of the target: a value by a field or a box, a choice by its field, a key by whatever is pressed (the
    // stage)
    const sign = signTagOf(signs);
    const shown = signShownAt(sign, found);
    const text = shown ? shown.text : null;
    valueTag.setAttribute('data-kind', shown ? shown.kind : '');
    let at = null;
    valueTag.style.display = text === null ? 'none' : 'block';
    if (text !== null) {
        if (valueTag.textContent !== text) valueTag.textContent = text;
        // a delete drawn to the palette: the trash sits at the place's middle (the palette's box), not by the ring
        at = tagPlace(found.palette && found.tile ? {left: found.tile.x, right: found.tile.x, top: found.tile.y, bottom: found.tile.y} : found.rect, {width: valueTag.offsetWidth, height: valueTag.offsetHeight},
            {width: window.innerWidth, height: window.innerHeight}, Boolean(found.label));
        valueTag.style.left = `${at.left}px`;
        valueTag.style.top = `${at.top}px`;
    }
    const label = found.via === 'field' ? choiceOf(signs) : null;
    const items = label === null ? [] : openMenuItems(document);
    const item = items[choiceIndex(items.map(one => one.text), label)];
    if (item && choiceShownFor !== state.guide.id) {
        choiceShownFor = state.guide.id;
        bringIntoView(item.el);
    }
    if (!item) choiceShownFor = null; // the menu closed: opened again, its choice is scrolled to again
    place(choiceRing, item ? item.el.getBoundingClientRect() : null);
    return at;
};

// The ring (red or soft) at a target, 4px out on every side - a whole script's cut to the code area, the sides it
// goes on past open and every side cut at the area's edge said, for its pulse and glow to stay inside (seenPart,
// guide.css data-open and data-edge)
const placeRing = (found, el = ring) => {
    const r = found.rect;
    // a target on the screen's edge: the ring is kept inside it, its pulse and glow too (data-edge)
    const inside = ringInScreen(r, {width: window.innerWidth, height: window.innerHeight}, 4);
    place(el, found.cut ? found.cut.ring : inside.ring); // no ring: place hides it
    const sides = (name, list) => {
        if (list && list.length) el.setAttribute(name, list.join(' '));
        else el.removeAttribute(name);
    };
    sides('data-open', found.cut && found.cut.open);
    sides('data-edge', found.cut ? found.cut.edge : inside.edge);
};

// The target nowhere to be clicked: said once it stays so for a moment, again when the reason changes (with `by`,
// the sprite covering a sprite on the stage); the palette scrolling to it, never (detect.js missingStep). A quiet
// guide says it too: a step at guide level 2-3 was stuck (K12 review).
const tellMissing = found => {
    hideGuide();
    tellAt(null);
    const step = missingStep({
        reason: found.missing,
        by: found.by,
        since: missingSince,
        reported,
        now: performance.now(),
        after: MISSING_AFTER_MS
    });
    missingSince = step.since;
    reported = step.reported;
    if (step.tell) {
        const {id, target, ask} = state.guide;
        send(inSession({type: 'guide-missing', id, target, reason: reasonSaid(found.missing, ask), by: found.by || null, ...(runningTold(vmRunning()) ? {running: true} : {})}, ask));
    }
};

const drawGuide = () => {
    drawnNow = {style: 'none', colour: null};
    if (!state.guide) {
        hideGuide();
        tellAt(null);
        return;
    }
    // a `draw` the editor does not know is never guessed at: nothing drawn, and the page is told once
    if (!drawPlan(state.guide.draw, null).mark) {
        hideGuide();
        tellAt(null);
        if (reported !== UNSUPPORTED) {
            reported = UNSUPPORTED;
            const {id, target, ask} = state.guide;
            send(inSession({type: 'guide-missing', id, target, reason: UNSUPPORTED, by: null}, ask));
        }
        return;
    }
    // (a whole script: the part of it seen, from here on - its whole box decides the scroll)
    const whole = resolve(state.guide.target, vm);
    const area = codeArea();
    const found = seenPart(whole, area);
    // a block to be let go on a sprite's tile, or (a delete) on the block palette: that box is the place (guide-at drop)
    const palette = paletteEnd(state.guide.target, found);
    const tile = palette || tileEnd(state.guide.target, found, vm);
    if (tile) found.tile = tile;
    if (palette) found.palette = true;
    const idleMs = viewIdleMs(area);
    // a whole script seen well once - at the first look or after the one scroll - is the child's from then on: the
    // code is not scrolled to it again while this guide is on, though the child scrolls it away (it jumped back
    // while they searched; the manager, 2026-11-09)
    if (isScript(whole.via) && found.block && seenWell(whole, area)) scrolled(found.block.id);
    // a block of the code out of sight: the code area scrolls to it, once (the palette never does) - a whole script
    // when it is not seen as well as the area can show it (seenWell)
    // ...and again, whenever it leaves the view and the child has been still (bringBack), not only that once
    // (a bare `draw` - nothing drawn at the target nor on the way - never scrolls the code: the guide only says where the target is, scrollsFor)
    const mayScroll = scrollsFor(state.guide.draw);
    const outOfSight = found.block && (found.offscreen || !seenWell(whole, area));
    if (mayScroll && outOfSight && (!scrolledHere(found.block.id) || bringBack(idleMs, true))) {
        scrolled(found.block.id);
        centerOn(found.block.id);
        hideGuide();
        return;
    }
    // ...and where a block goes, when that place is out of sight (under a long script): to its anchor, once.
    // All of the outline, clear of the scrollbar at the bottom: half of it sat under it (donuts 8.9, 2026-10-26)
    const dropBottom = found.drop && (found.slot ? found.slot.bottom : found.drop.y + GHOST_ROW);
    const dropTop = found.drop && (found.slot ? found.slot.top : found.drop.y);
    const dropOut = found.drop && area && (dropTop < area.top + DROP_MARGIN || dropBottom + DROP_MARGIN > area.bottom);
    if (mayScroll && dropOut && found.anchor && (!scrolledHere(found.anchor.id) || bringBack(idleMs, true))) {
        scrolled(found.anchor.id);
        centerOn(found.anchor.id);
        hideGuide();
        return;
    }
    // in a scrolling box (the palette, a list) out of its view: told where it is and the box, nothing drawn - the base asks
    // for the scroll ('guide-scroll') and the mark comes when the box has moved (scroll-target.ts scrollDecision)
    if (found.scrolling) {
        hideGuide();
        named = namedOf(found); // a press on it is told all the same
        missingSince = 0;
        reported = null;
        tellAt(found.rect, found.via, null, found);
        return;
    }
    if (found.offscreen) found.missing = 'offscreen';
    if (found.missing) {
        tellMissing(found);
        return;
    }
    // no ring, arrow or soft mark at a target the base did not say is shown ('guide-show', show-told.js): told where it is, nothing drawn
    if (!drawnBy(shownTold, found.scroller)) {
        hideGuide();
        named = namedOf(found); // a press on it is told all the same
        missingSince = 0;
        reported = null;
        tellAt(found.rect, found.via, null, found);
        return;
    }
    missingSince = 0;
    reported = null;
    const r = found.rect;
    named = namedOf(found);
    // what to draw is the page's `draw`: `way` on the way to the target, else `at` (draw-mark.js)
    const mark = drawPlan(state.guide.draw, found.way || null).mark;
    // a sprite the game moves keeps what this editor draws (ring, soft mark, ghost, value tag, arrow, bubble) where it stood at rest
    const guideId = state.guide.id;
    const runs = found.stage ? vmRunning() : false;
    if (!runs || !restRing || restRing.id !== guideId) restRing = {id: guideId, found}; // seen first while running: it holds from that look
    const held = ringFoundOf(restRing, guideId, found, runs);
    if (mark.style !== 'ring') {
        // not a ring: where it is, and nothing drawn at it - or, for the thing a window talks about, the soft mark
        // alone
        // (decision 32): no arrow, no bubble, no pulse
        hideGuide();
        named = namedOf(found);
        if (mark.style === 'soft') {
            placeRing(softFound(held)); // a pane's field with its name (targets.js softFound)
            ring.classList.add(styles.soft);
            setSoftColour(markColours(mark.colour));
            ring.classList.toggle(styles.point, found.via === 'stage-point');
            drawnNow = drawnOf(state.guide.draw, found.way || null);
        }
        tellAt(r, found.via, null, found);
        return;
    }
    placeRing(held);
    // an action's ring after a window's soft mark (the sprite's tile right after the flag's window): the ring's own
    // colour again
    ring.classList.remove(styles.soft);
    setSoftColour(markColours(mark.colour)); // the page's colour for this mark
    drawnNow = drawnOf(state.guide.draw, found.way || null);
    // a point on the stage: a round mark with a white halo, seen on a dark stage too (targets.js stagePoint)
    ring.classList.toggle(styles.point, found.via === 'stage-point');
    const now = performance.now();
    const key = `${state.guide.id}|${found.via}`;
    if (key !== louderKey) {
        louderKey = key;
        louderSince = now;
    }
    // a held guide (a card, a question) is sent with no growth and no louder ring: the page decides, not this editor
    louder(louderOn(mark, now - louderSince));
    // a ring with `arrow: false` (a whole script, targets.js `script`; the way to a target): the ring alone - no arrow,
    // no words. Whether it grows louder is the mark's `louderAfterMs`, as for any ring. Its count starts again when the
    // guide goes on to a target to press (the script's sprite's tile).
    // A script is cut to the code area, the sides it goes on past open, and the part seen told, as in every marking
    // (seenPart)
    if (!mark.arrow) {
        pointer.style.display = 'none';
        bubble.style.display = 'none';
        placeGhost(null, null);
        valueTag.style.display = 'none';
        place(choiceRing, null);
        tellAt(r, found.via, null, found);
        return;
    }
    sizeArrow(now - louderSince, mark);
    const rd = held.rect; // the rect everything drawn here stands at: the live one at rest, the frozen look while the game moves the sprite
    placeGhost(rd, held.drop || held.tile);
    const tagAt = drawValue(held);
    if (tagAt && !found.label) found.label = tagAt;
    const target = state.guide.target;
    const ofCode = found.block && !found.drop && target.in !== 'palette' &&
        (found.via === 'block' || found.via === 'field');
    const root = ofCode && found.block.getRootBlock && found.block.getRootBlock();
    const beside = (found.via === 'block' && target.in === 'palette') ||
        target.ui === 'add-sprite' || target.ui === 'add-backdrop' || target.ui === 'add-extension';
    let how = root ? 'script' : null;
    if (beside) how = 'beside';
    if (found.via === 'category') how = 'menu';
    const within = how === 'menu' ? uiRect('.blocklyToolboxDiv') : (root && root.getSvgRoot().getBoundingClientRect());
    // the arrow is drawn here because the mark says `arrow: true` (the `arrow: false` ones returned above): its place only
    const side = placePointer(rd, how, within);
    tellAt(r, found.via, side, found);
    const {text, textCategory, textSprite} = state.guide;
    const say = (found.via === 'category' && textCategory) || (found.via === 'sprite' && textSprite) || text;
    if (bubbleText.textContent !== say) bubbleText.textContent = say;
    if (say) placeBubble(rd);
    else bubble.style.display = 'none';
};

// The places the page asks for ('locate', session.js): each told where it is when that changes, apart from the guide - none
// of its ring, arrow, bubble or scroll. With a soft draw, the soft mark of a why window at it, one of its own for each.
const softMarks = new Map(); // a place's request → its soft mark
const softMark = (request, found, mark) => {
    let el = softMarks.get(request);
    if (!found) {
        if (el) el.remove();
        softMarks.delete(request);
        return;
    }
    if (!el) {
        el = div(`${styles.ring} ${styles.soft}`);
        layer.appendChild(el);
        softMarks.set(request, el);
    }
    const colours = markColours(mark && mark.colour); // the place's own colour (`want.draw.at`)
    for (const [name, value] of [['--mark-line', colours && colours.line], ['--mark-glow', colours && colours.glow], ['--mark-glow-point', colours && colours.glowPoint], ['--mark-halo', colours && colours.halo]]) {
        if (value) el.style.setProperty(name, value);
        else el.style.removeProperty(name);
    }
    placeRing(softFound(found), el); // a pane's field with its name (targets.js softFound)
    el.classList.toggle(styles.soft, !mark || mark.style === 'soft');
    el.classList.toggle(styles.point, found.via === 'stage-point');
};
// What the contract is told of one look at a place's target (session.js looked): the target itself, the way to it, or why
// it is not here
const lookOf = (target, found) => {
    const look = lookNow(target, found);
    return runningTold(vmRunning()) ? {...look, running: true} : look; // the game runs: said with every look, found or not (decision 0227)
};
const lookNow = (target, found) => {
    if (found.offscreen) return {missing: 'offscreen'};
    if (found.missing) return {missing: found.missing, by: found.by, passing: passingBy(found.missing)};
    if (!found.rect) return {};
    if (found.way) return {via: found.via, way: found.way};
    return {rect: frameOf(found.rect), via: found.via, drop: found.drop, scroller: found.scroller, scrolling: Boolean(found.scrolling), ...(stageFrame(found) ? {stage: stageFrame(found)} : {}), rects: readRects(document, found.scroller, viewBox())};
};
const drawLocates = () => {
    for (const request of [...softMarks.keys()]) if (!locateOf(state.contract, request)) softMark(request, null);
    for (const request of [...locateTold.keys()]) if (!locateOf(state.contract, request)) locateTold.delete(request);
    if (!state.contract.locates.length) return;
    const area = codeArea();
    const now = performance.now();
    for (const {request, target, draw} of state.contract.locates) {
        const found = seenPart(resolve(target, vm), area);
        const look = drawPlan(draw, null).mark ? lookOf(target, found) : {missing: UNSUPPORTED};
        const step = looked(state.contract, request, look, now, MISSING_AFTER_MS);
        state.contract = step.state;
        for (const msg of step.say) send(msg);
        // the place alone is drawn, at the target itself (never on the way, never out of its box's view):
        // `want.draw.at`
        const mark = look.rect && !look.scrolling ? locateMarkFor(draw, found.way || null) : NO_MARK;
        softMark(request, mark.style !== 'none' && locateDrawnBy(locateTold.get(request)) ? found : null, mark);
    }
};

// One frame loop, only while something is on screen; nothing runs otherwise. It looks for its targets
// ten times a second, not every frame: class PCs are slow, and a ring 0.1s late is not noticed.
// The base's 'tidy': done at once, or when the block being dragged is let go, or when there is a code area again
// (detect.js tidyStep: asked for until done). What the guide remembers of where its target was goes with it: the code
// may scroll to the target once more, and the base is told its new place.
let tidyAsked = false;
const tidyIfAsked = () => {
    const ws = workspace();
    const step = tidyStep(tidyAsked, carriedNow(), () => tidyBlocks('wide'));
    tidyAsked = step.asked;
    if (!step.done) return;
    scrolledTo = null;
    state.contract = toldAnew(state.contract);
    lastAt = '';
    lastGhost = '';
};

const EVERY_MS = 100;
let frame = 0;
let drawn = 0;
let urgent = false;
const tick = now => {
    frame = 0;
    if (!layer) return;
    if (urgent || now - drawn >= EVERY_MS) {
        urgent = false;
        drawn = now;
        tidyIfAsked();
        drawVeil();
        drawGuide();
        drawLocates();
        if (state.guide || state.contract.locates.length) tellBusy();
        else settleBusy();
    }
    if (state.guide || state.frozen || tidyAsked || state.contract.locates.length || softMarks.size) frame = requestAnimationFrame(tick);
};
const wake = () => {
    urgent = true;
    if (!frame) frame = requestAnimationFrame(tick);
};

// ---- input: while frozen freeze-gate.js stops every event before the handlers below (a picture stays, nothing changes it) ----

const swallow = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
};

const onKey = e => {
    // a key the child pressed ("לחצו על חץ ימני"): the lesson may be waiting for it - with or without a guide
    // on show (a guide level that marks nothing sends none, 2026-10-26); not a letter typed into a name box.
    // `code`: the key's place - on a Hebrew layout the "a" key's `key` is "ש" (2026-10-26)
    if (e.type !== 'keydown' || e.repeat || typing(e.target)) return;
    // ...pressed with a button or a tab of the editor in focus (the green flag's, a tab just clicked): scratch-gui
    // gives it to the game only from the page itself, so the lesson passed a key step the game never saw (K12).
    // Given to the game here; its keyup is always (vm-listener-hoc handleKeyUp).
    if (vm && !gameHeard(e.target, document)) vm.postIOData('keyboard', {...gameKey(e), isDown: true});
    send({type: 'key', key: e.key, code: e.code});
};

// The value is when the lesson last spoke: a lesson that closed without a guide-clear leaves it, and library.jsx
// (multiAllowed) takes one older than a minute as gone.
const setLibraryStep = on => {
    if (on) document.body.setAttribute('data-kishufiya-library-step', String(Date.now()));
    else document.body.removeAttribute('data-kishufiya-library-step');
};

const LIBRARY_OPENS = 'data-kishufiya-library-opens'; // read by library.jsx (wantedTag)
const PRESS = new Set(['pointerdown', 'mousedown', 'touchstart']);
const RELEASE = new Set(['pointerup', 'mouseup', 'touchend']);
let pickPress = null; // the press on a block that a pick waits to see let go (pick-press.js)
// pick-ui: one event of a press that asks about a button (ui-names.js decides; the same pressOn/isPick as a block pick)
const uiCtx = at => ({
    selectorOf: name => OWN_SELECTORS[name] || uiSelector(name),
    tabOpen: tab => {
        const el = uiElement(tab);
        return Boolean(el && /is-selected/.test(el.className));
    },
    onSprite: () => spriteAtPoint(vm, at),
    buttonOf: el => makeVariableButtonOf(el)
});
// A press the editor swallowed (here, or at the freeze gate above) never reaches action-menu's own touch-outside close, so a fan menu opened by a first touch on add-sprite / add-backdrop stayed open over the editor.
// The ONE owner: the swallowing places (pickUiEvent, the gate's cue) tell the menu to close through its own event (action-menu.jsx listens), never a second copy of its rule.
const closeFanMenus = () => document.dispatchEvent(new CustomEvent('kishufiya-close-menus'));
const pickUiEvent = e => {
    const phase = PRESS.has(e.type) ? 'press' : RELEASE.has(e.type) ? 'release' : 'other';
    const code = codeArea();
    const r = code && code.getBoundingClientRect ? code.getBoundingClientRect() : null;
    const at = pointOf(e);
    const inCode = Boolean(r && at && at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom);
    const step = uiPickStep(pickPress, phase, e.target, at, uiCtx(at), pressKindOf(e.target, inCode) === 'background', state.pickAllow);
    pickPress = step.press;
    if (step.swallow) {
        swallow(e);
        if (phase === 'press') closeFanMenus();
    }
    if (step.tell) send({type: 'picked', ui: step.tell});
    else if (step.notButton) send({type: 'picked', ui: null});
};
const onPointer = e => {
    // a press on the element the page named, drawn or not, the target or the way to it: told with `way`
    // (press-tell.js);
    // whether it counts is the platform's. pointerdown only: it covers mouse, touch and pen (touchstart came as a
    // second)
    if (!state.frozen && e.type === 'pointerdown') {
        const told = pressTold({named, guide: state.guide, point: e.touches ? e.touches[0] : e, holes: named ? deleteHoles() : []});
        if (told) send(inSession(told, state.guide.ask));
    }
    if (!state.picking) {
        pickPress = null;
        return;
    }
    if (state.pickingUi) {
        pickUiEvent(e);
        return;
    }
    const block = blockAt(e.target);
    if (block) swallow(e);
    if (PRESS.has(e.type)) {
        pickPress = block ? pressOn(block, pointOf(e)) : null; // empty code area: scrolling still works
        return;
    }
    if (!RELEASE.has(e.type)) return;
    // a click is told when the press is let go over the block without having moved; one press arrives as pointerup, then
    // mouseup/touchend: the first one takes the press, so it is told once
    const press = pickPress;
    pickPress = null;
    if (!isPick(press, block, pointOf(e))) return;
    const path = block.svgPath_ ? block.svgPath_.getBoundingClientRect() : block.getSvgRoot().getBoundingClientRect();
    place(flash, {left: path.left - 4, right: path.right + 4, top: path.top - 4, bottom: path.bottom + 4});
    flash.classList.remove(styles.flashing);
    void flash.offsetWidth; // restart the animation
    flash.classList.add(styles.flashing);
    const target = vm && vm.editingTarget;
    send({
        type: 'picked',
        opcode: block.type,
        blockId: block.id,
        sprite: target ? target.getName() : null,
        inside: surrounding(block),
        top: block.getRootBlock().type
    });
};

// ---- what the child does: blocks added or removed, the category in view, run and stop ----

const counts = new Map(); // target id → {opcode: count} of its own blocks (no shadows)
const countBlocks = target => {
    const out = {};
    for (const b of Object.values(target.blocks._blocks)) {
        if (!b.shadow) out[b.opcode] = (out[b.opcode] || 0) + 1;
    }
    return out;
};

// The open sprite's scripts as boxes, told when they change (the same debounce as the code's diff, no polling): the page finds
// scripts lying on each other from them (script-boxes.js).
let lastBoxes = '';
let boxesTimer = 0;
// While a block is being dragged its place is not settled (and a block in the child's hand covers scripts it is only passing over):
// nothing is told, and the drop's own change tells it (a drag ends with a change event).
const tellScriptBoxes = target => {
    const ws = workspace();
    if (!ws || !ws.getTopBlocks) return;
    if (ws.isDragging && ws.isDragging()) {
        if (!boxesTimer) boxesTimer = setTimeout(() => { boxesTimer = 0; const now = vm && vm.editingTarget; if (now) tellScriptBoxes(now); }, 150);
        return;
    }
    const boxes = scriptBoxes(topBlocksOf(ws), Boolean(ws.RTL));
    const key = JSON.stringify([target.getName(), boxes]);
    if (key === lastBoxes) return;
    lastBoxes = key;
    send({type: 'script-boxes', sprite: target.getName(), boxes});
};

let changeTimer = 0;
const diffCode = () => {
    changeTimer = 0;
    const target = vm && vm.editingTarget;
    if (!target) return;
    tellScriptBoxes(target);
    const now = countBlocks(target);
    const before = counts.get(target.id);
    counts.set(target.id, now);
    if (!before) return; // first look at this sprite: nothing changed yet
    const sprite = target.getName();
    send({type: 'code-changed', sprite});
    for (const opcode of new Set([...Object.keys(before), ...Object.keys(now)])) {
        const d = (now[opcode] || 0) - (before[opcode] || 0);
        for (let i = 0; i < Math.abs(d); i++) send({type: d > 0 ? 'block-added' : 'block-removed', opcode, sprite});
    }
};

const onChange = () => {
    if (!changeTimer) changeTimer = setTimeout(diffCode, 150);
};

const watchCategory = () => {
    const ws = workspace();
    const toolbox = ws && ws.getToolbox && ws.getToolbox();
    if (!toolbox || toolbox.kishufiyaGuide) return Boolean(toolbox);
    const proto = Object.getPrototypeOf(toolbox);
    const setSelectedItem = proto.setSelectedItem;
    proto.setSelectedItem = function (item, scroll) {
        setSelectedItem.call(this, item, scroll);
        const id = item && item.id_;
        if (id && id !== lastCategory) {
            lastCategory = id;
            send({type: 'category-opened', id});
            wake();
        }
    };
    toolbox.kishufiyaGuide = true;
    return true;
};

// A block dragged: told when the drag starts (scratch-blocks fires only its end) and when it ends. The dragger's two
// methods, wrapped once for every drag - a palette block's and a code block's alike.
const watchDrags = () => {
    const SB = window.ScratchBlocks;
    const proto = SB && SB.BlockDragger && SB.BlockDragger.prototype;
    if (!proto || proto.kishufiyaGuide) return;
    const {startBlockDrag, endBlockDrag, dragBlock} = proto;
    proto.startBlockDrag = function (...args) {
        // 'on' goes BEFORE the dragger starts: a palette block is created and moved at the start, and the game those changes
        // make must find the page already knowing a block is in the hand (platform decision 0109)
        send({type: 'block-drag', on: true});
        snapDrag = snapDragOf(this);
        startBlockDrag.apply(this, args);
    };
    proto.dragBlock = function (...args) {
        if (snapDrag) snapDrag.vetoed = false; // only the last search of the drag (the release) says whether it was refused
        return dragBlock.apply(this, args);
    };
    proto.endBlockDrag = function (...args) {
        let refused = false;
        try {
            endBlockDrag.apply(this, args);
            refused = refusedAtEnd(snapDrag);
        } finally {
            snapDrag = null;
            send(refused ? {type: 'block-drag', on: false, refused: true} : {type: 'block-drag', on: false}); // a drop that failed is still over
        }
    };
    watchSnapOnly(SB);
    proto.kishufiyaGuide = true;
};

// SNAP-ONLY-TARGET (snap-only.js). The lock of the drag in the hand: the guide said snapOnly, and the guide's own resolver (targets.js
// resolve, the one that draws the red outline) found the block it marks and the block it is to hang on. Read once, when the drag
// starts, and asked again at each search whether it is still that guide's. null: nothing is refused (fail open: a guide whose drop the
// resolver cannot find, for example an anchor scrolled out of view, locks nothing rather than lock the child out).
let snapDrag = null;
const snapDragOf = dragger => {
    const guide = state.guide;
    const target = guide && guide.target;
    if (!guide || state.snapOnlyGuide !== guide.id || !target || !target.to || !target.to.blockId) return null;
    const found = resolve(target, vm);
    if (!found || !found.drop || !found.anchor) return null;
    const palette = target.in === 'palette';
    const marked = palette ? {block: target.block} : {blockId: found.block && found.block.id};
    const lock = lockOf({snapOnly: true}, {anchor: found.anchor.id, where: target.to.where || 'next'});
    return startDrag(dragger.draggingBlock_, {snapOnly: true, ...marked}, lock, isPaletteDragger(workspace(), dragger), guide.id);
};

// The veto: scratch-blocks asks every candidate connection through isConnectionAllowed; the original answers first, and only an
// allowed one can be refused here, before anything is connected (the block is never connected and taken back).
// Returns whether the veto is in place (the cap 'snap-only' is said only then).
const watchSnapOnly = SB => {
    const proto = SB.RenderedConnection && SB.RenderedConnection.prototype;
    if (!proto || typeof proto.isConnectionAllowed !== 'function') return false;
    if (proto.kishufiyaSnapOnly) return true;
    const isConnectionAllowed = proto.isConnectionAllowed;
    proto.isConnectionAllowed = function (...args) {
        const allowed = isConnectionAllowed.apply(this, args);
        if (!allowed || !snapDrag) return allowed;
        const same = Boolean(state.guide) && state.guide.id === snapDrag.guideId && state.snapOnlyGuide === snapDrag.guideId;
        return !vetoes(snapDrag, this, args[0], same);
    };
    proto.kishufiyaSnapOnly = true;
    return true;
};
// Installed now if it can be (idempotent): the editor's caps ask this before they say 'snap-only'.
// Said only when BOTH halves are in place: the veto (watchSnapOnly) and the drag watch (watchDrags) that reads the lock at each drag start;
// a veto with no drag watch would never lock anything, and the platform would send a lock nobody holds.
export const dragsWatched = SB => Boolean(SB && SB.BlockDragger && SB.BlockDragger.prototype && SB.BlockDragger.prototype.kishufiyaGuide);
export const snapOnlyInstalled = () => {
    const SB = window.ScratchBlocks;
    return Boolean(SB) && bothInstalled(watchSnapOnly(SB), dragsWatched(SB));
};

// Is there a block of this kind in a sprite's code (anywhere, not only the open sprite's)? From the
// VM's blocks: a block's parent holds it in an input (it is inside the parent) unless the block is
// the parent's next one (it follows the parent).
const find = ({opcode, inside}) => {
    const sprites = [];
    for (const target of vm.runtime.targets) {
        if (!target.isOriginal) continue;
        const blocks = target.blocks._blocks;
        const match = Object.values(blocks).some(b => {
            if (b.opcode !== opcode || b.shadow) return false;
            if (!inside) return true;
            let child = b;
            let parent = blocks[b.parent];
            while (parent) {
                if (parent.next !== child.id && parent.opcode === inside) return true;
                child = parent;
                parent = blocks[parent.parent];
            }
            return false;
        });
        if (match) sprites.push(target.getName());
    }
    return sprites;
};

// ---- the editor's windows (a library, a prompt): told to the page, which draws nothing over them ----

let lastWindow = '';
const tellWindow = again => {
    const now = editorWindow();
    const key = `${now.open}|${now.naming}|${now.tag}|${now.settled}|${now.categories}|${now.failed}`;
    if (key === lastWindow && !again) return;
    lastWindow = key;
    send({
        type: 'window', open: now.open, naming: now.naming, tag: now.tag,
        ...(now.settled === undefined ? {} : {settled: now.settled}),
        ...(now.categories === undefined ? {} : {categories: now.categories}),
        ...(now.failed ? {failed: true} : {}) // the library's list never came (library-load.js)
    });
};
// Each window is a react-modal portal of its own on the body, filled a moment after it is added: the
// body's children are watched for portals, and each portal's own content - never the editor's subtree,
// which changes all the time.
const watchWindows = () => {
    const inPortal = new MutationObserver(() => tellWindow());
    // a category chosen changes a class; the library's own settled mark changes an attribute
    const watching = {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-kishufiya-settled', 'data-kishufiya-load-failed']
    };
    const watched = new WeakSet();
    const onBody = () => {
        for (const el of document.body.children) {
            if (el.classList.contains('ReactModalPortal') && !watched.has(el)) {
                watched.add(el);
                inPortal.observe(el, watching);
            }
        }
        tellWindow();
    };
    new MutationObserver(onBody).observe(document.body, {childList: true});
    onBody();
};

// ---- the messages ----

const stopGame = () => {
    try {
        vm.stopAll();
    } catch (e) { /* no project yet */ }
};

// What a message of the page does here, once the contract let it through (handleGuide). → true when msg was the guide's
const logReveal = msg => {
    if (typeof console !== 'undefined' && console.debug) console.debug('guide-reveal: nothing to scroll to', msg.target || null);
};
const handleSaid = msg => {
    switch (msg.type) {
    case 'restore':
        onRestore(msg);
        return true;
    case 'place-sprite':
        // a drop the lesson counted, moved to the lesson's exact place (place-sprite.js)
        placeSprite(vm, msg);
        return true;
    case 'guide': {
        const id = answerId(msg);
        if (!state.guide || state.guide.id !== id) closeFieldEditors();
        state.guide = guideOf(msg, asking(msg));
        state.snapOnlyGuide = msg.snapOnly === true ? state.guide.id : null;
        // a guide whose target is in a library waits for one pick: the library marks no several then (library.jsx multiAllowed) -
        // unless the step says `multi` (platform decision 55: a set of sprites added together); an older page never says it
        setLibraryStep(Boolean(msg.target && (msg.target.library || msg.target.libraryTag) && !msg.target.multi));
        missingSince = 0;
        reported = null;
        scrolledTo = null;
        toldFrame = null;
        shownTold = null;
        lastAt = ''; // a new guide is told where its target is even when it is where the last one was
        tellWindow(true); // ...and whether a window is open: the page may have been loaded since
        blockDialogTold = null; // ...and what the make-a-block window holds (told again by the next look)
        break;
    }
    case 'names':
        setNameAsk(msg);
        break;
    case 'guide-reveal':
        // the base's target is found but not in the child's sight: brought into view by the one mechanism (reveal.js), then ALWAYS told
        // again as a fresh guide-at (what moved is what the base reads next; a target there is nothing to scroll to - a closed category -
        // is answered as it is, the ring on the tab) - the same answer message, no other
        if (state.guide && (msg.id === undefined || answerId(msg) === state.guide.id)) {
            if (!revealTarget(msg.target || state.guide.target, vm, scrollsFor(state.guide.draw))) logReveal(msg);
            lastAt = '';
        }
        break;
    case 'library-filter':
        setLibraryFilter(msg);
        break;
    case 'guide-scroll':
        // the base's decision, done: a box scrolled to a target (targets.js scrollContainer)
        if ((state.guide && answerId(msg) === state.guide.id) || locateOf(state.contract, answerId(msg))) scrollContainer(msg.container, msg.top, msg.left);
        break;
    case 'reserve':
    case 'reserve-top':
        reserve(msg);
        break;
    case 'guide-frame':
        // the base's decision for the frame at the drop (platform drop-frame.ts): drawn exactly, nothing on null
        if (state.guide && answerId(msg) === state.guide.id) {
            toldFrame = msg.frame || null;
            lastGhost = '';
        }
        break;
    case 'guide-show':
        if (state.guide && answerId(msg) === state.guide.id) shownTold = toldOf(msg);
        else if (locateOf(state.contract, answerId(msg))) locateTold.set(answerId(msg), toldOf(msg));
        break;
    case 'library-opens':
        // the category the next library opens on (platform issue 63): read by library.jsx at mount; held while the mark is on show
        if (msg.tag) document.body.setAttribute(LIBRARY_OPENS, String(msg.tag));
        else document.body.removeAttribute(LIBRARY_OPENS);
        break;
    case 'guide-clear':
        toldFrame = null;
        shownTold = null;
        setNameAsk({clear: true});
        setLibraryFilter({clear: true});
        state.guide = null;
        state.snapOnlyGuide = null;
        snapDrag = null; // a drag in the hand when the guide went has no lock
        setLibraryStep(false);
        document.body.removeAttribute(LIBRARY_OPENS);
        break;
    case 'freeze':
        if (msg.on) {
            closeFieldEditors();
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // a name being typed cannot go on
            // what is in the child's hand goes back as it was before the drag (a block, a sprite, a tile); first, while the gate is not on
            // yet; no input is replayed: a block is put back through Blockly, a sprite and a tile by their own component (drag-surface.js)
            endDragForFreeze(dragHand(workspace, {held: dragSurfaceHeld, putBack: putDragSurfacesBack}));
            letGoOfAll(); // the gate stops every lift from now on: nothing may stay held
            state.frozen = msg;
            if (msg.stop !== false) stopGame();
        } else {
            state.frozen = null;
            state.picking = false;
            state.pickingUi = false;
            state.pickAllow = [];
            state.pickAsked = '';
            letGoOfAll(); // a lift the gate stopped is not told twice: what is left is let go
        }
        // the veil catches the mouse, so it follows the freeze now, not on the next frame: a page the
        // browser does not draw (behind another window, a slow PC) gets no frame, and the veil left over a
        // question just answered ate the child's presses of the green flag (donuts 6.9/9.13, 2026-10-25)
        drawVeil();
        if (!msg.on && lockCue) lockCue.classList.remove(styles.lockShown);
        break;
    case 'pick':
        ({picking: state.picking, ui: state.pickingUi, allow: state.pickAllow, asked: state.pickAsked} = pickMode(msg)); // `ui` only from a page that heard the cap 'pick-ui'
        drawVeil(); // a question about a button: the full veil
        break;
    case 'guide-typed':
        endEdit(document.activeElement, answerId(msg), state.guide && state.guide.id);
        return true;
    case 'tidy':
        tidyAsked = true;
        tidyIfAsked();
        break;
    case 'focus-game': {
        // the keyboard's focus to the stage, so a key pressed reaches the game (platform press-run.ts asksKeys)
        focusGame(document);
        return true;
    }
    case 'key-press': {
        const key = forwardedKey(msg, Boolean(state.frozen));
        if (key && vm) {
            vm.postIOData('keyboard', key.io);
            if (key.tell) send(key.tell);
        }
        return true;
    }
    case 'find':
        send(inSession({type: 'found', id: msg.id, sprites: vm ? find(msg) : []}, asking(msg)));
        return true;
    case 'snapshot':
        // the stage as it is, for the lesson's finish screen: the child's own game, not a gamepad
        try {
            vm.renderer.requestSnapshot(url => send(inSession({type: 'snapshot', id: msg.id, url}, asking(msg))));
        } catch (e) {
            send(inSession({type: 'snapshot', id: msg.id, url: null}, asking(msg)));
        }
        return true;
    default:
        return false;
    }
    document.body.classList.toggle(styles.picking, state.picking);
    document.body.classList.toggle(styles.dimsAdd, addButtonsDimmed(state.frozen, state.pickingUi));
    wake();
    return true;
};

// → true when msg was the guide's. The contract hears it first (session.js hearWith): a message of a session that is over
// is dropped, a session that begins first drops what was told before (the orders, done as the page's own messages), and
// a place asked or cleared is kept there and drawn by the loop. The opening (session.js opens) is answered through `say`
// from the moment the page loads: before the editor is up there is no layer here and no sender of the guide's
// (kishufiya.jsx hears it then, and hands in its own way to answer).
export const handleGuide = (msg, say = send) => {
    if (!msg) return false;
    if (!layer && !opens(msg)) {
        // a restore that came before the editor is up goes through the session check too (a session that is over is
        // dropped), and the editor's own handler answers it (no game: 'no-page', still loading: 'busy'); the contract
        // keeps nothing of it, the session that begins later starts as it should
        if (msg.type !== 'restore') return false;
        if (heard(state.contract, msg).heard !== 'stale') onRestore(msg);
        return true;
    }
    if (document.body.hasAttribute('data-kishufiya-library-step')) {
        document.body.setAttribute('data-kishufiya-library-step', String(Date.now()));
    }
    const sessionWas = state.contract.session;
    const said = hearWith(state.contract, msg, next => {
        state.contract = next;
    }, handleSaid, answer => say(withOwn(answer, ownNow()))); // the welcome says whether the editor shows the lesson's game (kishufiya-showing.js withOwn)
    // a session that begins starts from nothing: the tab is told again
    if (state.contract.session !== sessionWas) {
        tabTold = null;
        blockDialogTold = null;
    }
    if (msg.type === 'locate' || msg.type === 'locate-clear') wake(); // a place asked or gone: the loop draws it
    settleBusy(); // a clear that stops the last guide or locate ends busy at once, not on a frame that may never come
    return said;
};

// 'editing' with the sprite's small picture (sprite-thumb.js makeEditingTeller): the name is said at once on every switch; the picture (made once for each costume and kept) follows in a
// second 'editing' of the same sprite, only if it is still the one open.
const tellEditing = target => {
    if (!editingTeller) editingTeller = makeEditingTeller(msg => send(msg), t => costumeUrl ? thumbFor(t, costumeUrl) : Promise.resolve(null));
    editingTeller(target);
};
let editingTeller = null;
let costumeUrl = null; // the editor's costume-to-URL (lib/get-costume-url), handed in by attachGuide: it is webpack-only, so this file does not import it

// The open tab (code, costumes, sounds), told on load and when it changes (tab-fact.js; platform I-TAB). Read from the
// tab list's
// selected tab, not from a press: a key or the program can switch it too.
const TAB_EVERY_MS = 200;
// The "make a block" window (cap 'my-blocks'): its parts and its box, told on every change and once when it closes. An open window
// that cannot be read is told open with no parts (never a throw), and noted once in the console.
const tellBlockDialog = () => {
    const now = blockDialogNow(window.ScratchBlocks, Boolean(document.querySelector('[data-guide="block-ok"]')));
    if (now.failed && blockDialogTold !== JSON.stringify([now.parts, now.warp]) && console.debug) console.debug('block-dialog: the open window could not be read');
    const step = blockDialogToTell(blockDialogTold, now);
    blockDialogTold = step.last;
    if (step.message) send(step.message);
};
const tellTab = () => {
    const items = document.querySelectorAll('[class*="gui_tab-list_"] > li');
    const step = tabToTell(tabTold, openTabOf(Array.from(items, item => item.className)));
    tabTold = step.last;
    if (step.message) send(step.message);
};

// The code area's place, told when it changes: the page keeps ניצוצי off the sprite tiles and the zoom
// buttons (2026-10-26).
let lastArea = '';
let areaTicks = 0;
// asked often, so a menu that opens is heard at once; sent only when it changed, and again every second
const AREA_EVERY_MS = 250;
const AREA_RESEND = 4;
const tellCodeArea = () => {
    applyReserve(); // a workspace rebuilt since (the costumes tab and back) gets the reserved top again
    // said again now and then: a lesson page loaded anew after the editor did not hear it
    if (++areaTicks % AREA_RESEND === 0) lastArea = '';
    const box = r => r && r.width > 0 && {
        left: Math.round(r.left),
        top: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
    };
    const rect = box(codeArea());
    // the controls ניצוצי must not cover: the zoom buttons, the sprite tiles' pane, the stage
    const avoid = ['.blocklyZoom', '[class*="target-pane_target-pane_"]', '[class*="stage-wrapper_stage-wrapper_"]']
        .map(selector => box(uiRect(selector)))
        .filter(Boolean)
        // ...and any menu open over the code: the bubble stands off it while it is open (open-menus.js)
        .concat(openMenuRects(document));
    // what is in force on the workspace now, not what was asked: until a resize takes it (-1: not yet), the rect has none of it
    const ws = workspace();
    const inForce = ws ? Math.max(0, ws.kishufiyaReserved || 0) : 0;
    const inForceBottom = ws ? Math.max(0, ws.kishufiyaReservedBottom || 0) : 0;
    const {key, msg} = codeAreaMessage(rect, avoid, rect ? inForce : 0, rect ? inForceBottom : 0, ownNow(), readKeep(document, state.pickingUi ? {allow: state.pickAllow, asked: state.pickAsked} : null)); // the closer, the asked button, the openers: whatever any bubble is about
    if (key === lastArea || !send) return;
    lastArea = key;
    send(msg);
};

// once, when the VM is up
// A script started by its hat (the flag, a key, a sprite clicked) - told once its threads ended, or RUN_LOOK_MS after
// they started for one that goes on (a forever loop), with whether the game changed meanwhile (detect.js scriptRan).
// The lesson counts a press by it (platform K17): a key the game never got starts nothing.
const RUN_LOOK_MS = 1200;
const watchRuns = () => {
    const runtime = vm.runtime;
    if (!runtime || runtime.kishufiyaRuns) return;
    runtime.kishufiyaRuns = true;
    // the pointer's press-downs so far, for each sprite the press it was last told for (a receiver ran a block), and
    // the senders
    // whose broadcast is being looked at now (detect.js pressingBroadcast)
    const pressed = runtime.kishufiyaPressed = {count: 0, by: new Map(), looking: new Set()};
    const mouseIo = runtime.ioDevices && runtime.ioDevices.mouse;
    if (mouseIo && mouseIo.postData) {
        const postData = mouseIo.postData.bind(mouseIo);
        mouseIo.postData = data => {
            // every press-down post counts (a moves post carries no isDown): a cancelled touch leaves the VM down,
            // and the
            // next press-down must still be a new press (stage.jsx listens to touchend, not touchcancel)
            if (data && data.isDown === true) pressed.count++;
            return postData(data);
        };
    }
    const startHats = runtime.startHats.bind(runtime);
    runtime.startHats = (hat, fields, target) => {
        const threads = startHats(hat, fields, target);
        if (!threads || !threads.length || !TOLD_HATS.includes(hat)) return threads;
        // a broadcast counts only as a press of the sprite whose script sent it, pointer down on it (detect.js
        // pressingBroadcast): any other is not watched at all - a game that broadcasts every frame costs nothing
        const sender = hat === 'event_whenbroadcastreceived' ? runtime.sequencer && runtime.sequencer.activeThread : null;
        let lookedFor = null;
        if (hat === 'event_whenbroadcastreceived') {
            const mouse = runtime.ioDevices && runtime.ioDevices.mouse;
            const from = sender && sender.target;
            if (!mouse || !from || pressed.looking.has(from.id)) return threads;
            const down = mouse.getIsDown();
            const held = pressingBroadcast({down, touching: down && from.isTouchingObject('_mouse_'),
                lastPress: pressed.by.get(from.id), press: pressed.count});
            if (!held.tell) return threads;
            lookedFor = {id: from.id, press: held.lastPress};
        }
        const before = gameState(runtime.targets);
        if (lookedFor) pressed.looking.add(lookedFor.id);
        const started = Date.now();
        let blocks = false;
        const lookOnce = () => {
            const done = threads.every(th => !runtime.isActiveThread(th));
            const late = Date.now() - started >= RUN_LOOK_MS;
            blocks = blocks || threads.some(th => ranUnder({
                hasNext: th.target && th.target.blocks.getNextBlock(th.topBlock),
                done: !runtime.isActiveThread(th),
                atTop: th.peekStack() === th.topBlock,
                late: late && runtime.isActiveThread(th)
            }));
            // told as soon as a block under the hat ran, or once they ended, or a moment after
            if (!blocks && !done && Date.now() - started < RUN_LOOK_MS) {
                setTimeout(look, 30);
                return;
            }
            if (lookedFor) {
                pressed.looking.delete(lookedFor.id);
                // the press is used up only when a receiver ran a block: another receiver in the same press may still
                if (blocks) pressed.by.set(lookedFor.id, lookedFor.press);
            }
            send(scriptRan({hat, fields, threads, before, after: gameState(runtime.targets), done, blocks, sender}));
        };
        // a look that throws must not leave this button's press "being looked at" for the rest of the session
        function look () {
            try {
                lookOnce();
            } catch (e) {
                if (lookedFor) pressed.looking.delete(lookedFor.id);
                throw e;
            }
        }
        setTimeout(look, 30);
        return threads;
    };
    // "מקש נלחץ?" in a running script: told as it turns true (keyReadNow). Read where both the interpreter and the
    // compiled scripts ask - the keyboard itself, which nothing else asks.
    const keyboard = runtime.ioDevices && runtime.ioDevices.keyboard;
    if (keyboard && keyboard.getKeyIsDown && !keyboard.kishufiyaReads) {
        keyboard.kishufiyaReads = true;
        const isDown = keyboard.getKeyIsDown.bind(keyboard);
        const last = new Map();
        keyboard.getKeyIsDown = keyArg => {
            const pressed = isDown(keyArg);
            const key = String(keyArg).toLowerCase();
            if (keyReadNow(last, key, pressed)) send({type: 'key-read', key});
            return pressed;
        };
    }
};

let freezeGate = null;
export const attachGuide = (theVm, sender, costumeUrlOf = null) => {
    costumeUrl = costumeUrlOf;
    vm = theVm;
    send = sender;
    watchCounts(msg => send(msg));
    if (!layer) {
        build();
        watchWindows();
    }
    if (!freezeGate) {
        freezeGate = installFreezeGate(window, () => state.frozen, e => {
            const point = pointOf(e);
            const code = codeArea();
            const inCode = Boolean(point && code && point.x >= code.left && point.x <= code.right &&
                point.y >= code.top && point.y <= code.bottom);
            return {
                point,
                holes: state.frozen && state.frozen.spotlight ? holes() : [], // only a spotlight reads them (a move must not measure)
                pickUi: state.pickingUi,
                inNotOpen: !state.pickingUi && Boolean(e.target && e.target.closest && e.target.closest(NOT_IN_SPOTLIGHT)),
                pressOn: pressKindOf(e.target, inCode),
                inCode,
                view: isViewControl(e.target, cleanUpWord()),
                closer: isWindowCloser(e.target, uiSelector('window-close')),
                escapeInWindow: isEscapeInWindow(e, Boolean(openWindowRect(document)))
            };
        }, letGoOfLift, showLockCue);
        // the start of a drag, written down before the editor sees the first move (drag-hand.js rememberDrag)
        for (const type of ['pointermove', 'mousemove', 'touchmove']) {
            window.addEventListener(type, () => { if (!state.frozen) rememberDrag(workspace); }, {capture: true, passive: true});
        }
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('input', e => { if (typing(e.target)) typedText = e.target.value; wake(); }, true);
    window.addEventListener('focusin', () => { typedText = null; }, true);
    watchPointerHold();
    watchHand();
    for (const type of PICK_UI_EVENTS) {
        window.addEventListener(type, onPointer, {capture: true, passive: false});
    }
    vm.on('PROJECT_CHANGED', onChange);
    vm.on('workspaceUpdate', () => setTimeout(() => {
        count('workspaceUpdates');
        watchCategory();
        watchDrags();
        diffCode(); // a sprite opened: its blocks as they are now are the baseline
        // which one: a lesson step "עוברים לרקע" is done once it is open (platform 2026-10-26)
        const target = vm.editingTarget;
        if (target) tellEditing(target);
    }, 0));
    // a sprite clicked on the stage: its "when this sprite clicked" scripts start here (scratch-vm io/mouse.js)
    const mouse = vm.runtime.ioDevices && vm.runtime.ioDevices.mouse;
    if (mouse && mouse._activateClickHats && !mouse.kishufiyaClicks) {
        const activate = mouse._activateClickHats.bind(mouse);
        mouse.kishufiyaClicks = true;
        mouse._activateClickHats = target => {
            if (target) send({type: 'sprite-clicked', sprite: target.getName()});
            return activate(target);
        };
    }
    watchPicks(vm, msg => send(msg), add => onPicked(add), () => onPicking());
    watchRuns();
    vm.runtime.on('PROJECT_RUN_START', () => send({type: 'ui', name: 'run'}));
    // the green flag while the game is already running restarts it without a new "run start" (the threads
    // never reach zero): every press of the flag is a run (Keren, 2026-10-25 - a guess waited for a run)
    // ...and said apart as the flag too: only the flag, not a click on a block (which runs too), passes a
    // step whose last action is pressing it (platform 2026-10-26)
    vm.runtime.on('PROJECT_START', () => {
        send({type: 'ui', name: 'run'});
        send({type: 'ui', name: 'flag'});
    });
    vm.runtime.on('PROJECT_RUN_STOP', () => send({type: 'ui', name: 'stop'}));
    window.addEventListener('resize', wake);
    // the code area, for the page to put ניצוצי where it covers no button (its middle, at the bottom)
    setInterval(tellCodeArea, AREA_EVERY_MS);
    setInterval(tellTab, TAB_EVERY_MS);
    setInterval(tellBlockDialog, TAB_EVERY_MS);
};
