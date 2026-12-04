// sprite-ids plan U1a, test T1: the baseline of the PINNED, UNMODIFIED scratch-vm.
//   npm run test:ids
// A project with a `key` on a target and on a costume loads without an error and serializes with the keys dropped.
// This documents why the VM must change (sprite-ids plan section 2). When the fork starts keeping keys (U1b) this
// file is the one that changes: it then asserts the keys survive.
import VirtualMachine from 'scratch-vm';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>';
const costume = extra => Object.assign({
    name: 'c1', bitmapResolution: 1, dataFormat: 'svg', assetId: 'a'.repeat(32), md5ext: `${'a'.repeat(32)}.svg`,
    rotationCenterX: 5, rotationCenterY: 5
}, extra);
const target = extra => Object.assign({
    isStage: false, name: 'Sprite1', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [costume({key: 'c_costume1'})], sounds: [], volume: 100, layerOrder: 1,
    visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
}, extra);
const project = () => ({
    targets: [
        target({isStage: true, name: 'Stage', layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on',
            textToSpeechLanguage: null, costumes: [costume({name: 'bg', key: 'c_bg'})], key: 's_stage'}),
        target({key: 's_sprite1'})
    ],
    monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
});

const loaded = async () => {
    const vm = new VirtualMachine();
    // No storage is attached: the costume assets are not fetched, which is all this baseline needs.
    await vm.loadProject(JSON.stringify(project()));
    return vm;
};

describe('T1: unmodified pinned VM drops keys', () => {
    test('a project with keys on targets and costumes loads without an error', async () => {
        const vm = await loaded();
        expect(vm.runtime.targets.map(t => t.getName())).toEqual(['Stage', 'Sprite1']);
    });

    test('and serializes with no key on any target or costume', async () => {
        const vm = await loaded();
        const saved = JSON.parse(vm.toJSON());
        expect(saved.targets).toHaveLength(2);
        for (const t of saved.targets) {
            expect(Object.keys(t)).not.toContain('key');
            for (const c of t.costumes) expect(Object.keys(c)).not.toContain('key');
        }
    });
});
