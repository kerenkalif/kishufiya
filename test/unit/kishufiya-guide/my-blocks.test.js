// My Blocks, the editor's side (my-blocks.js, targets.js; my-blocks plan 2.2, cards D1): the "make a block" window told to the
// page, and the resolvers of its targets on a stand-in workspace (no DOM: a stand-in document, as look-targets does).
//   npx jest test/unit/kishufiya-guide/my-blocks
import {
    MY_BLOCKS_CAPS, blockDialogNow, blockDialogToTell, blockPartRect, partsOf, procOf, protoArgBlock, withMyBlocksCap
} from '../../../src/components/kishufiya-guide/my-blocks.js';
import {resolve} from '../../../src/components/kishufiya-guide/targets.js';

const rect = (left, top, width = 40, height = 20) => ({left, top, width, height, right: left + width, bottom: top + height});
const svg = box => ({getBoundingClientRect: () => box});

// The window's declaration "הסבר %s וגם %b" (the probe's block): label, value part, label, boolean part
const argument = (type, name, box) => ({type, getFieldValue: () => name, getSvgRoot: () => svg(box)});
const label = (text, box) => ({connection: null, fieldRow: [{getText: () => text, getSvgRoot: () => svg(box)}]});
const slot = filler => ({connection: {targetBlock: () => filler}, fieldRow: []});
const declaration = (warp = false) => ({
    type: 'procedures_declaration',
    getWarp: () => warp,
    inputList: [
        label('הסבר', rect(570, 224)),
        slot(argument('argument_editor_string_number', 'טקסט', rect(510, 224))),
        label('וגם', rect(465, 224)),
        slot(argument('argument_editor_boolean', 'תנאי', rect(412, 224)))
    ]
});
const scratchBlocks = (...blocks) => ({
    Workspace: {WorkspaceDB_: {a: {isFlyout: true, getAllBlocks: () => []}, b: {isFlyout: false, getAllBlocks: () => blocks}}}
});

describe('the block-dialog message', () => {
    test('block-dialog event lists parts and warp', () => {
        const now = blockDialogNow(scratchBlocks(declaration(true)), true);
        expect(now).toEqual({
            open: true,
            parts: [{label: 'הסבר'}, {input: 'value', name: 'טקסט'}, {label: 'וגם'}, {input: 'boolean', name: 'תנאי'}],
            warp: true
        });
        expect(blockDialogToTell(null, now).message).toEqual({type: 'block-dialog', open: true, parts: now.parts, warp: true});
    });
    test('unreadable dialog sends empty parts', () => {
        const broken = {type: 'procedures_declaration', get inputList() {
            throw new Error('not drawn yet');
        }};
        const now = blockDialogNow(scratchBlocks(broken), true);
        expect(now).toMatchObject({open: true, parts: [], warp: false});
        expect(blockDialogToTell(null, now).message).toEqual({type: 'block-dialog', open: true, parts: [], warp: false});
        // no workspace of the window at all: the same, and no throw
        expect(blockDialogNow({Workspace: {WorkspaceDB_: {}}}, true)).toMatchObject({open: true, parts: []});
        expect(blockDialogNow(undefined, true)).toMatchObject({open: true, parts: []});
    });
    test('a closed window is said once, after an open one; the page starts with it closed', () => {
        const open = blockDialogNow(scratchBlocks(declaration()), true);
        const closed = blockDialogNow(scratchBlocks(), false);
        expect(blockDialogToTell(null, closed)).toEqual({last: null, message: null});
        const told = blockDialogToTell(null, open);
        expect(blockDialogToTell(told.last, open).message).toBeNull();
        const shut = blockDialogToTell(told.last, closed);
        expect(shut.message).toEqual({type: 'block-dialog', open: false, parts: [], warp: false});
        expect(blockDialogToTell(shut.last, closed).message).toBeNull();
    });
    test('a change of a part or of the box is told again', () => {
        const one = blockDialogNow(scratchBlocks(declaration(false)), true);
        const two = blockDialogNow(scratchBlocks(declaration(true)), true);
        expect(blockDialogToTell(blockDialogToTell(null, one).last, two).message).toMatchObject({warp: true});
    });
    test('parts carry no id and no default: only label, kind and name', () => {
        for (const part of blockDialogNow(scratchBlocks(declaration()), true).parts) {
            expect(Object.keys(part).sort()).toEqual('label' in part ? ['label'] : ['input', 'name']);
        }
    });
    test('the cap my-blocks is added to the welcome, once', () => {
        const welcome = {type: 'engine-welcome', caps: ['session']};
        expect(withMyBlocksCap(welcome).caps).toEqual(['session', ...MY_BLOCKS_CAPS]);
        expect(withMyBlocksCap(withMyBlocksCap(welcome)).caps).toEqual(['session', 'my-blocks']);
        expect(withMyBlocksCap({type: 'located'})).toEqual({type: 'located'});
    });
});

