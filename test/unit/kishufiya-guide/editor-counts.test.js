// editor-counts.js: the editor tells the platform how many times it resized the code area and serialized the game in a
// window, as one message and only when something happened (platform bug #112).
//   npx jest test/unit/kishufiya-guide/editor-counts
import {count, takeCounts, watchCounts, COUNT_WINDOW} from '../../../src/components/kishufiya-guide/editor-counts.js';

describe('editor-counts', () => {
    test('nothing counted: no message', () => {
        expect(takeCounts()).toBeNull();
    });
    test('counts are one message with the window, and start again after it', () => {
        count('reserves');
        count('resizes');
        count('resizes');
        count('resizeFailures');
        count('projectJsons');
        count('projectSends');
        count('workspaceUpdates');
        count('nothing-of-ours');
        expect(takeCounts()).toEqual({
            type: 'editor-counts', windowMs: COUNT_WINDOW, reserves: 1, resizes: 2, resizeFailures: 1,
            projectJsons: 1, projectSends: 1, workspaceUpdates: 1
        });
        expect(takeCounts()).toBeNull();
    });
    test('the timer sends only a non-zero window, once per start', () => {
        const sent = [];
        const ticks = [];
        watchCounts(msg => sent.push(msg), fn => ticks.push(fn));
        watchCounts(msg => sent.push(msg), fn => ticks.push(fn));
        expect(ticks).toHaveLength(1);
        ticks[0]();
        expect(sent).toEqual([]);
        count('resizes');
        ticks[0]();
        expect(sent.map(m => [m.type, m.resizes])).toEqual([['editor-counts', 1]]);
    });
});
