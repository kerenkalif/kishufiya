/**
 * הכישופייה - the editor of קסם הקוד, embedded in the platform's lesson page.
 * Based on TurboWarp's scratch-gui. Licensed under the GNU General Public License version 3.
 *
 * The page that embeds this one (same origin only) drives it with postMessage:
 *   parent -> editor  {kishufiya: 'hello'}           are you up? (answered with 'ready' once the VM is)
 *   parent -> editor  {kishufiya: 'load', url, title, lesson, gameId, menus}  menus: 'child' | 'staff' (default child;
 *                                                    lib/kishufiya-menus.js decides every menu item from it)
 *                                                    load a project (.sb3) from a URL; title names it (the
 *                                                    file a child downloads is called by it); lesson: the
 *                                                    lesson's slug, whose characters the library shows first;
 *                                                    gameId: the game's id in "המשחקים שלי", once it has one
 *   editor -> parent  {kishufiya: 'navigate', href}  the child picked a game in "המשחקים שלי": save, then go
 *   editor -> parent  {kishufiya: 'renamed', title}  the child renamed the game in the menu bar's title field
 *   parent -> editor  {kishufiya: 'chrome', status, lessonHidden, alone}  alone: a game with no lesson
 *                                                    what the page shows in the editor's menu bar
 *                                                    (kishufiya-chrome): the save status, the lesson's button
 *   editor -> parent  {kishufiya: 'lesson-open'}     the child wants the hidden lesson back
 *   parent -> editor  {kishufiya: 'save', id, thumbnail}  ask for the project as .sb3; thumbnail false:
 *                                                    without the stage's picture (the page wants it seldom)
 *   editor -> parent  {kishufiya: 'ready'}           the editor is up and listening
 *   editor -> parent  {kishufiya: 'loaded'} / {kishufiya: 'error', message}
 *   editor -> parent  {kishufiya: 'changed'}         the child changed something since the last save
 *   parent -> editor  {kishufiya: 'title', title}     rename the game (the child renamed it on the platform)
 *   editor -> parent  {kishufiya: 'saved', id, data, thumbnail}
 *                                                    data: the .sb3, thumbnail: a PNG of the stage at one small
 *                                                    size, always under the platform's limit
 *                                                    (lib/kishufiya-thumbnail.js), or null;
 *                                                    both ArrayBuffers, transferred
 *   lesson <-> editor through the page, passed on as they are (the platform's KishufiyaLesson):
 *   lesson -> editor  {kishufiya: 'to-editor', msg: {type, ...}}
 *   editor -> lesson  {kishufiya: 'to-lesson', msg: {type, ...}}
 *     msg {type: 'project-please', nonce?} -> {type: 'project', project, nonce?, nonces?}: every nonce asked
 *     waits until a game is said and that game echoes them all (nonces; nonce = the last), after any add in
 *     progress has ended (a hung one: 30 seconds at most), and even when the game did not change
 *     (project-reply.js); a request with NO nonce is answered after 500ms with the game as it is, also while an
 *     add is in flight, and leaves the nonces waiting for the add; also
 *     after every library pick, changed or not: the game as project.json, also sent a
 *     moment after every change - the lesson opens a step once the game shows it done
 *     also a moment (300ms, costume-watch.js) after the editing sprite's current costume changes, by a tile or a
 *     block: the lesson's costume ring reads currentCostume from the last project
 *     every other msg is the guide's: pointing, freezing, picking (components/kishufiya-guide/guide.js)
 *   editor -> parent  {kishufiya: 'width', px}       the least width the editor can work in (its stage shrinks
 *                                                    to fit whatever it is given above that)
 *   editor -> parent  {kishufiya: 'cloud', values}   the game's ☁ variables changed: all of their values,
 *                                                    {name: value as text}, for the page to keep for this child
 *                                                    and game; when the game opens again its response says it
 *                                                    has some (X-Kishufiya-Cloud), and the editor asks for them
 *                                                    at the same address with part=cloud (lib/kishufiya-cloud.js)
 */

import './import-first';
import '../lib/kishufiya-rtl-bubbles';

