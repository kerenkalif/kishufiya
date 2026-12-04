// sprite-ids plan U1b: every sprite and costume carries a stable unique key, minted once, saved, read back unchanged.
//   npm run test:ids
// Runs on the forked scratch-vm (package.json pin). Named tests of the card: editor-never-saves-without-key,
// no-two-same-keys, persisted-id-never-name-shaped, ensure-keys-deterministic, stage-key-reserved, round-trip-keeps-keys.
import VirtualMachine from 'scratch-vm';
import {ensureKeys} from 'scratch-vm/src/util/ids';
import {spriteFileOfLibraryItem} from '../../../src/lib/kishufiya-library-item';

const costume = (name, extra) => Object.assign({
    name, bitmapResolution: 1, dataFormat: 'svg', assetId: 'a'.repeat(32), md5ext: `${'a'.repeat(32)}.svg`,
    rotationCenterX: 5, rotationCenterY: 5
}, extra);
const target = (name, extra) => Object.assign({
    isStage: false, name, variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [costume('c1')], sounds: [], volume: 100, layerOrder: 1,
    visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
}, extra);
const stage = extra => target('Stage', Object.assign({
    isStage: true, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null,
    costumes: [costume('bg')]
}, extra));
const project = targets => ({
    targets, monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
});

const load = async p => {
    const vm = new VirtualMachine();
    await vm.loadProject(JSON.stringify(p));
    return vm;
};
const saved = vm => JSON.parse(vm.toJSON());
const spriteKeys = s => s.targets.map(t => t.key);
const costumeKeys = s => [].concat(...s.targets.map(t => t.costumes.map(c => c.key)));

describe('editor-never-saves-without-key', () => {
    test('an old file with no keys loads and saves with a key on every target and costume', async () => {
        const vm = await load(project([stage(), target('Cat', {costumes: [costume('a'), costume('b')]}), target('Dog')]));
        const s = saved(vm);
        for (const t of s.targets) {
            expect(typeof t.key).toBe('string');
            expect(t.key).not.toBe('');
            for (const c of t.costumes) expect(typeof c.key === 'string' && c.key !== '').toBe(true);
        }
        expect(new Set(spriteKeys(s)).size).toBe(3);
        expect(new Set(costumeKeys(s)).size).toBe(4);
    });

    test('an empty new project saves with keys', async () => {
        const vm = new VirtualMachine();
        await vm.loadProject(JSON.stringify(project([stage()])));
        for (const t of saved(vm).targets) expect(t.key).toBeTruthy();
    });

    test('a sprite3 imported into a game gets keys', async () => {
        const vm = await load(project([stage(), target('Cat')]));
        await vm.addSprite(JSON.stringify(target('Dog')));
        const s = saved(vm);
        expect(s.targets).toHaveLength(3);
        for (const t of s.targets) expect(t.key).toBeTruthy();
    });
});

describe('no-two-same-keys', () => {
    test('a file that already collides is fixed: later ones become <key>~2, ~3 by target order', async () => {
        const vm = await load(project([
            stage(),
            target('A', {key: 's_0000000000000001', costumes: [costume('x', {key: 'c_0000000000000102'}), costume('y', {key: 'c_0000000000000102'})]}),
            target('B', {key: 's_0000000000000001', costumes: [costume('x', {key: 'c_0000000000000102'})]}),
            target('C', {key: 's_0000000000000001'})
        ]));
        const s = saved(vm);
        expect(spriteKeys(s).slice(1)).toEqual(['s_0000000000000001', 's_0000000000000001~2', 's_0000000000000001~3']);
        expect(costumeKeys(s).filter(k => k.startsWith('c_0000000000000102'))).toEqual(['c_0000000000000102', 'c_0000000000000102~2', 'c_0000000000000102~3']);
    });

    test('a sprite3 whose keys the game already has gets fresh keys, never <key>~2 (live import)', async () => {
        const vm = await load(project([stage(), target('Cat', {key: 's_0000000000000003', costumes: [costume('c1', {key: 'c_0000000000000104'})]})]));
        const file = JSON.stringify(target('Cat2', {key: 's_0000000000000003', costumes: [costume('c1', {key: 'c_0000000000000104'})]}));
        await vm.addSprite(file);
        const s = saved(vm);
        expect(spriteKeys(s)[0]).toBe('s_stage');
        expect(spriteKeys(s)[1]).toBe('s_0000000000000003');
        expect(spriteKeys(s)[2]).toMatch(/^s_[0-9a-f]{16}$/);
        expect(new Set(costumeKeys(s)).size).toBe(costumeKeys(s).length);
        expect(s.targets[1].costumes[0].key).toBe('c_0000000000000104');
        // delete it and import the same file again: a new key, not the same one back
        const first = spriteKeys(s)[2];
        vm.runtime.disposeTarget(vm.runtime.targets[2]);
        vm.runtime.targets = vm.runtime.targets.filter(t => t.getName() !== 'Cat2');
        await vm.addSprite(file);
        const again = spriteKeys(saved(vm))[2];
        expect(again).toMatch(/^s_[0-9a-f]{16}$/);
        expect(again).not.toBe(first);
    });
});