describe('blockPart resolver', () => {
    beforeEach(() => {
        global.window = {ScratchBlocks: scratchBlocks(declaration())};
        global.document = {querySelector: () => null, activeElement: null};
    });
    test('the nth part of the open window: its box and its text, in the order of the prototype', () => {
        expect(resolve({blockPart: 0}, null)).toMatchObject({via: 'ui', rect: {left: 570}, value: 'הסבר'});
        expect(resolve({blockPart: 1}, null)).toMatchObject({rect: {left: 510}, value: 'טקסט'});
        expect(resolve({blockPart: 3}, null)).toMatchObject({rect: {left: 412}, value: 'תנאי'});
    });
    test('no such part, or no window: missing', () => {
        expect(resolve({blockPart: 4}, null)).toEqual({missing: 'ui'});
        global.window = {ScratchBlocks: scratchBlocks()};
        expect(resolve({blockPart: 0}, null)).toEqual({missing: 'ui'});
        expect(blockPartRect(undefined, 0)).toBeNull();
    });
    test('a part that is not drawn has no box', () => {
        const hidden = declaration();
        hidden.inputList[0].fieldRow[0].getSvgRoot = () => svg(rect(0, 0, 0, 0));
        expect(partsOf(hidden)).toHaveLength(4);
        expect(blockPartRect(scratchBlocks(hidden), 0)).toBeNull();
    });
});

// A stand-in document that knows the data-guide selector and the category class
const documentWith = guides => ({
    querySelector: selector => {
        const g = /^\[data-guide="([^"]+)"\]$/.exec(selector);
        if (g) return guides[g[1]] ? svg(guides[g[1]]) : null;
        const c = /^\.scratchCategoryId-(\w+)$/.exec(selector);
        return c && guides[`category-${c[1]}`] ? svg(guides[`category-${c[1]}`]) : null;
    },
    activeElement: null
});

describe('the window buttons', () => {
    test.each(['block-add-value', 'block-add-boolean', 'block-add-label', 'block-warp', 'block-ok', 'block-cancel'])('%s resolves by its own mark while the window is open', name => {
        global.window = {ScratchBlocks: {getMainWorkspace: () => ({})}};
        global.document = documentWith({[name]: rect(100, 200, 30, 10)});
        expect(resolve({ui: name}, null)).toMatchObject({via: 'ui', rect: {left: 100, top: 200}});
        global.document = documentWith({});
        expect(resolve({ui: name}, null)).toEqual({missing: 'ui'});
    });
});

// A palette with a "make a block" button (callback CREATE_PROCEDURE) and two blocks of the same kind with other proccodes
const palette = ({button = true, blocks = []} = {}) => {
    const create = () => {};
    const flyoutBox = rect(0, 100, 200, 600);
    const buttonOf = {callback_: create, svgGroup_: svg(rect(10, 300, 100, 30))};
    const ws = {
        getFlyout: () => ({
            scrollTarget: null,
            svgGroup_: svg(flyoutBox),
            buttons_: button ? [buttonOf] : [],
            getWorkspace: () => ({getTopBlocks: () => blocks, getMetrics: () => ({contentHeight: 900, viewHeight: 600}), scrollY: 0, scale: 0.5})
        }),
        getButtonCallback: key => (key === 'CREATE_PROCEDURE' ? create : null),
        getToolbox: () => ({getSelectedItem: () => ({id_: 'myBlocks'})}),
        getParentSvg: () => svg(rect(0, 100, 600, 600)),
        getAllBlocks: () => []
    };
    global.window = {ScratchBlocks: {getMainWorkspace: () => ws}, innerHeight: 900};
    return ws;
};

describe('make-block resolver', () => {
    test('the palette button, found by its callback', () => {
        palette();
        global.document = documentWith({});
        expect(resolve({ui: 'make-block'}, null)).toMatchObject({via: 'ui', rect: {left: 10, top: 300}});
    });
    test('out of the palette view, or no such button: the category myBlocks', () => {
        palette({button: false});
        global.document = documentWith({'category-myBlocks': rect(5, 5)});
        expect(resolve({ui: 'make-block'}, null)).toMatchObject({via: 'category', category: 'myBlocks', way: {kind: 'category', name: 'myBlocks'}});
        global.document = documentWith({});
        expect(resolve({ui: 'make-block'}, null)).toEqual({missing: 'ui'});
    });
});

const call = (proccode, box) => ({
    type: 'procedures_call', getProcCode: () => proccode, getSvgRoot: () => svg(box), nextConnection: {}, previousConnection: {}
});

describe('proc: palette block with a proccode', () => {
    test('of two call blocks, the one whose proccode matches', () => {
        palette({blocks: [call('חכה לצעד', rect(10, 400, 100, 30)), call('הסבר %s וגם %b', rect(10, 450, 100, 30))]});
        global.document = documentWith({});
        expect(resolve({block: 'procedures_call', in: 'palette', proc: 'הסבר %s וגם %b'}, null)).toMatchObject({via: 'block', rect: {top: 450}});
        expect(resolve({block: 'procedures_call', in: 'palette', proc: 'חכה לצעד'}, null)).toMatchObject({rect: {top: 400}});
    });
    test('a proccode that is not in the palette: its category, never another block', () => {
        palette({blocks: [call('חכה לצעד', rect(10, 400, 100, 30))]});
        global.document = documentWith({'category-myBlocks': rect(5, 5)});
        expect(resolve({block: 'procedures_call', in: 'palette', proc: 'אחר'}, null)).toMatchObject({via: 'category', category: 'myBlocks'});
    });
});