import React, {useEffect, useState} from 'react';
import PropTypes from 'prop-types';
import {connect} from 'react-redux';
import {compose} from 'redux';
import {setStageSize, setStageWidth} from '../reducers/stage-size';
import {setProjectTitle} from '../reducers/project-title';
import {setProjectUnchanged} from '../reducers/project-changed';
import {clearRestore} from '../reducers/restore-deletion';
import {history} from '../lib/kishufiya-history.js';
import {setTabOpener, TABS, forgetMenuSprite, recordSpriteRestored} from '../lib/kishufiya-deletions.js';
import {activateTab, BLOCKS_TAB_INDEX, COSTUMES_TAB_INDEX, SOUNDS_TAB_INDEX} from '../reducers/editor-tab';
import {
    STAGE_SIZE_MODES, STAGE_DISPLAY_SCALE_METADATA, MIN_DRAGGED_STAGE_WIDTH, FIXED_WIDTH
} from '../lib/layout-constants';
import {autoStage, choiceWidth, readChoice, saveChoice, stageWidthFor} from '../lib/kishufiya-stage-auto';
import AppStateHOC from '../lib/app-state-hoc.jsx';
import ErrorBoundaryHOC from '../lib/error-boundary-hoc.jsx';
import GUI from './render-gui.jsx';
import render from './app-target';
import {LANGUAGE_KEY} from '../lib/detect-locale';
import {setLibraryLesson} from '../lib/libraries/tw-async-libraries';
import FullScreenLayer from '../components/kishufiya-layer/full-screen-layer.jsx';
import MyGames from '../components/kishufiya-my-games/my-games.jsx';
import {setChrome, setChromeSender} from '../components/kishufiya-chrome/chrome.jsx';
import {Theme} from '../lib/themes';
import {count} from '../components/kishufiya-guide/editor-counts.js';
import {attachGuide, handleGuide, setPickedHandler, setRestoreHandler, snapOnlyInstalled} from '../components/kishufiya-guide/guide.js';
import {watchCostume} from '../components/kishufiya-guide/costume-watch.js';
import {watchCopies} from '../components/kishufiya-guide/copy-stamp.js';
import getCostumeUrl from '../lib/get-costume-url';
import {CAPS, opens} from '../components/kishufiya-guide/session.js';
import {stageModeMessage} from '../components/kishufiya-guide/detect.js';
import {projectPlan} from '../components/kishufiya-guide/plain-request.js';
import {projectReplies, ADD_DEADLINE_MS} from '../components/kishufiya-guide/project-reply.js';
import {
    runRestore, changeHold, withRestoreCap, RESTORE_CAPS
} from '../components/kishufiya-guide/restore.js';
import {withSnapOnlyCap, snapOnlyCaps} from '../components/kishufiya-guide/snap-only.js';
import {withPickUiCap, PICK_UI_CAPS} from '../components/kishufiya-guide/ui-names.js';
import {withMyBlocksCap, MY_BLOCKS_CAPS} from '../components/kishufiya-guide/my-blocks.js';
import {carriedNow, dialogBox} from '../components/kishufiya-guide/rects-dom.js';
import {attachCloud, readCloud} from '../lib/kishufiya-cloud.js';
import {setMenus} from '../lib/kishufiya-menus.js';
import {editorReadyMessage, ownNow, projectLoaded, noteOwnTitle, forgetOwnTitles, showingMessage, onLayersChange} from '../lib/kishufiya-showing.js';
import {layerOrderChanged, stageOrder} from '../lib/kishufiya-layers.js';
import {
    PLATFORM_MAX_THUMBNAIL_BYTES,
    THUMBNAIL_HEIGHT,
    THUMBNAIL_WIDTH,
    fitInside
} from '../lib/kishufiya-thumbnail.js';

// Always Hebrew, whatever the class PC's browser was set to last.
try {
    localStorage.setItem(LANGUAGE_KEY, 'he');
} catch (e) { /* storage blocked: detectLocale falls back to ?lang=he */ }

// The editor fills its frame; the GUI sizes itself to its parent's height.
const fill = document.createElement('style');
fill.textContent = 'html, body, #app { height: 100%; margin: 0; overflow: hidden; }';
document.head.appendChild(fill);

