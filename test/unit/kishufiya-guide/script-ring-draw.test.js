// The guide draws a whole script's ring alone (platform point-help, 2026-11-08): no arrow, no words, never the louder ring; the
// ring follows the script as the code scrolls and zooms, and goes with guide-clear like any ring - while a block's ring keeps its
// arrow. guide.js itself, with a stand-in document, workspace and VM (Node has no DOM and jsdom is not a dependency) and jest's
// fake timers for its frame loop.
//   npx jest test/unit/kishufiya-guide/script-ring-draw
import {attachGuide, handleGuide} from '../../../src/components/kishufiya-guide/guide.js';
import {VIEW_IDLE_MS} from '../../../src/components/kishufiya-guide/detect.js';
import {bringIntoView} from '../../../src/components/kishufiya-guide/reveal.js';

// What the page says to draw (`draw`, draw-mark.js; platform drawOrder): the guide of an action rings red - with an arrow at a block, none
// at a whole script -, the soft mark of a window's words is purple and rings the way red, a located ask and a quiet one draw nothing.
const RED = '#e53935';
const NOTHING = {style: 'none', colour: null, arrow: false};
const ONLY_THE_WAY = {style: 'ring', colour: RED, arrow: false};
// expectation-changed: K5-5b, Keren 05.12 "א": the arrow comes from draw
const RING_AT_BLOCK = {at: {style: 'ring', colour: RED, arrow: true, grow: null}, way: ONLY_THE_WAY};
const RING_AT_BLOCK_NO_ARROW = {at: {style: 'ring', colour: RED, arrow: false, grow: null}, way: ONLY_THE_WAY};
const RING_AT_SCRIPT = {at: {style: 'ring', colour: RED, arrow: false}, way: ONLY_THE_WAY};
const SOFT = {at: {style: 'soft', colour: '#6a1b9a', arrow: false}, way: ONLY_THE_WAY};
const LOCATED = {at: NOTHING, way: NOTHING};
const QUIET = {at: NOTHING, way: NOTHING};

// the one mechanism that scrolls a list or a menu (reveal.js), counted: a bare draw never calls it for the code
jest.mock('../../../src/components/kishufiya-guide/reveal.js', () => {
    const actual = jest.requireActual('../../../src/components/kishufiya-guide/reveal.js');
    return {...actual, bringIntoView: jest.fn(actual.bringIntoView)};
});

// the CSS module's class names as themselves, to find the guide's parts by them
jest.mock('../../../src/components/kishufiya-guide/guide.css', () => ({
    layer: 'layer', veil: 'veil', note: 'note', ring: 'ring', flash: 'flash', bubble: 'bubble', text: 'text', arrow: 'arrow',
    pointer: 'pointer', ghost: 'ghost', louder: 'louder', soft: 'soft', point: 'point', flashing: 'flashing',
    picking: 'picking', frozen: 'frozen'
}));

// ---- a stand-in document: the elements the guide makes, their classes and styles ----
const made = [];
const element = () => {
    const classes = new Set();
    const attributes = new Map();
    const el = {
        // the mark's colour is set as CSS variables on the ring (guide.js setSoftColour)
        style: {setProperty(name, value) { this[name] = value; }, removeProperty(name) { delete this[name]; }},
        children: [],
        textContent: '',
        offsetWidth: 0,
        offsetHeight: 0,
        classList: {
            add: name => classes.add(name),
            remove: name => classes.delete(name),
            contains: name => classes.has(name),
            toggle: (name, on) => {
                const want = typeof on === 'undefined' ? !classes.has(name) : Boolean(on);
                if (want) classes.add(name);
                else classes.delete(name);
                return want;
            }
        },
        setAttribute: (name, value) => attributes.set(name, String(value)),
        getAttribute: name => (attributes.has(name) ? attributes.get(name) : null),
        removeAttribute: name => attributes.delete(name),
        hasAttribute: name => attributes.has(name),
        appendChild: child => {
            el.children.push(child);
            return child;
        }
    };
    Object.defineProperty(el, 'className', {
        get: () => [...classes].join(' '),
        set: value => {
            classes.clear();
            String(value).split(' ')
                .filter(Boolean)
                .forEach(name => classes.add(name));
        }
    });
    Object.defineProperty(el, 'lastChild', {get: () => el.children[el.children.length - 1]});
    made.push(el);
    return el;
};
const part = name => made.find(el => el.className.split(' ')[0] === name);
const showing = name => part(name).style.display === 'block';
const ringBox = () => {
    const ring = part('ring');
    if (ring.style.display !== 'block') return null;
    const px = value => parseInt(value, 10);
    return {left: px(ring.style.left), top: px(ring.style.top), width: px(ring.style.width), height: px(ring.style.height)};
};