describe('library-item-key-is-never-a-sprite-key', () => {
    // A library item carries key = its library id (platform library.ts). Two defences: the editor strips it
    // (spriteFileOfLibraryItem), and the VM keeps only a key of its own shape.
    const item = () => Object.assign(target('Dragon'), {key: '0b2a4d0e-8f3c-4a43-9a0e-4d3c1b2a0f11', costumes: [costume('d1', {key: 'lib-costume-id'})]});

    test('the editor sends the item without its key', () => {
        const file = JSON.parse(spriteFileOfLibraryItem(item()));
        expect(file.key).toBeUndefined();
        expect(file.costumes[0].key).toBeUndefined();
        expect(file.name).toBe('Dragon');
    });

    test('the VM refuses a library id even when it is sent: add, delete, add again gives three different keys', async () => {
        const vm = await load(project([stage()]));
        const keys = [];
        for (let i = 0; i < 3; i++) {
            await vm.addSprite(JSON.stringify(item()));
            const t = vm.runtime.targets[vm.runtime.targets.length - 1];
            keys.push(t.sprite.key);
            expect(t.sprite.key).toMatch(/^s_[0-9a-f]{16}$/);
            expect(t.sprite.costumes[0].key).toMatch(/^c_[0-9a-f]{16}$/);
            vm.runtime.disposeTarget(t);
            vm.runtime.targets = vm.runtime.targets.filter(x => x !== t);
        }
        expect(new Set(keys).size).toBe(3);
    });
});

describe('dedup-rule-agrees', () => {
    // The shared cases (also run by the platform's withKeys, U3a). Here against the fork's ensureKeys.
    const cases = require('../../fixtures/sprite-ids/dedup-cases.json');
    const shape = new RegExp(cases.shape);
    const mk = key => ({isStage: false, sprite: {key, costumes: []}});
    for (const c of cases.cases) {
        test(c.name, () => {
            const incoming = c.incoming.map(k => mk(k === null ? undefined : k));
            const runtime = {targets: c.game.map(mk)};
            ensureKeys(incoming, runtime, c.whole);
            const got = incoming.map(t => t.sprite.key);
            got.forEach((k, i) => {
                if (c.expected[i] === '<new>') {
                    expect(k).toMatch(shape);
                    expect(c.game).not.toContain(k);
                } else {
                    expect(k).toBe(c.expected[i]);
                }
            });
            expect(new Set(got.concat(c.game)).size).toBe(got.length + c.game.length);
        });
    }
});

describe('persisted-id-never-name-shaped', () => {
    test('minted keys are s_/c_ plus 16 hex, equal to no name in the game', async () => {
        const names = ['Sprite1', 'Cat', 'c1', 'bg'];
        const vm = await load(project([stage(), target('Sprite1'), target('Cat')]));
        const s = saved(vm);
        for (const t of s.targets.slice(1)) expect(t.key).toMatch(/^s_[0-9a-f]{16}$/);
        for (const t of s.targets.slice(1)) for (const c of t.costumes) expect(c.key).toMatch(/^c_[0-9a-f]{16}$/);
        for (const k of spriteKeys(s).slice(1).concat(costumeKeys(s))) expect(names).not.toContain(k);
    });
});