const parent = window.parent === window ? null : window.parent;
const post = (message, transfer) => {
    if (parent) parent.postMessage({...message}, location.origin, transfer);
};

let vm = null;
let cloud = null; // the game's ☁ variables (attachCloud)
setChromeSender(message => post(message));
let up = false; // the VM exists and the editor's own default project has finished loading
let dirty = false;
let clearRestoreState = () => {}; // set by <Bridge>: a loaded game has nothing to restore
let nameProject = () => {}; // set by <Bridge>, which can reach the GUI's store
// Also set by <Bridge>: the game as the page has it now is saved, so the editor's own "leave this page?"
// question (project-saver-hoc) stops popping up when the child presses home after a save.
let markSaved = () => {};
// The stage full-screen (scratch-gui isFullScreen, the CSS mode in this frame), told to the page as 'stage-mode' {fullscreen} on change
// only (SPEC-editor-base 15.1): `toldFull` is what the page last heard (a page that loads anew hears it again after 'editor-ready').
let fullNow = false;
let toldFull = false;
const tellStageMode = () => {
    const msg = stageModeMessage(toldFull, fullNow);
    if (!msg) return;
    toldFull = fullNow;
    post({kishufiya: 'to-lesson', msg});
};
// Whether the editor shows the lesson's own game, told to the lesson as 'showing' {own} on change only
// (lib/kishufiya-showing.js): false while a project the page did not hand it is loaded, or a layer that
// replaces the editor ("המשחקים שלי") is open. `toldOwn` undefined: not told yet (said once after 'editor-ready').
let toldOwn = null;
const tellShowing = () => {
    const own = ownNow();
    const msg = showingMessage(toldOwn, own);
    if (!msg) return;
    toldOwn = own;
    post({kishufiya: 'to-lesson', msg});
};
onLayersChange(() => {
    if (up) tellShowing();
});
let gameId = null; // the open game's id in "המשחקים שלי"
let knownTitle = null; // the name as the platform has it: a change from it is the child's

// The game as the lesson sees it, a moment after a change: dragging a block fires many changes, and a
// change that leaves the game as it was sends nothing. A click on a block is no change to the VM, yet it
// can change the game ("העבר לשכבה ה" reorders the sprites): see PROJECT_RUN_STOP below. Measured 2026-10-24, on the
// saved (compressed) form: the biggest lesson game was 27KB and the lesson's check of it took about 3ms -
// the uncompressed form sent since 2026-10-25 is larger, not measured again.
let projectTimer = null;
let lastSent = null;
// The page's 'project-please' nonces and the adds in progress: which game answers which request (project-reply.js).
const replies = projectReplies();
// The game is said even unchanged. It stays so until a game IS said: a change a moment later restarts the timer
// and must not drop it (until 22.11 it did, and a request for an unchanged game was never answered).
let sayAgain = false;
// A 'project-please' with no nonce asked for the game as it is (the lesson's "which sprite has this block", a pick's
// question): it is answered after the 500ms exactly as before, also while an add is in flight and a nonce waits. The
// waiting nonces stay owed: the add's end answers them with the game after the add.
let plainAsked = false;
const sendProject = (again = false, plain = false) => {
    if (again) sayAgain = true;
    if (plain) plainAsked = true;
    clearTimeout(projectTimer);
    projectTimer = setTimeout(() => {
        if (!vm) return;
        // a nonce waits and an add is still on its way: the game does not hold the pick yet. The add's end sends,
        // or its deadline (below). Not for a request that carried no nonce.
        const plan = projectPlan(replies, Date.now(), plainAsked);
        if (!plan.send) return;
        plainAsked = false;
        // the blocks' own ids, not short ones made up for saving: the lesson rings a block of the child's by
        // its id, and a block just added had another id in the editor (2026-10-25)
        const project = vm.toJSON(null, {allowOptimization: false});
        count('projectJsons');
        if (project === lastSent && !sayAgain && !replies.owed()) return;
        sayAgain = false;
        lastSent = project;
        count('projectSends');
        // not echo: the game as it is, with no echo - the nonces still wait for their add
        post({kishufiya: 'to-lesson', msg: {type: 'project', project, ...(plan.echo ? replies.answer() : {})}});
    }, 500);
};

