// The editing sprite's costume change makes the editor say the project (costume-watch.js).
//   npx jest test/unit/kishufiya-guide/costume-watch.test.js
import {watchCostume, COSTUME_SEND_MS} from '../../../src/components/kishufiya-guide/costume-watch.js';

const setup = () => {
    jest.useFakeTimers();
    const handlers = [];
    const target = {id: 't1', currentCostume: 0};
    const vm = {runtime: {threads: []}, editingTarget: target, on: (e, h) => handlers.push(h), off: () => {}};
    const sent = [];
    // the sender reads the game at the time it fires, like sendProject's vm.toJSON
    watchCostume(vm, () => sent.push(target.currentCostume), {ms: COSTUME_SEND_MS, setTimer: setTimeout});
    const update = () => handlers.forEach(h => h());
    update(); // first sight of the sprite: nothing
    return {target, vm, sent, update};
};

describe('costume-watch', () => {
    test('changes while a script runs ask for nothing; the same change when stopped asks once', () => {
        const {target, vm, sent, update} = setup();
        vm.runtime.threads.push({});
        for (let i = 1; i <= 6; i++) {
            target.currentCostume = i;
            update();
            jest.advanceTimersByTime(COSTUME_SEND_MS);
        }
        expect(sent).toEqual([]);
        vm.runtime.threads.length = 0;
        target.currentCostume = 9;
        update();
        jest.advanceTimersByTime(COSTUME_SEND_MS);
        expect(sent).toEqual([9]);
    });
    afterEach(() => jest.useRealTimers());
    test('a tile click: the project is sent after the debounce with the new costume', () => {
        const {target, sent, update} = setup();
        target.currentCostume = 2;
        update();
        expect(sent).toEqual([]);
        jest.advanceTimersByTime(COSTUME_SEND_MS);
        expect(sent).toEqual([2]);
    });
    test('a block switching the costume 5 times quickly: one project, the last costume', () => {
        const {target, sent, update} = setup();
        for (let i = 1; i <= 5; i++) {
            target.currentCostume = i;
            update();
            jest.advanceTimersByTime(20);
        }
        jest.advanceTimersByTime(COSTUME_SEND_MS);
        expect(sent).toEqual([5]);
    });
    test('nothing changed, or another sprite opened: nothing sent', () => {
        const {vm, sent, update} = setup();
        update();
        update();
        vm.editingTarget = {id: 't2', currentCostume: 3};
        update();
        jest.advanceTimersByTime(COSTUME_SEND_MS * 3);
        expect(sent).toEqual([]);
    });
    test('a change after the window is a second project', () => {
        const {target, sent, update} = setup();
        target.currentCostume = 1;
        update();
        jest.advanceTimersByTime(COSTUME_SEND_MS);
        target.currentCostume = 2;
        update();
        jest.advanceTimersByTime(COSTUME_SEND_MS);
        expect(sent).toEqual([1, 2]);
    });
});
