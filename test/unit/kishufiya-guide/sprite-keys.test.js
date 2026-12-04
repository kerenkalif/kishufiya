// sprite-ids plan U2: the guide protocol carries the sprite and costume keys.
//   npm run test:guide  (or: npx jest test/unit/kishufiya-guide/sprite-keys)
// Named tests: every-event-that-names-a-sprite-carries-a-key, editor-ready-says-ids, no-ids-no-keys-compat.
// The table below is the list of every event of guide.js's protocol comment that names a sprite or a costume; a test reads
// that comment and fails when an event it describes with a sprite is not in the table.
import fs from 'fs';
import path from 'path';
import {attachGuide, handleGuide, tellCostumePicked} from '../../../src/components/kishufiya-guide/guide.js';
import {costumePickedMessage} from '../../../src/components/kishufiya-guide/costume-pick.js';
import {scriptRan, pickedMessage} from '../../../src/components/kishufiya-guide/detect.js';
import {watchPicks} from '../../../src/components/kishufiya-guide/picks.js';
import {codeChangeMessages, spriteClickedMessage, foundMessage} from '../../../src/components/kishufiya-guide/sprite-events.js';
import {makeEditingTeller} from '../../../src/components/kishufiya-guide/sprite-thumb.js';
import {EDITOR_SAYS_IDS, spriteRef} from '../../../src/lib/kishufiya-sprite-ref.js';
import {editorReadyMessage} from '../../../src/lib/kishufiya-showing.js';

jest.mock('../../../src/components/kishufiya-guide/guide.css', () => new Proxy({}, {get: (o, name) => String(name)}));

// ---- a stand-in document, as script-ring-draw.test.js has it ----
const element = () => {
    const classes = new Set();
    const el = {
        style: {}, children: [], textContent: '', offsetWidth: 0, offsetHeight: 0,
        classList: {add: n => classes.add(n), remove: n => classes.delete(n), contains: n => classes.has(n), toggle: (n, on) => (on ? classes.add(n) : classes.delete(n))},
        setAttribute: () => {}, removeAttribute: () => {}, hasAttribute: () => false, getAttribute: () => null,
        appendChild: child => { el.children.push(child); return child; }, append: () => {}, remove: () => {},
        addEventListener: () => {}, getBoundingClientRect: () => ({left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0}),
        querySelector: () => null, querySelectorAll: () => []
    };
    return el;
};

// ---- sprites as scratch-vm has them: a sprite with a key, a target on it, a costume with a key ----
const KEYS = {dragon: 's_aaaaaaaaaaaaaaaa', dragonCostume: 'c_1111111111111111', dragonCostume2: 'c_2222222222222222', stage: 's_stage', bg: 'c_3333333333333333', cat: 's_bbbbbbbbbbbbbbbb'};
const costume = (name, key) => ({name, key});
const target = (name, key, costumes, extra = {}) => {
    const t = {id: `rt-${name}`, isStage: false, isOriginal: true, currentCostume: 0, sprite: {name, key, costumes}, getName: () => name,
        blocks: {_blocks: {}}, ...extra};
    return t;
};
const dragon = () => target('Dragon', KEYS.dragon, [costume('a', KEYS.dragonCostume), costume('b', KEYS.dragonCostume2)]);
const cat = () => target('Cat', KEYS.cat, [costume('c', 'c_4444444444444444')]);
const stage = () => target('Stage', KEYS.stage, [costume('bg', KEYS.bg)], {isStage: true});
const REF = {name: 'Dragon', key: KEYS.dragon};

// ---- the guide itself, on a fake vm ----
const told = [];
const handlers = {};
const mouse = {_activateClickHats: () => []};
const vmTargets = [dragon(), cat()];
const vm = {
    editingTarget: vmTargets[0],
    on: (name, fn) => { handlers[name] = fn; },
    addCostume: () => Promise.resolve(),
    runtime: {on: () => {}, startHats: () => [], ioDevices: {mouse}, targets: vmTargets, getTargetForStage: () => null, getTargetById: () => ({isStage: false})},
};

beforeAll(() => {
    jest.useFakeTimers();
    global.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 16);
    global.MutationObserver = class {
        observe () {}
    };
    global.window = {innerWidth: 1280, innerHeight: 720, addEventListener: () => {}};
    global.document = {body: element(), createElement: () => element(), querySelector: () => null, querySelectorAll: () => [], activeElement: null};
    attachGuide(vm, msg => told.push(msg));
});
afterAll(() => {
    handleGuide({type: 'guide-clear'});
    jest.advanceTimersByTime(200);
    jest.useRealTimers();
});