// After every pick the lesson hears of the game, changed or not (SPEC-editor-base 3.2: it stays silent until then).
// A slow add is waited for to its end. Only an add that neither ends nor fails (a download that hangs for good) is
// answered after ADD_DEADLINE_MS with the game as it is: the last resort, so no child is left with no guide
// (project-reply.js).
const lastResorts = new Map(); // an add in progress -> its last-resort timer, cleared when the add ends
const beginAdd = () => {
    const add = replies.addStarted(Date.now());
    lastResorts.set(add, setTimeout(() => {
        lastResorts.delete(add);
        if (replies.owed()) sendProject();
    }, ADD_DEADLINE_MS));
    return add;
};
const endAdd = add => {
    clearTimeout(lastResorts.get(add));
    lastResorts.delete(add);
    replies.addEnded(add);
    sendProject(true);
};
setPickedHandler(endAdd, beginAdd);

// A start sprite put back on the platform's request (restore.js), heard through the session check (guide.js). One at a
// time. Busy (nothing is changed, the page asks again at the next rest): a block or a sprite dragged, a window open, the
// costumes or sounds tab open, a load in progress, another restore. A running project is not busy: adding a sprite
// while the game runs is normal. The add is an add in progress (a request for the game waits for its end) and no pick
// (the lesson is not told the child chose it). The VM's changes during the install and the removal of a half add are
// held; one heard meanwhile may be the child's, so it is said again when the hold ends (restore.js changeHold).
let restoring = false;
let loadingNow = () => false; // `loading` and `markChanged` are declared further down
let markedChanged = () => {};
let activeTab = BLOCKS_TAB_INDEX; // set by <Bridge> (redux editorTab)
let sayChange = () => {}; // set below: the game is said and marked changed
const changes = changeHold(() => sayChange());
// moves with every game loaded (load() below, and the VM letting a game go): restore.js `generation`
let gameCount = 0;
const spriteDragged = () => Boolean(vm && vm.runtime.targets.some(t => t.dragging));
const restoreSprite = msg => runRestore(msg, {
    origin: location.origin,
    now: () => ({
        hasGame: Boolean(vm && up && ownNow()), // a file from the computer, "my games" or a layer is not the lesson's game
        signals: {
            carried: carriedNow(),
            dragging: spriteDragged(),
            dialog: Boolean(dialogBox(document)),
            paint: activeTab === COSTUMES_TAB_INDEX,
            sound: activeTab === SOUNDS_TAB_INDEX,
            restoring,
            loading: loadingNow()
        }
    }),
    fetchBytes: async (url, signal) => {
        const res = await fetch(url, {credentials: 'same-origin', redirect: 'error', signal});
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
    },
    get vm () {
        return vm;
    },
    setRestoring: on => {
        restoring = on;
    },
    generation: () => gameCount,
    holdChange: changes.hold,
    beginAdd,
    endAdd,
    say: message => post({kishufiya: 'to-lesson', msg: message}),
    // the deleted sprite's own ways back are dropped, and the restore is the history's newest entry (never two copies)
    restored: came => recordSpriteRestored(vm, came, () => clearRestoreState()),
    changed: () => markedChanged()
});
setRestoreHandler(restoreSprite);

// What the lesson asks of the editor.
const fromLesson = msg => {
    if (msg.type === 'project-please') {
        replies.asked(msg.nonce);
        sendProject(true, typeof msg.nonce === 'undefined' || msg.nonce === null);
    } else handleGuide(msg, answer => post({kishufiya: 'to-lesson', msg: withMyBlocksCap(withPickUiCap(withSnapOnlyCap(withRestoreCap(answer), snapOnlyInstalled())))}));
};

// The sprites' stage order as the last load or save had it: a click on "העבר לשכבה ה" changes it without the VM
// calling that a change, so the game would not be saved (found on screen, 2026-11-03).
let savedOrder = null;
const currentOrder = () => stageOrder(vm.runtime.targets
    .filter(t => t.isOriginal && !t.isStage)
    .map(t => ({id: t.id, layer: t.getLayerOrder()})));

// Marks the game changed for the platform, once until it is saved.
const markChanged = () => {
    if (dirty) return;
    dirty = true;
    post({kishufiya: 'changed'});
};
markedChanged = markChanged;

