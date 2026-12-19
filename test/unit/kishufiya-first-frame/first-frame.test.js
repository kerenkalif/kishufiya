// The opening player's first frame (bug 2, 19.12): never the default project, the loaded game's first frame drawn, no script run.
//   npm run test:firstframe
import VirtualMachine from 'scratch-vm';
import {
    FRAME_ATTR, FRAME_CSS, FRAME_PENDING, drawFirstFrame, hidesUntilDrawn
} from '../../../src/lib/kishufiya-first-frame.js';

// A game whose green flag changes a variable: if any script ran, the variable moves.
const game = JSON.stringify({
    targets: [{
        isStage: true, name: 'Stage', variables: {v1: ['score', 0]}, lists: {}, broadcasts: {},
        blocks: {
            hat: {opcode: 'event_whenflagclicked', next: 'set', parent: null, inputs: {}, fields: {}, topLevel: true, x: 0, y: 0},
            set: {
                opcode: 'data_setvariableto', next: null, parent: 'hat', topLevel: false,
                inputs: {VALUE: [1, [4, '99']]}, fields: {VARIABLE: ['score', 'v1']}
            }
        },
        comments: {}, currentCostume: 0, costumes: [], sounds: [], volume: 100, layerOrder: 0, tempo: 60
    }],
    monitors: [], extensions: [], meta: {semver: '3.0.0', vm: '0.2.0', agent: 'test'}
});

const makeVm = () => {
    const vm = new VirtualMachine();
    const draws = [];
    // a renderer that does nothing but count draws: any other call is accepted and answers 0
    const noop = () => 0;
    const renderer = new Proxy({draw: () => draws.push(1), getNativeSize: () => [480, 360], on: noop}, {
        get: (target, name) => (name in target ? target[name] : noop)
    });
    vm.attachRenderer(renderer);
    return {vm, draws};
};

const scoreOf = vm => Object.values(vm.runtime.getTargetForStage().variables).find(v => v.name === 'score').value;

test('after load the first frame of the loaded project is drawn and no script ran', async () => {
    const {vm, draws} = makeVm();
    await vm.loadProject(game);
    expect(draws.length).toBe(0); // loading alone draws nothing: the bug
    expect(drawFirstFrame(vm)).toBe(true);
    expect(draws.length).toBe(1);
    expect(vm.runtime.threads.length).toBe(0);
    expect(scoreOf(vm)).toBe(0);
    expect(vm.runtime.currentStepTime).toBeDefined();
    expect(vm.runtime.frameLoop && vm.runtime.frameLoop.running).toBeFalsy();
});

test('drawing the first frame with no renderer says so and does nothing', () => {
    expect(drawFirstFrame({runtime: {}})).toBe(false);
    expect(drawFirstFrame(null)).toBe(false);
});

test('the opening player never shows the default project: hidden until the game is drawn', () => {
    expect(hidesUntilDrawn('?project=%2Fa&nocover', '/a')).toBe(true);
    expect(hidesUntilDrawn('?project=%2Fa', '/a')).toBe(false); // the full player is as it was
    expect(hidesUntilDrawn('?nocover', null)).toBe(false); // nothing to load: the default project is all there is
    expect(FRAME_CSS).toContain(`[${FRAME_ATTR}="${FRAME_PENDING}"]`);
    expect(FRAME_CSS).toContain('visibility: hidden');
});
