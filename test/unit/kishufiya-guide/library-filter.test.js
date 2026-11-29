// The sprite window of a step that asks for a sprite of the child's choice shows only what fits (platform sprite-need.ts libraryFilterOf).
import {filterSprites, libraryFiltered, setLibraryFilter} from '../../../src/components/kishufiya-guide/library-filter.js';

const sprite = (name, description, assets) => ({name, description, costumes: assets.map(assetId => ({assetId}))});
const ITEMS = [
    sprite('צפרדע', 'Frog', ['a1', 'a2']),
    sprite('עטלף', 'Bat', ['b1', 'b2', 'b3']),
    sprite('כדור', 'Ball', ['c1']),
    sprite('כוכב', 'Star', ['d1'])
];
const names = list => list.map(item => item.description);

describe('library-filter', () => {
    afterEach(() => setLibraryFilter({clear: true}));

    test('nothing asked: every sprite, the very same list', () => {
        expect(libraryFiltered()).toBe(false);
        expect(filterSprites(ITEMS)).toBe(ITEMS);
    });

    test('a list: by the Hebrew name, the English one or any picture', () => {
        setLibraryFilter({kind: 'sprite', names: ['צפרדע', ' BAT '], assets: ['d1']});
        expect(libraryFiltered()).toBe(true);
        expect(names(filterSprites(ITEMS))).toEqual(['Frog', 'Bat', 'Star']);
    });

    test('costumes: at least that many', () => {
        setLibraryFilter({kind: 'sprite', minCostumes: 2});
        expect(names(filterSprites(ITEMS))).toEqual(['Frog', 'Bat']);
    });

    test('a divider stays, and a filter that fits nothing shows all (an empty window is no choice)', () => {
        setLibraryFilter({kind: 'sprite', names: ['frog']});
        expect(filterSprites([ITEMS[0], '---', ITEMS[2]])).toEqual([ITEMS[0], '---']);
        setLibraryFilter({kind: 'sprite', names: ['nothing like it']});
        expect(filterSprites(ITEMS)).toBe(ITEMS);
    });

    test('clear, an empty ask and another kind put the window back', () => {
        setLibraryFilter({kind: 'sprite', minCostumes: 2});
        setLibraryFilter({clear: true});
        expect(libraryFiltered()).toBe(false);
        setLibraryFilter({kind: 'sprite', minCostumes: 2});
        setLibraryFilter({kind: 'sprite'});
        expect(libraryFiltered()).toBe(false);
        setLibraryFilter({kind: 'sprite', minCostumes: 2});
        setLibraryFilter({kind: 'backdrop', names: ['x']});
        expect(libraryFiltered()).toBe(false);
    });
});