// Loading a game builds it block by block, and the VM calls each block a change: not the child's, so not
// a reason to save (it cost one save per opened game, 2026-10-24).
let loading = false;
loadingNow = () => loading;

// 'snap-only' only when the veto is really installed (guide.js snapOnlyInstalled), asked when the message is made
const readyCaps = () => [...CAPS, ...RESTORE_CAPS, ...PICK_UI_CAPS, ...MY_BLOCKS_CAPS, ...snapOnlyCaps(snapOnlyInstalled())];
const load = async (url, title, lesson, id, menus, undoBar) => {
    setLibraryLesson(lesson);
    setMenus(menus, Boolean(lesson), undoBar);
    clearRestoreState();
    history.clear(); // a loaded game has nothing to undo
    forgetOwnTitles(); // titles of an earlier game are not this game's (restore points of game A are foreign in B)
    forgetMenuSprite();
    gameId = id || null;
    gameCount += 1;
    loading = true;
    try {
        const res = await fetch(url, {credentials: 'same-origin'});
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // 204: nothing to load, the child starts from the editor's own empty project
        if (res.status !== 204) await vm.loadProject(await res.arrayBuffer());
        cloud.start(await readCloud(res, url));
        projectLoaded({byPage: true}); // the page's own project is the one loaded now
        if (title) {
            knownTitle = title;
            noteOwnTitle(title);
            nameProject(title);
        }
        dirty = false;
        savedOrder = currentOrder();
        // The editor's own "leave this page?" too: building the game called every block a change, and the
        // browser asked about unsaved changes over a saved game (Keren, 2026-10-24).
        markSaved();
        post({kishufiya: 'loaded'});
        // and to the page beside it: what it sent before the game was in never arrived (the guide, a freeze)
        // caps: what this build knows of the layered engine's protocol (session.js)
        post({kishufiya: 'to-lesson', msg: editorReadyMessage(readyCaps())});
        toldFull = false; // the page that hears 'editor-ready' knows nothing yet: once more if the stage is full-screen now
        tellStageMode();
        toldOwn = null; // the same: a page that loads anew hears it once
        tellShowing();
        sendProject(true);
    } catch (e) {
        post({kishufiya: 'error', message: String((e && e.message) || e)});
    } finally {
        loading = false;
    }
};

// The renderer's snapshot (a PNG data URL at the stage canvas's own size) drawn at the thumbnail's size, as PNG
// bytes: the platform refused the snapshot itself over a detailed backdrop (lib/kishufiya-thumbnail.js). Null if any
// step fails, or the PNG is past the platform's limit all the same, and the save goes on without a picture.
const thumbnailOf = async url => {
    try {
        const image = new Image();
        const loaded = await new Promise(done => {
            image.onload = () => done(true);
            image.onerror = () => done(false);
            image.src = url;
        });
        const place = loaded && fitInside(image.naturalWidth, image.naturalHeight);
        if (!place) return null;
        const canvas = document.createElement('canvas');
        canvas.width = THUMBNAIL_WIDTH;
        canvas.height = THUMBNAIL_HEIGHT;
        const context = canvas.getContext('2d');
        if (!context) return null;
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, place.x, place.y, place.width, place.height);
        const png = await new Promise(done => canvas.toBlob(done, 'image/png'));
        // the size's bound is libpng's; a browser that encodes otherwise sends no picture rather than one refused
        if (!png || png.size > PLATFORM_MAX_THUMBNAIL_BYTES) return null;
        return await png.arrayBuffer();
    } catch (e) {
        return null;
    }
};

