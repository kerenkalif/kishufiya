// The veil gate in this editor (platform src/lib/lesson/conductor/veil-gate.js, decision 0262): the module is the platform's, byte for byte; this editor's files hold the facts and the plumbing and no decision;
// and the wiring does what the module answers. The cases of the shared file run through the module in the platform's veil-gate.test.ts; here they run through this editor's adapter.
//   npx jest test/unit/kishufiya-guide/veil-gate
import {readFileSync} from 'fs';
import {createHash} from 'crypto';
import {join} from 'path';
import {blockedInFreeze, uiPickStep} from './gate-facts.js';
import {installFreezeGate} from '../../../src/components/kishufiya-guide/freeze-gate.js';
import {PICK_UI_EVENTS, REQUIRED_FACTS, missingFacts} from '../../../src/components/kishufiya-guide/veil-gate.js';

const dir = join(__dirname, '../../../src/components/kishufiya-guide/');
const read = name => readFileSync(join(dir, name), 'utf8');
const contract = JSON.parse(read('freeze-contract.cases.json'));
const codeOf = name => read(name).split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n');

// the platform's expected hash of the module (platform src/lib/lesson/conductor/veil-gate.test.ts holds the same string)
const VEIL_GATE_SHA256 = '0d6a98e04a33fd29d6f25c8b0415722ec8734e58d1720f2f13de8866dac8cdf9';

const el = (marks, parentElement = null) => ({marks, parentElement, matches: css => marks.includes(css)});
const CSS = {'green-flag': 'flag-css', 'add-sprite': 'addsp-css', 'code-tab': 'codetab-css', 'window-close': 'close-css', 'library-search': 'lib-css'};
const ctx = {selectorOf: name => CSS[name] || null, tabOpen: () => true, onSprite: () => false};
const at = {x: 10, y: 10};
const PHASES = ['press', 'release', 'other'];

describe('veil: the module is the platform\'s, byte for byte (sha)', () => {
    test('veil-gate.js is the one the platform holds (sha256 of its LF bytes)', () => {
        expect(createHash('sha256').update(read('veil-gate.js').replace(/\r\n/g, '\n')).digest('hex')).toBe(VEIL_GATE_SHA256);
    });
});