const addBlocks = (t, opcodes) => {
    t.blocks._blocks = {};
    opcodes.forEach((opcode, i) => { t.blocks._blocks[`b${i}`] = {opcode, shadow: false}; });
};

// the events of the guide's own code, driven through attachGuide
// the events of the guide's own code, driven through attachGuide. `ask`: the page's engine-hello says ids: true (or not)
let round = 0;
const driveGuide = ask => {
    told.length = 0;
    handleGuide({type: 'engine-hello', ...(ask ? {ids: true} : {})});
    told.length = 0;
    round++;
    handlers.workspaceUpdate(); // editing: a sprite opened
    jest.advanceTimersByTime(10);
    // code-changed + block-added + block-removed: each round swaps the one block, so a change is told every time
    addBlocks(vmTargets[0], [round % 2 ? 'motion_movesteps' : 'looks_say']);
    handlers.PROJECT_CHANGED();
    jest.advanceTimersByTime(200);
    addBlocks(vmTargets[0], [round % 2 ? 'looks_say' : 'motion_movesteps']);
    handlers.PROJECT_CHANGED();
    jest.advanceTimersByTime(200);
    mouse._activateClickHats(vmTargets[1]); // sprite-clicked
    vmTargets.forEach(t => { t.blocks._blocks.flag = {opcode: 'event_whenflagclicked', shadow: false}; });
    handleGuide({type: 'find', id: 7, opcode: 'event_whenflagclicked'}); // found
    tellCostumePicked(dragon(), 1);
    vm.addCostume('x.svg', {name: 'new', key: 'c_5555555555555555'}, 't');
    const first = type => told.find(m => m.type === type);
    return {
        editing: first('editing'), codeChanged: first('code-changed'), added: first('block-added'), removed: first('block-removed'),
        clicked: first('sprite-clicked'), found: first('found'), costumePicked: first('costume-picked'), libraryPick: first('library-pick')
    };
};

// ---- the table: every event of the protocol that names a sprite or a costume -> its shape, with ids and without ----
// each row: how to build it, what it is with ids, what it was before (the name alone).
const libraryPick = ids => {
    const sent = [];
    const v = {runtime: {getTargetById: () => ({isStage: false})}, editingTarget: {isStage: false}, addCostume: () => Promise.resolve(), addSprite: () => Promise.resolve()};
    watchPicks(v, m => sent.push(m), null, null, ids);
    v.addCostume('x.svg', {name: 'new', key: 'c_5555555555555555'}, 't');
    return sent[0];
};
const changes = ids => codeChangeMessages({target: dragon(), before: {motion_movesteps: 1}, now: {looks_say: 1}, ids});
const table = {
    'editing': {
        build: ids => { const sent = []; makeEditingTeller(m => sent.push(m), () => Promise.resolve(null), ids)(dragon()); return sent[0]; },
        keyed: {type: 'editing', sprite: REF},
        plain: {type: 'editing', sprite: 'Dragon'}
    },
    'costume-picked': {
        build: ids => costumePickedMessage(dragon(), 1, ids),
        keyed: {type: 'costume-picked', sprite: REF, editingKey: KEYS.dragon, costume: {name: 'b', key: KEYS.dragonCostume2}, index: 1},
        plain: {type: 'costume-picked', sprite: 'Dragon', editingKey: 'rt-Dragon', costume: 'b', index: 1}
    },
    'library-pick': {
        build: libraryPick,
        keyed: {type: 'library-pick', kind: 'costume', source: 'library', name: 'new', asset: 'x', costumeKey: 'c_5555555555555555'},
        plain: {type: 'library-pick', kind: 'costume', source: 'library', name: 'new', asset: 'x'}
    },
    'block-added': {
        build: ids => changes(ids).find(m => m.type === 'block-added'), keyed: {type: 'block-added', opcode: 'looks_say', sprite: REF},
        plain: {type: 'block-added', opcode: 'looks_say', sprite: 'Dragon'}
    },
    'block-removed': {
        build: ids => changes(ids).find(m => m.type === 'block-removed'), keyed: {type: 'block-removed', opcode: 'motion_movesteps', sprite: REF},
        plain: {type: 'block-removed', opcode: 'motion_movesteps', sprite: 'Dragon'}
    },
    'code-changed': {
        build: ids => changes(ids)[0], keyed: {type: 'code-changed', sprite: REF}, plain: {type: 'code-changed', sprite: 'Dragon'}
    },
    'picked': {
        build: ids => pickedMessage({block: {type: 'looks_say', id: 'b1'}, target: dragon(), inside: [], top: 'event_whenflagclicked', ids}),
        keyed: {type: 'picked', opcode: 'looks_say', blockId: 'b1', sprite: REF, inside: [], top: 'event_whenflagclicked'},
        plain: {type: 'picked', opcode: 'looks_say', blockId: 'b1', sprite: 'Dragon', inside: [], top: 'event_whenflagclicked'}
    },
    'script-ran': {
        build: ids => scriptRan({hat: 'event_whenbroadcastreceived', threads: [{target: dragon()}, {target: {...dragon(), isOriginal: false}}, {target: cat()}],
            before: 'a', after: 'a', done: true, blocks: true, sender: {target: cat()}, ids}),
        keyed: {type: 'script-ran', hat: 'event_whenbroadcastreceived', blocks: true, sprites: [REF, {name: 'Cat', key: KEYS.cat}], changed: false, done: true,
            from: [{name: 'Cat', key: KEYS.cat}]},
        plain: {type: 'script-ran', hat: 'event_whenbroadcastreceived', blocks: true, sprites: ['Dragon', 'Cat'], changed: false, done: true, from: ['Cat']}
    },
    'sprite-clicked': {
        build: ids => spriteClickedMessage(cat(), ids), keyed: {type: 'sprite-clicked', sprite: {name: 'Cat', key: KEYS.cat}},
        plain: {type: 'sprite-clicked', sprite: 'Cat'}
    },
    'found': {
        build: ids => foundMessage(7, [dragon(), cat()], ids),
        keyed: {type: 'found', id: 7, sprites: [{name: 'Dragon', key: KEYS.dragon}, {name: 'Cat', key: KEYS.cat}]},
        plain: {type: 'found', id: 7, sprites: ['Dragon', 'Cat']}
    }
};
// matches ignoring the fields a stand-in cannot fix (asset md5, session, ...)
const matches = (got, want) => expect(got).toMatchObject(want);