// The stage as it is now, for the game's card in "המשחקים שלי". The renderer takes a snapshot only when it draws, and
// TurboWarp's runtime draws nothing while the page is hidden: a page hidden after it asked for a save with a picture
// (the platform asks none of a hidden page) held the game back until it was shown again, and the platform asks for no
// other save while one holding every change is on its way. So the stage is drawn here at once, as the GUI's own
// thumbnails are (lib/project-saver-hoc.jsx; lib/tw-restore-point-api.js when no draw comes).
const snapshot = () => new Promise(resolve => {
    try {
        const {renderer, runtime} = vm;
        const canvas = renderer.canvas;
        // A small stage draws into a canvas of its own small size, and the picture would be a blown-up 240x180.
        // So the stage is drawn once at its own full size for the snapshot, then put back (2026-11-10).
        const ratio = window.devicePixelRatio || 1; // renderer.resize takes CSS pixels
        const own = {width: canvas.width / ratio, height: canvas.height / ratio};
        const wide = runtime.stageWidth && own.width < runtime.stageWidth - 1;
        if (wide) renderer.resize(runtime.stageWidth, runtime.stageHeight);
        renderer.requestSnapshot(url => thumbnailOf(url).then(resolve));
        renderer.draw();
        if (wide) {
            renderer.resize(own.width, own.height);
            renderer.draw();
        }
    } catch (e) {
        resolve(null);
    }
});

const save = async (id, withThumbnail) => {
    // the project is read the moment it is asked for: a change from here on is the next save's, and says so
    dirty = false;
    savedOrder = currentOrder();
    const blob = await vm.saveProjectSb3();
    const data = await blob.arrayBuffer();
    markSaved();
    const thumbnail = withThumbnail === false ? null : await snapshot();
    post({kishufiya: 'saved', id, data, thumbnail}, thumbnail ? [data, thumbnail] : [data]);
};

window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data) return;
    // the lesson's opening is answered from the moment this page loads, as כישופונת does: everything else waits for the editor.
    // A restore that comes before the editor is up is heard like any other: the session check, then the restore's own
    // answer (restore.js: no game or still loading), so the page waits for one `restored` per request
    if (!up && !(e.data.kishufiya === 'to-editor' && (opens(e.data.msg) || (e.data.msg && e.data.msg.type === 'restore')))) return;
    if (e.data.kishufiya === 'hello') post({kishufiya: 'ready'});
    else if (e.data.kishufiya === 'load') {
        const {url, title, lesson, gameId: id, menus, undoBar} = e.data;
        load(url, title, lesson, id, menus, undoBar);
    } else if (e.data.kishufiya === 'save') save(e.data.id, e.data.thumbnail);
    else if (e.data.kishufiya === 'to-editor' && e.data.msg) fromLesson(e.data.msg);
    else if (e.data.kishufiya === 'chrome') {
        const {status, lessonHidden, alone} = e.data;
        setChrome({status: status || '', lessonHidden: Boolean(lessonHidden), alone: Boolean(alone)});
    } else if (e.data.kishufiya === 'title' && e.data.title) {
        knownTitle = e.data.title;
        noteOwnTitle(e.data.title);
        nameProject(e.data.title);
    }
});

const onVmInit = _vm => {
    vm = _vm;
    // a duplicate is stamped with what it was made from, and the stamps are saved (copy-stamp.js)
    watchCopies(vm);
    // the lesson points into the editor and hears what the child does (kishufiya-guide)
    attachGuide(vm, msg => post({kishufiya: 'to-lesson', msg}), getCostumeUrl);
    cloud = attachCloud(vm, values => post({kishufiya: 'cloud', values}));
    vm.on('PROJECT_CHANGED', () => {
        if (loading || changes.heard()) return;
        sendProject();
        markChanged();
    });
    // a change held back during a restore's add is said when the hold ends (a game being loaded has none to say)
    sayChange = () => {
        if (loading) return;
        sendProject();
        markChanged();
    };
    // any game the VM lets go of (a file from the computer, a new game) is another game to a restore on its way
    vm.runtime.on('RUNTIME_DISPOSED', () => {
        gameCount += 1;
    });
    // Once the scripts that ran have ended: a click's changes (the layers, a position) are applied by then,
    // and a forever loop sends nothing while it runs. A game that did not change is dropped by sendProject.
    vm.runtime.on('PROJECT_RUN_STOP', () => {
        if (loading) return;
        sendProject();
        if (layerOrderChanged(savedOrder, currentOrder())) markChanged();
    });
    // a project loaded by anything but load() above (a file from the computer) is not the lesson's game
    vm.runtime.on('PROJECT_LOADED', () => {
        if (loading) return;
        projectLoaded({byPage: false});
        if (up) tellShowing();
    });
    // the editing sprite's costume changed (a tile, a block): the lesson's costume ring reads it from the project
    watchCostume(vm, () => {
        if (loading || changes.heard()) return;
        sendProject();
    });
    vm.on('EXTENSION_ADDED', () => sendProject()); // the pen, for one, is not a change of the project for the VM
};

