// Does the editor show the lesson's own game? (Keren, 28.11: "the editor shows something that is NOT the
// current lesson game" -> own: false; no list of screens, no exceptions by name.) Told to the lesson as
// {type: 'showing', own} on change only, once after 'editor-ready' (own: true).
//
// Defined by what the editor can know in one place, not by screen: it shows another game when
//  - a project the page did not hand it is the one loaded (a file loaded from the computer: the VM says
//    PROJECT_LOADED while load() in kishufiya.jsx is not the one loading), or
//  - a full-screen layer that replaces the editor is open ("המשחקים שלי": the list of games, not this game).
// A dialog that belongs to working on this game (library pick, naming, costume and sound editors, settings)
// does not replace the editor and is not counted.

export const isOwn = ({foreignProject, replacedByLayer}) => !foreignProject && !replacedByLayer;

export const showingMessage = (told, own) => (told === own ? null : {type: 'showing', own});

// THE ONE ANSWER, readable from anywhere in the editor (away has one writer, the editor): `own` goes on every 'showing', on every
// 'code-area' and on 'editor-ready', so the page never infers it from a message that is not about it (the code area is measured
// forever, also while "המשחקים שלי" covers it). foreignProject is decided only by projectLoaded() below.
let foreign = false;

// THE ONE OWNER of foreignProject (SPEC-editor-base 16: "own: false iff the editor shows something that is not the
// current lesson game"). Every project that reaches the VM goes through projectLoaded() below, from the one
// PROJECT_LOADED listener and from load() in kishufiya.jsx; nothing else sets the flag. Pure rule:
//  - the page's own load() (byPage): the lesson's game, not foreign;
//  - a restore point of the child's own game (restoreOwn): the lesson's game, not foreign;
//  - anything else (a file from the computer, a restore point of another game): foreign.
export const loadIsForeign = ({byPage = false, restoreOwn = false} = {}) => !byPage && restoreOwn !== true;

// "Own" for a restore point, from data that exists: its title is the title the game had when it was saved, and the
// page knows every title this game carried (the platform's, and each rename). PROVISIONAL: a restore point saved
// under a title this session never saw (another game, or the game before this page opened) counts as another game.
const ownTitles = new Set();
export const noteOwnTitle = title => {
    if (typeof title === 'string' && title) ownTitles.add(title);
};
export const forgetOwnTitles = () => ownTitles.clear();
export const restoreIsOwn = restoreTitle => typeof restoreTitle === 'string' && ownTitles.has(restoreTitle);

// A restore point being loaded (tw-restore-point-manager.jsx says so just before vm.loadProject, and says when it failed).
let pendingRestore = null;
export const beginRestoreLoad = restoreTitle => {
    pendingRestore = {own: restoreIsOwn(restoreTitle)};
};
export const cancelRestoreLoad = () => {
    pendingRestore = null;
};

// Called for every loaded project; returns whether it is foreign now.
export const projectLoaded = ({byPage}) => {
    const restore = pendingRestore;
    pendingRestore = null;
    foreign = loadIsForeign({byPage, restoreOwn: Boolean(restore && restore.own)});
    return foreign;
};
export const ownNow = () => isOwn({foreignProject: foreign, replacedByLayer: layerIsOpen()});
// What the editor says when it is up: `own` is in it, so a page that hears it never starts from a guess.
export const editorReadyMessage = caps => ({type: 'editor-ready', runs: true, caps, own: ownNow()});

// The opening's answer carries the editor's word on what it shows too ('engine-welcome' {caps, session, own}), as 'editor-ready' and every 'code-area' do, so a lesson page that loads again
// beside an editor that already shows another game (the editor does not change, so it says nothing more) is told at once; any other answer is left as it is. Same as the kishufonet editor's withOwn.
export const withOwn = (answer, own) => (!answer || answer.type !== 'engine-welcome' || typeof own !== 'boolean' ? answer : {...answer, own});

// Layers that replace the editor, registered while mounted. registerLayer returns the way to unregister.
const layers = new Set();
const layerListeners = new Set();
const changed = () => {
    for (const fn of layerListeners) fn();
};

export const registerLayer = () => {
    const token = {};
    layers.add(token);
    changed();
    return () => {
        layers.delete(token);
        changed();
    };
};

export const layerIsOpen = () => layers.size > 0;

export const onLayersChange = fn => {
    layerListeners.add(fn);
    return () => layerListeners.delete(fn);
};