describe('ensure-keys-deterministic', () => {
    test('the same colliding file loaded twice gives the same keys', async () => {
        const dupCostume = k => ({costumes: [costume('x', {key: k})]});
        const p = project([stage(), target('A', Object.assign({key: 's_0000000000000005'}, dupCostume('c_0000000000000106'))),
            target('B', Object.assign({key: 's_0000000000000005'}, dupCostume('c_0000000000000106'))), target('C', Object.assign({key: 's_0000000000000005'}, dupCostume('c_0000000000000106')))]);
        p.targets[0].costumes[0].key = 'c_0000000000000107';
        const a = saved(await load(p));
        const b = saved(await load(p));
        expect(spriteKeys(a)).toEqual(spriteKeys(b));
        expect(costumeKeys(a)).toEqual(costumeKeys(b));
    });
});

describe('stage-key-reserved', () => {
    test('the stage always has s_stage', async () => {
        const s = saved(await load(project([stage(), target('A')])));
        expect(s.targets[0].key).toBe('s_stage');
        const s2 = saved(await load(project([stage({key: 'something-else'}), target('A')])));
        expect(s2.targets[0].key).toBe('s_stage');
    });

    test('a sprite carrying the reserved key is reminted', async () => {
        const s = saved(await load(project([stage(), target('A', {key: 's_stage'})])));
        expect(s.targets[1].key).toMatch(/^s_[0-9a-f]{16}$/);
    });
});

describe('round-trip-keeps-keys', () => {
    test('load -> save -> load -> save keeps every key', async () => {
        const first = saved(await load(project([stage(), target('A', {costumes: [costume('a'), costume('b')]}), target('B')])));
        const second = saved(await load(first));
        expect(spriteKeys(second)).toEqual(spriteKeys(first));
        expect(costumeKeys(second)).toEqual(costumeKeys(first));
    });

    test('a rename never changes a key', async () => {
        const vm = await load(project([stage(), target('A', {key: 's_0000000000000008'})]));
        vm.renameSprite(vm.runtime.targets[1].id, 'Renamed');
        const s = saved(vm);
        expect(s.targets[1].name).toBe('Renamed');
        expect(s.targets[1].key).toBe('s_0000000000000008');
    });

    test('only key fields are added to a saved project: every other field is what the file had', async () => {
        // The field list a saved target and costume have is the unmodified VM's (pinned 371839de, recorded here);
        // the fork adds `key` and nothing else, and no value of the input changes.
        const TARGET_FIELDS = ['blocks', 'broadcasts', 'comments', 'costumes', 'currentCostume', 'direction', 'draggable',
            'isStage', 'lists', 'name', 'rotationStyle', 'size', 'sounds', 'variables', 'visible', 'volume', 'x', 'y'];
        const COSTUME_FIELDS = ['assetId', 'bitmapResolution', 'dataFormat', 'md5ext', 'name', 'rotationCenterX', 'rotationCenterY'];
        const input = project([stage(), target('A', {costumes: [costume('a'), costume('b')]})]);
        const s = saved(await load(input));
        const withoutKey = o => {
            const copy = Object.assign({}, o);
            delete copy.key;
            return Object.keys(copy).sort();
        };
        expect(s.targets[1].key).toBeTruthy();
        expect(withoutKey(s.targets[1])).toEqual(TARGET_FIELDS);
        for (const t of s.targets) for (const c of t.costumes) expect(withoutKey(c)).toEqual(COSTUME_FIELDS);
        for (const [i, t] of s.targets.entries()) {
            for (const k of TARGET_FIELDS.filter(f => !['costumes', 'blocks'].includes(f) && f in input.targets[i] && f in t)) {
                expect(t[k]).toEqual(input.targets[i][k]);
            }
            t.costumes.forEach((c, j) => {
                for (const k of COSTUME_FIELDS) expect(c[k]).toEqual(input.targets[i].costumes[j][k]);
            });
        }
    });
});