// The default project loads first; a project loaded before it finished would be replaced by it.
const onProjectLoaded = () => {
    if (up) return;
    up = true;
    dirty = false;
    post({kishufiya: 'ready'});
};

// The stage starts large (Keren, 2026-10-24: the lesson starts hidden, so the editor has the room);
// fit() below makes it smaller when there is no room - the lesson strip opened, a small screen - and
// gives it back when the room returns.
// What the editor needs besides its stage, as gui.jsx works out its minWidth: more in the small
// layout, whose sprite pane is laid out differently. Narrow dragged stages take the small layout.
const NON_STAGE = {small: 624, large: 544};
const SMALL_LAYOUT_BELOW = 360;
const nonStageFor = stageWidth => (stageWidth < SMALL_LAYOUT_BELOW ? NON_STAGE.small : NON_STAGE.large);
const LEAST_WIDTH = NON_STAGE.small + MIN_DRAGGED_STAGE_WIDTH;

// The stage width the child chose (buttons, the splitter); the editor shrinks the stage below it only
// for lack of room, and gives it back when the room returns (the lesson beside it narrowed).
// A choice made in an earlier visit counts as the child's too, but only in the kind of window it was made in
// (lib/kishufiya-stage-auto.js); without one, the size follows the window: small on a low or narrow screen.
let storedChoice = readChoice();
let preferredStage = null; // the child's width in this kind of window
let autoCurrent = autoStage({width: window.innerWidth, height: window.innerHeight, current: 'large'});
let started = false; // the first stage change is the editor's own opening in large, not a choice
let latestFit = null; // the current fit of the stage to the window (Bridge)
let fitting = false; // the next stage change is the editor's own, not the child's

