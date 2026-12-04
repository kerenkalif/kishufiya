// sprite-ids plan U1b: every sprite and costume carries a stable unique key, minted once, saved, read back unchanged.
//   npm run test:ids
// Runs on the forked scratch-vm (package.json pin). Named tests of the card: editor-never-saves-without-key,
// no-two-same-keys, persisted-id-never-name-shaped, ensure-keys-deterministic, stage-key-reserved, round-trip-keeps-keys.
import VirtualMachine from 'scratch-vm';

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
            target('A', {key: 's_dup', costumes: [costume('x', {key: 'c_dup'}), costume('y', {key: 'c_dup'})]}),
            target('B', {key: 's_dup', costumes: [costume('x', {key: 'c_dup'})]}),
            target('C', {key: 's_dup'})
        ]));
        const s = saved(vm);
        expect(spriteKeys(s).slice(1)).toEqual(['s_dup', 's_dup~2', 's_dup~3']);
        expect(costumeKeys(s).filter(k => k.startsWith('c_dup'))).toEqual(['c_dup', 'c_dup~2', 'c_dup~3']);
    });

    test('a sprite3 whose keys the game already has is reminted, the game keeps its own', async () => {
        const vm = await load(project([stage(), target('Cat', {key: 's_cat', costumes: [costume('c1', {key: 'c_cat'})]})]));
        await vm.addSprite(JSON.stringify(target('Cat2', {key: 's_cat', costumes: [costume('c1', {key: 'c_cat'})]})));
        const s = saved(vm);
        expect(spriteKeys(s)).toEqual(['s_stage', 's_cat', 's_cat~2']);
        expect(new Set(costumeKeys(s)).size).toBe(costumeKeys(s).length);
        expect(s.targets[1].costumes[0].key).toBe('c_cat');
    });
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
        const p = project([stage(), target('A', Object.assign({key: 's_d'}, dupCostume('c_d'))),
            target('B', Object.assign({key: 's_d'}, dupCostume('c_d'))), target('C', Object.assign({key: 's_d'}, dupCostume('c_d')))]);
        p.targets[0].costumes[0].key = 'c_bgd';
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
        expect(s.targets[1].key).toBe('s_stage~2');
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
        const vm = await load(project([stage(), target('A', {key: 's_a'})]));
        vm.renameSprite(vm.runtime.targets[1].id, 'Renamed');
        const s = saved(vm);
        expect(s.targets[1].name).toBe('Renamed');
        expect(s.targets[1].key).toBe('s_a');
    });

    test('only key fields are added to a saved project', async () => {
        const vm = await load(project([stage(), target('A')]));
        const strip = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'key' ? undefined : v)));
        const s = saved(vm);
        for (const t of s.targets) {
            expect(Object.keys(t).filter(k => k === 'key')).toHaveLength(1);
            expect(Object.keys(strip(t)).length).toBe(Object.keys(t).length - 1);
        }
    });
});