// The code area: two define hats with different proccodes, and one with the same proccode as the first (the same name twice is possible)
const prototype = (proccode, ...args) => ({
    type: 'procedures_prototype',
    getProcCode: () => proccode,
    inputList: [{connection: null}, ...args.map(box => ({connection: {targetBlock: () => ({type: 'argument_reporter_string_number', getSvgRoot: () => svg(box)})}}))]
});
const hat = (proccode, top, ...args) => {
    const proto = prototype(proccode, ...args);
    const body = {type: 'looks_say', id: `say-${top}`, isShadow: () => false, getRootBlock: () => me, getSvgRoot: () => svg(rect(300, top + 30)), svgPath_: svg(rect(300, top + 30))};
    const me = {
        type: 'procedures_definition',
        id: `hat-${proccode}-${top}`,
        isShadow: () => false,
        getRootBlock: () => me,
        getInput: name => (name === 'custom_block' ? {connection: {targetBlock: () => proto}} : null),
        getSvgRoot: () => svg(rect(300, top)),
        svgPath_: svg(rect(300, top)),
        body
    };
    return me;
};
const codeWith = (...blocks) => {
    const ws = {
        getAllBlocks: () => blocks,
        getBlockById: id => blocks.find(b => b.id === id) || null,
        getFlyout: () => ({getWorkspace: () => ({getTopBlocks: () => []}), svgGroup_: svg(rect(0, 0, 100, 100))}),
        getParentSvg: () => svg(rect(0, 0, 800, 800)),
        getMetrics: () => ({viewHeight: 800, viewWidth: 800, contentHeight: 800, contentWidth: 800}),
        scale: 1,
        RTL: true
    };
    global.window = {ScratchBlocks: {getMainWorkspace: () => ws}, innerHeight: 900};
    global.document = documentWith({});
    return ws;
};

describe('protoArg resolver', () => {
    test('the nth input of the prototype under the define hat of that proccode', () => {
        codeWith(hat('חכה לצעד', 10), hat('הסבר %s וגם %b', 100, rect(350, 100), rect(400, 100)));
        expect(resolve({protoArg: 1, proc: 'הסבר %s וגם %b'}, null)).toMatchObject({via: 'block', rect: {left: 350}});
        expect(resolve({protoArg: 2, proc: 'הסבר %s וגם %b'}, null)).toMatchObject({rect: {left: 400}});
    });
    test('an input that does not exist, or a proccode with no hat: not in the code', () => {
        codeWith(hat('הסבר %s', 100, rect(350, 100)));
        expect(resolve({protoArg: 2, proc: 'הסבר %s'}, null)).toEqual({missing: 'not-in-code'});
        expect(resolve({protoArg: 1, proc: 'אחר'}, null)).toEqual({missing: 'not-in-code'});
    });
    test('two hats with the same proccode: the first answers, nothing throws', () => {
        codeWith(hat('הסבר %s', 100, rect(350, 100)), hat('הסבר %s', 400, rect(350, 400)));
        expect(resolve({protoArg: 1, proc: 'הסבר %s'}, null)).toMatchObject({rect: {top: 100}});
    });
    test('an input of a hat out of the code area view: offscreen', () => {
        codeWith(hat('הסבר %s', 100, rect(0, 0, 0, 0)));
        expect(resolve({protoArg: 1, proc: 'הסבר %s'}, null)).toMatchObject({offscreen: true});
    });
    test('procOf reads a call, a prototype and a hat through its prototype; any other block has none', () => {
        const h = hat('הסבר %s', 100);
        expect(procOf(h)).toBe('הסבר %s');
        expect(procOf(call('x %b', rect(0, 0)))).toBe('x %b');
        expect(procOf({type: 'looks_say'})).toBeNull();
        expect(protoArgBlock({getAllBlocks: () => [h]}, 'הסבר %s', 1)).toBeNull();
    });
});

describe('proc with a define hat in the code', () => {
    test('top procedures_definition + proc: the script under the hat of that proccode', () => {
        const first = hat('הסבר %s', 100);
        const second = hat('חכה לצעד', 300);
        codeWith(first, second, first.body, second.body);
        expect(resolve({block: 'looks_say', in: 'code', top: 'procedures_definition', proc: 'הסבר %s'}, null)).toMatchObject({via: 'block', block: first.body});
        expect(resolve({block: 'procedures_definition', in: 'code', proc: 'חכה לצעד'}, null)).toMatchObject({via: 'block', block: second});
    });
});