describe('every-event-that-names-a-sprite-carries-a-key', () => {
    test('the editor says ids, so every event is built with them', () => {
        expect(EDITOR_SAYS_IDS).toBe(true);
    });
    test.each(Object.keys(table))('%s names its sprite as {name, key}', type => {
        const row = table[type];
        const got = row.build(true);
        expect(got).toBeDefined();
        matches(got, row.keyed);
    });
    test('the stage is {name: Stage, key: s_stage}', () => {
        expect(spriteRef(stage(), true)).toEqual({name: 'Stage', key: 's_stage'});
        matches(costumePickedMessage(stage(), 0, true) || {sprite: null}, {sprite: null}); // the shown backdrop says nothing
        const two = stage();
        two.sprite.costumes.push(costume('bg2', 'c_6666666666666666'));
        matches(costumePickedMessage(two, 1, true), {sprite: {name: 'Stage', key: 's_stage'}, costume: {name: 'bg2', key: 'c_6666666666666666'}, editingKey: 's_stage'});
    });
    test('a clone and its sprite are one reference, and a rename moves the name, never the key', () => {
        const t = dragon();
        const clone = {...t, isOriginal: false};
        expect(spriteRef(clone, true)).toEqual(spriteRef(t, true));
        t.sprite.name = 'Rex';
        t.getName = () => 'Rex';
        expect(spriteRef(t, true)).toEqual({name: 'Rex', key: KEYS.dragon});
    });
    test('the protocol comment of guide.js: every event it describes with a sprite is in the table', () => {
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        const described = new Set();
        for (const line of source.split(/\r?\n/)) {
            const m = /^\/\/\s+([a-z-]+(?: \/ [a-z-]+)*) \{([^}]*)/.exec(line);
            if (m && /\bsprites?\b/.test(m[2])) m[1].split(' / ').forEach(t => described.add(t));
        }
        // the events named in the comment that carry a sprite
        expect([...described].sort()).toEqual(expect.arrayContaining(['block-added', 'block-removed', 'code-changed', 'picked', 'script-ran', 'editing', 'costume-picked', 'sprite-clicked', 'found']));
        for (const type of described) expect(Object.keys(table)).toContain(type);
        // and library-pick, which names its sprite by `name` and says the keys it already has
        expect(source).toMatch(/library-pick \{kind, source, name, spriteKey\?, costumeKey\?/);
    });
});

describe('editor-ready-says-ids', () => {
    test('editor-ready carries ids: true, beside runs', () => {
        const ready = editorReadyMessage(['x']);
        expect(ready.ids).toBe(true);
        expect(ready.runs).toBe(true);
    });
});

describe('no-ids-no-keys-compat', () => {
    test.each(Object.keys(table).filter(t => table[t].plain))('%s built without ids is the old shape, with no key in it', type => {
        const row = table[type];
        const got = row.build(false);
        matches(got, row.plain);
        expect(JSON.stringify(got)).not.toMatch(/"key"|"(sprite|costume)Key"|[sc]_[0-9a-f]{16}/);
        // and it differs from the one with ids: ids are what adds the key
        expect(got).not.toEqual(row.build(true));
    });
    test('costume-picked without ids keeps editingKey as the target id and the stage as "Stage"', () => {
        const two = stage();
        two.sprite.costumes.push(costume('bg2', 'c_6666666666666666'));
        expect(costumePickedMessage(two, 1)).toMatchObject({sprite: 'Stage', editingKey: 'rt-Stage', costume: 'bg2'});
    });
    test('a sprite with no key is told by its name even with ids (the page falls back to the name, never a made-up key)', () => {
        const t = dragon();
        t.sprite.key = null;
        expect(spriteRef(t, true)).toBe('Dragon');
    });
});

describe('the guide itself, on a fake vm, tells the keys to a page that asked (attachGuide)', () => {
    test('editing, code-changed, block-added, block-removed, sprite-clicked, found, costume-picked and library-pick come out of guide.js with {name, key}', () => {
        const got = driveGuide(true);
        matches(got.editing, {type: 'editing', sprite: REF});
        matches(got.codeChanged, {type: 'code-changed', sprite: REF});
        matches(got.added, {type: 'block-added', sprite: REF});
        matches(got.removed, {type: 'block-removed', sprite: REF});
        matches(got.clicked, {type: 'sprite-clicked', sprite: {name: 'Cat', key: KEYS.cat}});
        matches(got.found, {type: 'found', id: 7, sprites: [REF, {name: 'Cat', key: KEYS.cat}]});
        matches(got.costumePicked, {type: 'costume-picked', sprite: REF, editingKey: KEYS.dragon, costume: {name: 'b', key: KEYS.dragonCostume2}});
        matches(got.libraryPick, {type: 'library-pick', costumeKey: 'c_5555555555555555'});
    });
});

describe('no-ask-old-shapes', () => {
    const json = JSON.stringify;
    test('a page that does not ask gets the old events, byte for byte, from guide.js', () => {
        const got = driveGuide(false);
        expect(json(got.editing)).toBe('{"type":"editing","sprite":"Dragon"}');
        expect(json(got.codeChanged)).toBe('{"type":"code-changed","sprite":"Dragon"}');
        expect(json(got.added)).toMatch(/^\{"type":"block-added","opcode":"[a-z_]+","sprite":"Dragon"\}$/);
        expect(json(got.removed)).toMatch(/^\{"type":"block-removed","opcode":"[a-z_]+","sprite":"Dragon"\}$/);
        expect(json(got.clicked)).toBe('{"type":"sprite-clicked","sprite":"Cat"}');
        expect(json(got.found)).toBe('{"type":"found","id":7,"sprites":["Dragon","Cat"]}');
        expect(json(got.costumePicked)).toBe('{"type":"costume-picked","sprite":"Dragon","editingKey":"rt-Dragon","costume":"b","index":1}');
        expect(json(got.libraryPick)).toBe('{"type":"library-pick","kind":"costume","source":"library","name":"new","asset":"x"}');
    });
    test('a later hello that does not ask takes the keys away again', () => {
        driveGuide(true);
        expect(json(driveGuide(false).editing)).toBe('{"type":"editing","sprite":"Dragon"}');
    });
    test('picked and script-ran are built in guide.js only through the ask: no use of the capability constant but the gate', () => {
        const source = fs.readFileSync(path.join(__dirname, '../../../src/components/kishufiya-guide/guide.js'), 'utf8');
        const uses = source.split(/\r?\n/).filter(l => /EDITOR_SAYS_IDS/.test(l) && !/^\/\//.test(l));
        expect(uses).toHaveLength(2); // the import and the gate (idsNow)
        expect(source).toMatch(/const idsNow = \(\) => EDITOR_SAYS_IDS && state\.ids;/);
        expect(source).toMatch(/pickedMessage\(\{[^}]*ids: idsNow\(\)\}\)/);
        expect(source).toMatch(/sender, ids: idsNow\(\)\}/);
    });
});
