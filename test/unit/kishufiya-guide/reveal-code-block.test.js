// guide-reveal for a block in the CODE area (targets.js revealTarget): the code area is scrolled to it with the workspace's centerOnBlock,
// the same call the guide's own scroll to a block uses; a block of another sprite is not revealed (the editor does not switch sprite).
// dreidel-luck s-0z4cuv: operator_divide in the code, the old revealTarget did nothing and the base gave up. Stand-in workspace and document.
//   npx jest test/unit/kishufiya-guide/reveal-code-block
import {revealTarget} from '../../../src/components/kishufiya-guide/targets.js';

const block = (id, type) => ({id, type, isShadow: () => false, getRootBlock: () => block});
const setup = blocks => {
    const centred = [];
    const ws = {
        centerOnBlock: id => centred.push(id),
        getBlockById: id => blocks.find(b => b.id === id) || null,
        getAllBlocks: () => blocks
    };
    global.window = {ScratchBlocks: {getMainWorkspace: () => ws}, innerHeight: 900};
    global.document = {querySelector: () => null, querySelectorAll: () => [], activeElement: null};
    return centred;
};
const vmOpen = name => ({editingTarget: {getName: () => name}, runtime: {}});

describe('guide-reveal of a block in the code', () => {
    test('a block by type is centred in the code area and the answer is true', () => {
        const centred = setup([block('a', 'motion_movesteps'), block('b', 'operator_divide')]);
        expect(revealTarget({block: 'operator_divide'}, null, true)).toBe(true);
        expect(centred).toEqual(['b']);
    });
    test('a block by id is centred', () => {
        const centred = setup([block('a', 'motion_movesteps'), block('b', 'operator_divide')]);
        expect(revealTarget({blockId: 'a'}, null, true)).toBe(true);
        expect(centred).toEqual(['a']);
    });
    test('a bare draw never scrolls the code: false, nothing scrolled (SPEC-editor-base 3.2.1)', () => {
        const centred = setup([block('b', 'operator_divide')]);
        expect(revealTarget({block: 'operator_divide'}, null)).toBe(false);
        expect(revealTarget({block: 'operator_divide'}, null, false)).toBe(false);
        expect(centred).toEqual([]);
    });
    test('no such block in the code: false, nothing scrolled', () => {
        const centred = setup([block('a', 'motion_movesteps')]);
        expect(revealTarget({block: 'operator_divide'}, null, true)).toBe(false);
        expect(centred).toEqual([]);
    });
    test('a block of another sprite: false, the sprite is not switched and nothing scrolled', () => {
        const centred = setup([block('b', 'operator_divide')]);
        const tile = {textContent: 'Other', closest: () => null};
        global.document.querySelectorAll = () => [tile];
        expect(revealTarget({block: 'operator_divide', sprite: 'Other'}, vmOpen('Dreidel'), true)).toBe(false);
        expect(centred).toEqual([]);
    });
    test('a block of the open sprite named by sprite is centred', () => {
        const centred = setup([block('b', 'operator_divide')]);
        expect(revealTarget({block: 'operator_divide', sprite: 'Dreidel'}, vmOpen('Dreidel'), true)).toBe(true);
        expect(centred).toEqual(['b']);
    });
});