describe('veil: the editor\'s adapter holds no decision', () => {
    // what the adapter files may not say: the limit of a move, the allow list read, the swallow decided, the contract's rules read
    const NO = [/maxMovePx/, /PICK_MAX_MOVE/, /allow\.includes\(/, /\bswallow =/, /contract\.windowClose/, /contract\.frozen/, /contract\.pointer\b/, /contract\.moving/, /contract\.panEvents/, /contract\.view\b/, /contract\.pick\b/, /new Set\(contract/];
    test.each(['freeze-gate.js', 'ui-names.js', 'pick-press.js'])('%s decides nothing of the veil', name => {
        for (const re of NO) expect([name, re.test(codeOf(name))]).toEqual([name, false]);
    });
    test('guide.js has no allow check of its own and reads the contract for nothing of the veil', () => {
        expect(/allow\.includes\(/.test(codeOf('guide.js'))).toBe(false);
        expect(/(?<!state\.)\bcontract\.(?:pickUi|windowClose|frozen|pointer|moving|panEvents|view|pick)\b/.test(codeOf('guide.js'))).toBe(false);
    });
    test('the inert and never-asked names are read in ui-names.js to find the part under a press, never to decide', () => {
        const names = read('ui-names.js');
        expect(names).toContain('contract.pickUi.inert');
        expect(names).toContain('contract.pickUi.neverAsked');
        expect(names).not.toMatch(/INERT_UI\.includes|NEVER_ASKED/);
    });
    test('guide.js hands every fact of the gate (GateFacts), and the gate adds the type and the key', () => {
        const source = read('guide.js');
        const block = source.slice(source.indexOf('freezeGate = installFreezeGate'), source.indexOf('}, letGoOfLift, showLockCue);'));
        for (const name of REQUIRED_FACTS.filter(fact => fact !== 'type' && fact !== 'key')) expect([name, new RegExp(`\\b${name}\\b`).test(block)]).toEqual([name, true]);
        expect(source).toMatch(/for \(const type of PICK_UI_EVENTS\) \{\s*window\.addEventListener\(type, onPointer/);
    });
});

describe('veil: the gate hands the module its facts and does what it answers', () => {
    const gateOf = factsOf => {
        const gates = new Map();
        const win = {addEventListener: (type, fn) => gates.set(type, fn)};
        const log = [];
        installFreezeGate(win, () => ({spotlight: true}), factsOf, null, point => log.push(['cue', point]));
        return {gates, log};
    };
    const full = over => ({point: {x: 1, y: 1}, inHole: false, pressOn: 'other', inCode: false, view: false, closer: false, windowOpen: true, inNotOpen: false, pickUi: false, ...over});
    test('the type and the key are the gate\'s; a complete set of facts has nothing missing', () => {
        const seen = [];
        const {gates} = gateOf(e => { seen.push(e.type); return full({}); });
        gates.get('keydown')({type: 'keydown', key: 'a', preventDefault() {}, stopImmediatePropagation() {}});
        expect(seen).toEqual(['keydown']);
        expect(missingFacts({type: 'keydown', key: 'a', ...full({})})).toEqual([]);
        expect(missingFacts({type: 'keydown'}).sort()).toEqual(REQUIRED_FACTS.filter(name => name !== 'type').sort());
    });
    test('windowClose: Escape closes the window that is open and does nothing when none is', () => {
        for (const [windowOpen, stopped] of [[true, false], [false, true]]) {
            const {gates} = gateOf(() => full({windowOpen}));
            let swallowed = false;
            gates.get('keydown')({type: 'keydown', key: 'Escape', preventDefault() {}, stopImmediatePropagation() { swallowed = true; }});
            expect([windowOpen, swallowed]).toEqual([windowOpen, stopped]);
        }
    });
    test('a press the module stops shows the lock; the closer of an open window is not stopped and shows none', () => {
        const stopping = gateOf(() => full({}));
        stopping.gates.get('mousedown')({type: 'mousedown', preventDefault() {}, stopImmediatePropagation() {}});
        expect(stopping.log.length).toBe(1);
        const closer = gateOf(() => full({closer: true}));
        let swallowed = false;
        closer.gates.get('mousedown')({type: 'mousedown', preventDefault() {}, stopImmediatePropagation() { swallowed = true; }});
        expect([swallowed, closer.log.length]).toEqual([false, 0]);
    });
});

describe('veil: a button question is judged by the target of each press (the module through this editor\'s wiring)', () => {
    test('veil: a named button not in allow is swallowed on down, up and click', () => {
        for (const phase of PHASES) expect([phase, uiPickStep(null, phase, el([CSS['add-sprite']]), at, ctx, false, ['code-tab', 'window-close']).swallow]).toEqual([phase, true]);
    });
    test('veil: a press on a button not on the way tells picked ui and runs nothing', () => {
        const down = uiPickStep(null, 'press', el([CSS['green-flag']]), at, ctx);
        const up = uiPickStep(down.press, 'release', el([CSS['green-flag']]), at, ctx);
        expect([down.swallow, down.tell, up.swallow, up.tell, up.notButton]).toEqual([true, null, true, 'green-flag', false]);
    });
    test('veil: a click on no button is told picked ui null', () => {
        const down = uiPickStep(null, 'press', el([]), at, ctx);
        const up = uiPickStep(down.press, 'release', el([]), at, ctx);
        expect([up.tell, up.notButton, up.swallow]).toEqual([null, true, true]);
    });
    test('veil: pointerdown, pointerup, click, contextmenu and dblclick are judged by their target', () => {
        expect([...PICK_UI_EVENTS]).toEqual(contract.pickUi.events);
        for (const type of ['pointerdown', 'pointerup', 'click', 'contextmenu', 'dblclick', 'mousedown', 'mouseup', 'touchstart', 'touchend']) expect(PICK_UI_EVENTS).toContain(type);
        // the pick-ui events reach the pick handler through the gate in a question (not a hole), and a move and a key stay stopped
        for (const type of PICK_UI_EVENTS) expect([type, blockedInFreeze({spotlight: true}, type, {point: at, holes: [], pickUi: true})]).toEqual([type, false]);
        for (const type of ['pointermove', 'mousemove', 'keydown']) expect([type, blockedInFreeze({spotlight: true}, type, {point: at, holes: [], pickUi: true})]).toEqual([type, true]);
    });
    test('windowClose: the closer of the open library passes with and without a question', () => {
        expect(read('targets.js')).toContain("'window-close':");
        for (const frozen of [{spotlight: false}, {spotlight: true}]) {
            for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
                expect([type, blockedInFreeze(frozen, type, {point: {x: 700, y: 50}, holes: [], closer: true, pickUi: false})]).toEqual([type, false]);
            }
        }
    });
    test('veil: a press on the closer of an open window is never swallowed, never told and never counted as an answer', () => {
        const closer = el(['x'], el([CSS['window-close']]));
        for (const allow of [[], ['window-close'], ['code-tab', 'window-close']]) {
            for (const phase of PHASES) {
                expect([allow.length, phase, uiPickStep(null, phase, closer, at, ctx, false, allow)]).toEqual([allow.length, phase, {press: null, swallow: false, tell: null, notButton: false}]);
            }
        }
        // a button inside the same window, not its closer, is still judged
        expect(uiPickStep(null, 'press', el([CSS['library-search']]), at, ctx, false, ['window-close']).swallow).toBe(true);
    });
});
