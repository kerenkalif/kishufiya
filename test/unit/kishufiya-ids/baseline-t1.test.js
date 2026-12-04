// sprite-ids plan U1a/U1b, test T1: a project with a `key` on a target and on a costume.
//   npm run test:ids
// U1a documented the PINNED UNMODIFIED VM (371839de) dropping the keys. Since U1b the VM is our fork
// (sprite-ids branch): the keys survive load and save, and the same file still loads with no error.
import VirtualMachine from 'scratch-vm';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>';
const costume = extra => Object.assign({
    name: 'c1', bitmapResolution: 1, dataFormat: 'svg', assetId: 'a'.repeat(32), md5ext: `${'a'.repeat(32)}.svg`,
    rotationCenterX: 5, rotationCenterY: 5
}, extra);
const target = extra => Object.assign({
    isStage: false, name: 'Sprite1', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes: [costume({key: 'c_0000000000000101'})], sounds: [], volume: 100, layerOrder: 1,
    visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'
}, extra);
const project = () => ({
    targets: [
        target({isStage: true, name: 'Stage', layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on',
            textToSpeechLanguage: null, costumes: [costume({name: 'bg', key: 'c_0000000000000102'})], key: 's_stage'}),
        target({key: 's_0000000000000003'})
    ],
    monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
});

const loaded = async () => {
    const vm = new VirtualMachine();
    // No storage is attached: the costume assets are not fetched, which is all this baseline needs.
    await vm.loadProject(JSON.stringify(project()));
    return vm;
};

describe('T1: the fork keeps keys', () => {
    test('a project with keys on targets and costumes loads without an error', async () => {
        const vm = await loaded();
        expect(vm.runtime.targets.map(t => t.getName())).toEqual(['Stage', 'Sprite1']);
    });

    test('and serializes with the same keys on every target and costume', async () => {
        const vm = await loaded();
        const saved = JSON.parse(vm.toJSON());
        expect(saved.targets).toHaveLength(2);
        expect(saved.targets.map(t => t.key)).toEqual(['s_stage', 's_0000000000000003']);
        expect(saved.targets.map(t => t.costumes[0].key)).toEqual(['c_0000000000000102', 'c_0000000000000101']);
    });
});