// ---- a stand-in workspace: one script (a hat, a "turn", a "say"), drawn where the code is scrolled (dy) and zoomed (zoom) ----
let dy = 0;
let zoom = 1;
let drawn = true; // false: out of the code area's view, scratch-blocks does not draw it
const at = (left, top, right, bottom) => () => {
    if (!drawn) return {left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0};
    const r = {left: left * zoom, top: (top + dy) * zoom, right: right * zoom, bottom: (bottom + dy) * zoom};
    return {...r, width: r.right - r.left, height: r.bottom - r.top};
};
const blocks = {};
const block = (id, row, group) => {
    blocks[id] = {
        id,
        isShadow: () => false,
        svgPath_: {getBoundingClientRect: row},
        getSvgRoot: () => ({getBoundingClientRect: group}),
        getRootBlock: () => blocks.hat
    };
};
block('hat', at(300, 100, 460, 140), at(300, 100, 560, 292));
block('turn', at(316, 172, 560, 212), at(316, 172, 560, 212));
block('say', at(300, 252, 420, 292), at(300, 252, 420, 292));
// a script of any size and place, for the cut to the code area (null: the one drawn above)
let scriptAt = null;
const drawnScript = blocks.hat.getSvgRoot;
blocks.hat.getSvgRoot = () => (scriptAt ? {getBoundingClientRect: () => scriptAt} : drawnScript());
const rect = (left, top, right, bottom) => ({left, top, right, bottom, width: right - left, height: bottom - top});
const centred = [];
let onCentre = () => {};
const ws = {
    RTL: true,
    scale: 0.675,
    scrollX: 0,
    // the view moves when the scene does (a scroll of the code): what the guide's idle clock reads
    get scrollY () {
        return dy + (scriptAt ? scriptAt.top : 0);
    },
    getBlockById: id => blocks[id] || null,
    getParentSvg: () => ({getBoundingClientRect: () => ({left: 0, top: 0, right: 900, bottom: 700, width: 900, height: 700})}),
    getFlyout: () => null,
    getToolbox: () => null,
    centerOnBlock: id => {
        centred.push(id);
        onCentre();
    }
};
const vm = {
    editingTarget: {getName: () => 'Cat'},
    on: () => {},
    runtime: {on: () => {}, startHats: () => [], ioDevices: {}, getTargetForStage: () => null}
};
const told = [];
const lastAt = () => told.filter(msg => msg.type === 'guide-at').pop();
const SCRIPT = {blockId: 'turn', in: 'code', sprite: 'Cat', script: true};

beforeAll(() => {
    jest.useFakeTimers();
    // the guide's frame loop, on the fake clock
    global.requestAnimationFrame = callback => setTimeout(() => callback(Date.now()), 16);
    global.MutationObserver = class {
        observe () {}
    };
    global.window = {innerWidth: 1280, innerHeight: 720, addEventListener: () => {}, ScratchBlocks: {getMainWorkspace: () => ws}};
    global.document = {
        body: element(),
        createElement: () => element(),
        querySelector: () => null,
        querySelectorAll: () => [],
        activeElement: null
    };
    attachGuide(vm, msg => told.push(msg));
});

afterAll(() => {
    handleGuide({type: 'guide-clear'});
    jest.advanceTimersByTime(200);
    jest.useRealTimers();
});

beforeEach(() => {
    dy = 0;
    zoom = 1;
    drawn = true;
    scriptAt = null;
    centred.length = 0;
    onCentre = () => {};
    bringIntoView.mockClear();
});