const Bridge = connect(
    state => ({
        size: state.scratchGui.stageSize.stageSize,
        width: state.scratchGui.stageSize.width,
        title: state.scratchGui.projectTitle,
        full: Boolean(state.scratchGui.mode.isFullScreen),
        tabIndex: state.scratchGui.editorTab.activeTabIndex
    }),
    dispatch => ({
        onLarge: () => dispatch(setStageSize(STAGE_SIZE_MODES.large)),
        onTitle: title => dispatch(setProjectTitle(title)),
        onFit: stageWidth => dispatch(setStageWidth(stageWidth)),
        onSaved: () => dispatch(setProjectUnchanged()),
        onClearRestore: () => dispatch(clearRestore()),
        onShowTab: tab => dispatch(activateTab(tab))
    })
)(({size, width, title, full, tabIndex, onLarge, onTitle, onFit, onSaved, onClearRestore, onShowTab}) => {
    useEffect(onLarge, []);
    useEffect(() => {
        fullNow = full;
        // before the editor is up there is nobody to tell: the page is told after 'editor-ready'
        if (up) tellStageMode();
    }, [full]);
    nameProject = onTitle;
    activeTab = tabIndex;
    markSaved = onSaved;
    clearRestoreState = onClearRestore;
    // what the undo bar brings back is shown: its tab opens (lib/kishufiya-deletions.js)
    setTabOpener(tab => onShowTab({
        [TABS.blocks]: BLOCKS_TAB_INDEX, [TABS.costumes]: COSTUMES_TAB_INDEX, [TABS.sounds]: SOUNDS_TAB_INDEX
    }[tab]));
    // The child renamed the game in the title field: the platform keeps the name ("המשחקים שלי").
    useEffect(() => {
        const name = (title || '').trim();
        if (!up || knownTitle === null || !name || name === knownTitle) return;
        const timer = setTimeout(() => {
            knownTitle = name;
            noteOwnTitle(name);
            post({kishufiya: 'renamed', title: name.slice(0, 60)});
        }, 800);
        return () => clearTimeout(timer);
    }, [title]);
    useEffect(() => post({kishufiya: 'width', px: LEAST_WIDTH}), []);
    useEffect(() => {
        const current = () => STAGE_DISPLAY_SCALE_METADATA[size === STAGE_SIZE_MODES.small ? 'small' : 'large'].width;
        // The editor starts in 'full' for a moment before the large stage it opens with: not a choice.
        if (size === STAGE_SIZE_MODES.full) return;
        if (!started) started = true;
        else if (fitting) fitting = false;
        else {
            preferredStage = current();
            storedChoice = {bucket: autoCurrent, width: preferredStage};
            saveChoice(autoCurrent, preferredStage);
        }
        // the guide's rings and the stage's own rect follow every change of the stage's size
        requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
        // The widest stage up to the child's choice that leaves the rest of the editor its room.
        const fit = () => {
            const before = autoCurrent;
            autoCurrent = autoStage({width: window.innerWidth, height: window.innerHeight, current: autoCurrent});
            // another kind of window: the choice made in the first is void
            if (autoCurrent !== before && started) {
                preferredStage = null;
                if (storedChoice && storedChoice.bucket !== autoCurrent) storedChoice = null;
            }
            const held = preferredStage || choiceWidth(storedChoice, autoCurrent);
            const want = held || (autoCurrent === 'small' ? FIXED_WIDTH * 0.5 : FIXED_WIDTH);
            // held by the window's width and by its height (lib/kishufiya-stage-auto.js stageWidthFor)
            const target = stageWidthFor({
                want,
                width: window.innerWidth,
                height: window.innerHeight,
                least: MIN_DRAGGED_STAGE_WIDTH,
                smallLayoutBelow: SMALL_LAYOUT_BELOW,
                nonStageFor
            });
            if (target === current()) return;
            fitting = true;
            onFit(target);
            // the code area and the stage resize themselves on window resizes only
            requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
        };
        fit();
        latestFit = fit;
    }, [size, width]);
    // The listener stays for the editor's life: an effect that returns early (the 'full' moment) must not
    // leave the window's resizes unheard - the stage then never followed a window made lower or narrower.
    useEffect(() => {
        const onResize = () => latestFit && latestFit();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    return null;
});
Bridge.propTypes = {
    size: PropTypes.string,
    width: PropTypes.number,
    title: PropTypes.string,
    onLarge: PropTypes.func,
    onTitle: PropTypes.func,
    onFit: PropTypes.func,
    onSaved: PropTypes.func
};

// File > New (menu-bar.jsx): a new game of the child's own, never the open one emptied.
window.addEventListener('kishufiya-new-game', () => {
    fetch('/api/kishufiya/game', {method: 'POST', credentials: 'same-origin'})
        .then(res => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then(body => post({kishufiya: 'navigate', href: `/my/games/${body.id}`}))
        .catch(() => window.dispatchEvent(new Event('kishufiya-my-games')));
});

// "המשחקים שלי", opened from the menu bar (menu-bar.jsx sends the event).
const MyGamesHost = () => {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const show = () => setOpen(true);
        window.addEventListener('kishufiya-my-games', show);
        return () => window.removeEventListener('kishufiya-my-games', show);
    }, []);
    if (!open) return null;
    return (
        <FullScreenLayer>
            <MyGames
                currentId={gameId}
                onClose={() => setOpen(false)} // eslint-disable-line react/jsx-no-bind
                onOpen={href => post({kishufiya: 'navigate', href})} // eslint-disable-line react/jsx-no-bind
            />
        </FullScreenLayer>
    );
};

const Editor = props => (
    <React.Fragment>
        <GUI {...props} />
        <Bridge />
        <MyGamesHost />
    </React.Fragment>
);

const WrappedGUI = compose(
    AppStateHOC,
    ErrorBoundaryHOC('Kishufiya')
)(Editor);

render(<WrappedGUI
    projectId="0"
    onVmInit={onVmInit}
    onProjectLoaded={onProjectLoaded}
    routingStyle="none"
    cloudHost="" // no cloud server: the ☁ variables are kept by the platform (lib/kishufiya-cloud.js)
    canUseCloud // so the ☁ box shows in the new-variable dialog for every child
    canEditTitle
    canChangeLanguage={false}
    canChangeTheme={false}
    theme={Theme.light}
    enableCommunity={false}
/>);