describe('the ring around a whole script', () => {
    test('around all of the script, with no arrow and no words - even when words are sent', () => {
        handleGuide({type: 'guide', id: 1, target: SCRIPT, draw: RING_AT_SCRIPT, text: 'words for a bubble'});
        jest.advanceTimersByTime(50);
        // the script's box, 4px out on every side as a block's ring is
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
        expect(part('ring').getAttribute('data-open')).toBeNull(); // all of it in view: nothing cut
        expect(part('ring').getAttribute('data-edge')).toBeNull();
        expect(showing('pointer')).toBe(false);
        expect(showing('bubble')).toBe(false);
        expect(lastAt()).toMatchObject({
            id: 1,
            rect: {left: 300, top: 100, width: 260, height: 192},
            via: 'script',
            arrow: null
        });
    });
    test('not pressed for long: still no arrow, and never the louder ring', () => {
        jest.advanceTimersByTime(12000);
        expect(part('ring').classList.contains('louder')).toBe(false);
        expect(showing('pointer')).toBe(false);
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
    });
    test('it follows the script as the code scrolls and zooms', () => {
        dy = -40;
        jest.advanceTimersByTime(150);
        expect(ringBox()).toEqual({left: 296, top: 56, width: 268, height: 200});
        expect(lastAt().rect).toEqual({left: 300, top: 60, width: 260, height: 192});
        dy = 0;
        zoom = 0.5;
        jest.advanceTimersByTime(150);
        expect(ringBox()).toEqual({left: 146, top: 46, width: 138, height: 104});
        expect(lastAt().rect).toEqual({left: 150, top: 50, width: 130, height: 96});
        expect(centred).toEqual([]); // in view all along: nothing scrolled
    });
    test('guide-clear takes it away, as any ring', () => {
        handleGuide({type: 'guide-clear'});
        jest.advanceTimersByTime(50);
        expect(part('ring').style.display).toBe('none');
        expect(lastAt().rect).toBeNull();
    });
});

describe('a block\'s ring is as before', () => {
    test('a block of the same script without script: true - its own row, and the arrow beside the script', () => {
        handleGuide({type: 'guide', id: 2, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        expect(ringBox()).toEqual({left: 312, top: 168, width: 252, height: 48});
        expect(showing('pointer')).toBe(true);
        expect(lastAt()).toMatchObject({id: 2, via: 'block', arrow: 'left'});
        // expectation-changed: K5-5b, Keren 05.12 "א": the arrow comes from draw (louder from the mark's louderAfterMs)
        // expectation-changed: #140, Keren 30.12: the ring stays the same however long the child waits (no louder ring)
        jest.advanceTimersByTime(5000);
        expect(part('ring').classList.contains('louder')).toBe(false);
    });
    test('a ring stays the same at any time', () => {
        handleGuide({type: 'guide', id: 4, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        const first = {box: ringBox(), classes: part('ring').className, shadow: part('ring').style.boxShadow, scale: part('ring').style.scale};
        for (const ms of [4000, 10000, 60000]) {
            jest.advanceTimersByTime(ms);
            expect({box: ringBox(), classes: part('ring').className, shadow: part('ring').style.boxShadow, scale: part('ring').style.scale}).toEqual(first);
        }
        expect(part('ring').classList.contains('louder')).toBe(false);
    });
    test('...and a script after it: the arrow and the louder ring are gone at once', () => {
        handleGuide({type: 'guide', id: 3, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(50);
        expect(showing('pointer')).toBe(false);
        expect(part('ring').classList.contains('louder')).toBe(false);
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
        expect(lastAt()).toMatchObject({id: 3, via: 'script', arrow: null});
    });
    test('draw says arrow: false - the ring stays, the arrow is neither drawn nor told; arrow: true: drawn; a pointer field is not read', () => {
        // expectation-changed: K5-5b, Keren 05.12 "א": the arrow comes from draw
        handleGuide({type: 'guide', id: 5, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK_NO_ARROW});
        jest.advanceTimersByTime(50);
        expect(showing('pointer')).toBe(false);
        expect(ringBox()).toEqual({left: 312, top: 168, width: 252, height: 48});
        expect(lastAt()).toMatchObject({id: 5, via: 'block', arrow: null});
        handleGuide({type: 'guide', id: 6, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        expect(showing('pointer')).toBe(true);
        expect(lastAt()).toMatchObject({id: 6, arrow: 'left'});
        // the old field changes nothing, either way
        handleGuide({type: 'guide', id: 7, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK, pointer: false});
        jest.advanceTimersByTime(50);
        expect(showing('pointer')).toBe(true);
        handleGuide({type: 'guide', id: 8, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK_NO_ARROW, pointer: true});
        jest.advanceTimersByTime(50);
        expect(showing('pointer')).toBe(false);
    });
});

describe('a script out of the code area\'s view: the code scrolls as for a block', () => {
    test('not drawn: the code scrolls to its top block once, then it is ringed', () => {
        drawn = false;
        onCentre = () => {
            drawn = true;
        };
        handleGuide({type: 'guide', id: 4, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(50);
        expect(centred).toEqual(['hat']);
        expect(part('ring').style.display).toBe('none');
        jest.advanceTimersByTime(150);
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
        expect(showing('pointer')).toBe(false);
    });
});

// the code area is 0..900 across and 0..700 down (the stand-in workspace's SVG, no palette beside it)
describe('cut to the code area: never over the tabs, the palette or off the screen', () => {
    test('taller than the view: scrolled to once, then ringed where it is seen - open at the top and the bottom', () => {
        scriptAt = rect(300, 500, 560, 1700); // its hat low in the view: little of it seen
        onCentre = () => {
            scriptAt = rect(300, -200, 560, 1000); // centred: its middle in view
        };
        handleGuide({type: 'guide', id: 5, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(50);
        expect(centred).toEqual(['hat']);
        jest.advanceTimersByTime(1000);
        expect(centred).toEqual(['hat']); // once only, as for a block
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 700});
        expect(part('ring').getAttribute('data-open')).toBe('top bottom');
        expect(showing('pointer')).toBe(false);
        // told: the part seen (the whole script's box is no longer said: the platform asks it as a place of its own, #109)
        expect(lastAt()).toMatchObject({
            id: 5,
            rect: {left: 300, top: 0, width: 260, height: 700},
            via: 'script',
            arrow: null
        });
    });
    test('going on past the bottom only: open there alone', () => {
        scriptAt = rect(300, 500, 560, 900);
        handleGuide({type: 'guide', id: 6, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(ringBox()).toEqual({left: 296, top: 496, width: 268, height: 204});
        expect(part('ring').getAttribute('data-open')).toBe('bottom');
        expect(lastAt().rect).toEqual({left: 300, top: 500, width: 260, height: 200});
    });
    test('going on under the palette\'s side: cut at the code area\'s edge, open there', () => {
        scriptAt = rect(700, 100, 1000, 300);
        handleGuide({type: 'guide', id: 7, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(ringBox()).toEqual({left: 696, top: 96, width: 204, height: 208});
        expect(part('ring').getAttribute('data-open')).toBe('right');
    });
    test('only its 4px past the edge: the ring stops at the edge, closed - the script ends in view, no scroll', () => {
        scriptAt = rect(300, 2, 560, 200);
        handleGuide({type: 'guide', id: 8, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(centred).toEqual([]);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 204});
        expect(part('ring').getAttribute('data-open')).toBeNull();
        // ...on the area's edge all the same: its pulse kept inside there, off the tabs (guide.css data-edge)
        expect(part('ring').getAttribute('data-edge')).toBe('top');
    });
    test('nothing of it in the code area after the scroll: no ring, and told missing as out of view', () => {
        scriptAt = rect(950, 100, 1100, 300);
        handleGuide({type: 'guide', id: 9, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(900);
        expect(centred).toEqual(['hat']);
        expect(part('ring').style.display).toBe('none');
        expect(lastAt().rect).toBeNull();
        expect(told.filter(msg => msg.type === 'guide-missing' && msg.id === 9)).toEqual([
            {type: 'guide-missing', id: 9, target: SCRIPT, reason: 'offscreen', by: null}
        ]);
    });
    test('a block\'s ring after a cut script: no open side left on it', () => {
        scriptAt = rect(300, -200, 560, 1000);
        handleGuide({type: 'guide', id: 10, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(part('ring').getAttribute('data-open')).toBe('top bottom');
        expect(part('ring').getAttribute('data-edge')).toBe('top bottom');
        handleGuide({type: 'guide', id: 11, target: {blockId: 'turn', in: 'code', sprite: 'Cat'}, draw: RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        expect(part('ring').getAttribute('data-open')).toBeNull();
        expect(part('ring').getAttribute('data-edge')).toBeNull();
        expect(ringBox()).toEqual({left: 312, top: 168, width: 252, height: 48});
        expect(showing('pointer')).toBe(true);
        handleGuide({type: 'guide-clear'});
        jest.advanceTimersByTime(50);
        expect(part('ring').getAttribute('data-open')).toBeNull();
        expect(part('ring').getAttribute('data-edge')).toBeNull();
    });
    test('past every side (taller and wider than the view): its sides drawn at the area\'s edge, open at the top and the ' +
        'bottom - open all round, no line was drawn while guide-at told it seen (review 2026-11-08)', () => {
        scriptAt = rect(-100, -200, 1000, 1000);
        handleGuide({type: 'guide', id: 12, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(ringBox()).toEqual({left: 0, top: 0, width: 900, height: 700});
        expect(part('ring').getAttribute('data-open')).toBe('top bottom');
        // its drawn sides on the edge too: the pulse kept off the palette and the stage's side
        expect(part('ring').getAttribute('data-edge')).toBe('top bottom left right');
        expect(lastAt()).toMatchObject({id: 12, rect: {left: 0, top: 0, width: 900, height: 700}, via: 'script', arrow: null});
    });
});

// The cut was the red ring's alone (review 2026-11-08): a soft mark went round the whole script, over the tabs and the
// palette, and every other marking told the whole script as seen - quiet too, with all of it under the palette.
describe('every marking tells, and marks, only the part seen', () => {
    test('the soft mark (locate and highlight, a why window\'s): cut there as the red ring is, open where it goes on', () => {
        scriptAt = rect(300, -200, 560, 1000);
        handleGuide({type: 'guide', id: 30, target: SCRIPT, draw: SOFT});
        jest.advanceTimersByTime(250);
        expect(part('ring').classList.contains('soft')).toBe(true);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 700});
        expect(part('ring').getAttribute('data-open')).toBe('top bottom');
        expect(showing('pointer')).toBe(false);
        expect(lastAt()).toMatchObject({
            id: 30,
            rect: {left: 300, top: 0, width: 260, height: 700},
            via: 'script',
            arrow: null
        });
    });
    test('...all of it in view: 4px out on every side, nothing open', () => {
        handleGuide({type: 'guide', id: 31, target: SCRIPT, draw: SOFT});
        jest.advanceTimersByTime(250);
        expect(part('ring').classList.contains('soft')).toBe(true);
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
        expect(part('ring').getAttribute('data-open')).toBeNull();
        expect(part('ring').getAttribute('data-edge')).toBeNull(); // its halo and glow as ever
    });
    test('...cut only by its 4px margin: nothing open, yet on the edge - its glow kept off the tabs (data-edge)', () => {
        scriptAt = rect(300, 2, 560, 200);
        handleGuide({type: 'guide', id: 37, target: SCRIPT, draw: SOFT});
        jest.advanceTimersByTime(250);
        expect(part('ring').classList.contains('soft')).toBe(true);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 204});
        expect(part('ring').getAttribute('data-open')).toBeNull();
        expect(part('ring').getAttribute('data-edge')).toBe('top');
    });
    test('located alone: nothing drawn at it, the part seen told', () => {
        scriptAt = rect(300, -200, 560, 1000);
        handleGuide({type: 'guide', id: 32, target: SCRIPT, draw: LOCATED});
        jest.advanceTimersByTime(250);
        expect(part('ring').style.display).toBe('none');
        expect(lastAt()).toMatchObject({id: 32, rect: {left: 300, top: 0, width: 260, height: 700}, via: 'script', arrow: null});
    });
    test('a red ring after a cut soft mark: red, and cut as its own script is', () => {
        scriptAt = rect(300, -200, 560, 1000);
        handleGuide({type: 'guide', id: 35, target: SCRIPT, draw: SOFT});
        jest.advanceTimersByTime(250);
        scriptAt = null;
        handleGuide({type: 'guide', id: 36, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(part('ring').classList.contains('soft')).toBe(false);
        expect(part('ring').getAttribute('data-open')).toBeNull();
        expect(ringBox()).toEqual({left: 296, top: 96, width: 268, height: 200});
    });
});

// A script longer than the view was never "in view", so every guide message for it - the same guide sent again after a game
// is loaded, a new guide for the same script - scrolled the code under the child (review 2026-11-08). As a block in view is
// left where it is, so is a script seen as well as the view can show it (detect.js scriptInView).
describe('the code scrolls to a script only when it is not seen as well as it can be', () => {
    test('a long script scrolled to, and the same guide sent again: left where it is', () => {
        scriptAt = rect(300, 500, 560, 1700);
        onCentre = () => {
            scriptAt = rect(300, -250, 560, 950);
        };
        handleGuide({type: 'guide', id: 40, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(centred).toEqual(['hat']);
        handleGuide({type: 'guide', id: 40, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(centred).toEqual(['hat']);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 700});
    });
    test('the child scrolled in it, up to its hat or down to its end, and a guide for it comes: the code stays', () => {
        scriptAt = rect(300, 40, 560, 1240);
        handleGuide({type: 'guide', id: 41, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(ringBox()).toEqual({left: 296, top: 36, width: 268, height: 664});
        expect(part('ring').getAttribute('data-open')).toBe('bottom');
        scriptAt = rect(300, -800, 560, 400);
        handleGuide({type: 'guide', id: 42, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 404});
        expect(part('ring').getAttribute('data-open')).toBe('top');
        expect(centred).toEqual([]);
    });
    test('...scrolled away from it, little of it left in view: scrolled to it again, as a block is', () => {
        scriptAt = rect(300, -1000, 560, 200);
        handleGuide({type: 'guide', id: 43, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(centred).toEqual(['hat']);
    });
});

// Seen well once, a script is the child's for the rest of the guide (the manager, 2026-11-09): seen at the first look, the
// code was never scrolled, so a child who then scrolled it away had the code jump back to it while they searched.
describe('seen well once, the child\'s own scrolling is left alone', () => {
    test('seen at the first look, then the child scrolls it to a quarter of the view: no scroll back to it', () => {
        scriptAt = rect(300, 0, 560, 1400); // longer than the view, filling it
        handleGuide({type: 'guide', id: 44, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(centred).toEqual([]);
        scriptAt = rect(300, -1225, 560, 175); // the child scrolled: a quarter of the view is the script now
        jest.advanceTimersByTime(1000);
        expect(centred).toEqual([]);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 179});
        expect(part('ring').getAttribute('data-open')).toBe('top');
    });
    test('...a script that fits, all of it in view at first, scrolled half out by the child: no scroll back either', () => {
        handleGuide({type: 'guide', id: 45, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        dy = -200;
        jest.advanceTimersByTime(1000);
        expect(centred).toEqual([]);
        expect(ringBox()).toEqual({left: 296, top: 0, width: 268, height: 96});
        expect(lastAt().rect).toEqual({left: 300, top: 0, width: 260, height: 92});
    });
    test('...and once the child has stood still for the idle time, the code is brought back to it (keep-visible, 29.11)', () => {
        handleGuide({type: 'guide', id: 46, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        dy = -600; // scrolled away, out of the view
        jest.advanceTimersByTime(VIEW_IDLE_MS - 300);
        expect(centred).toEqual([]);
        jest.advanceTimersByTime(600);
        expect(centred).toEqual(['hat']);
    });
    test('...but never while a block is in the hand of the child', () => {
        handleGuide({type: 'guide', id: 47, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        dy = -600;
        ws.isDragging = () => true;
        jest.advanceTimersByTime(VIEW_IDLE_MS * 3);
        expect(centred).toEqual([]);
        delete ws.isDragging;
    });
});

// guide-at says what was drawn (`drawn`) and the way found (`way`, null: the target itself): SPEC-editor-base 3.2.1
describe('guide-at says the mark drawn and the way found', () => {
    test('a ring in sight: drawn ring, the colour sent, no way', () => {
        handleGuide({type: 'guide', id: 50, target: SCRIPT, draw: RING_AT_SCRIPT});
        jest.advanceTimersByTime(250);
        expect(lastAt()).toMatchObject({id: 50, way: null, drawn: {style: 'ring', colour: RED}});
        expect(part('ring').style['--mark-line']).toBe(RED);
    });
    test('a soft mark in sight: drawn soft, in its colour', () => {
        handleGuide({type: 'guide', id: 51, target: SCRIPT, draw: SOFT});
        jest.advanceTimersByTime(250);
        expect(lastAt()).toMatchObject({id: 51, way: null, drawn: {style: 'soft', colour: '#6a1b9a'}});
    });
    test('nothing to draw: drawn none', () => {
        handleGuide({type: 'guide', id: 52, target: SCRIPT, draw: QUIET});
        jest.advanceTimersByTime(250);
        expect(lastAt()).toMatchObject({id: 52, way: null, drawn: {style: 'none', colour: null}});
    });
    test('a style the editor does not know: nothing drawn, guide-missing unsupported, once', () => {
        handleGuide({type: 'guide', id: 53, target: SCRIPT, draw: {at: {style: 'sparkle', colour: RED, arrow: true}, way: ONLY_THE_WAY}});
        jest.advanceTimersByTime(600);
        expect(part('ring').style.display).toBe('none');
        expect(told.filter(msg => msg.type === 'guide-missing' && msg.id === 53)).toMatchObject([{reason: 'unsupported'}]);
    });
    test('no draw at all is the same: nothing drawn, unsupported', () => {
        handleGuide({type: 'guide', id: 54, target: SCRIPT});
        jest.advanceTimersByTime(600);
        expect(part('ring').style.display).toBe('none');
        expect(told.filter(msg => msg.type === 'guide-missing' && msg.id === 54)).toMatchObject([{reason: 'unsupported'}]);
    });
});

// SPEC-editor-base 3.2.1: a bare `draw` (nothing drawn at the target nor on the way) never scrolls the code area, whatever the guide is about.
// The real draw path (handleGuide -> drawGuide) with the code out of view: every scroll path of the guide is counted - centerOn (a block, a
// script, the place a block goes), bringIntoView (a menu's choice, a base's guide-reveal). The one decision is draw-mark.js scrollsFor.
describe('a bare draw never scrolls the code', () => {
    const BLOCK = {blockId: 'turn', in: 'code', sprite: 'Cat'};
    const offscreen = () => {
        drawn = false;
        onCentre = () => {
            drawn = true;
        };
    };
    test.each([['a script', SCRIPT], ['a block', BLOCK]])('%s out of view: told, not scrolled to - the same guide drawn does scroll', (name, target) => {
        offscreen();
        handleGuide({type: 'guide', id: 70, target, draw: LOCATED});
        jest.advanceTimersByTime(2000);
        expect(centred).toEqual([]);
        expect(bringIntoView).not.toHaveBeenCalled();
        expect(part('ring').style.display).toBe('none');
        handleGuide({type: 'guide', id: 71, target, draw: target === SCRIPT ? RING_AT_SCRIPT : RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        expect(centred).toHaveLength(1);
    });
    test('the child stays still for a long time: not scrolled back either', () => {
        offscreen();
        handleGuide({type: 'guide', id: 72, target: SCRIPT, draw: LOCATED});
        jest.advanceTimersByTime(VIEW_IDLE_MS * 3);
        expect(centred).toEqual([]);
    });
    test('a drawn guide: the code scrolls once by the look, a guide-reveal adds no second scroll (one decision, guide.js)', () => {
        offscreen();
        handleGuide({type: 'guide', id: 74, target: BLOCK, draw: RING_AT_BLOCK});
        jest.advanceTimersByTime(50);
        expect(centred).toHaveLength(1);
        handleGuide({type: 'guide-reveal', id: 74, target: BLOCK});
        jest.advanceTimersByTime(300);
        expect(centred).toHaveLength(1);
        expect(bringIntoView).not.toHaveBeenCalled();
    });
    test('the base asks to reveal a block of the code: nothing is scrolled', () => {
        offscreen();
        handleGuide({type: 'guide', id: 73, target: BLOCK, draw: LOCATED});
        handleGuide({type: 'guide-reveal', id: 73, target: BLOCK});
        jest.advanceTimersByTime(2000);
        expect(centred).toEqual([]);
        expect(bringIntoView).not.toHaveBeenCalled();
    });
});
