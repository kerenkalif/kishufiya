// The contract of the session, request and 'locate' protocol (platform SPEC-lesson-layers section 3, stage A1), run against
// this editor's pure half of it (session.js). The cases are guide-contract.cases.json: the same file, byte for byte, in
// כישופייה, in כישופונת and in the platform, so the two editors cannot drift apart - a behaviour is changed in the cases.
//   npx jest test/unit/kishufiya-guide/guide-contract
import {pressTold} from '../../../src/components/kishufiya-guide/press-tell.js';
import {tabToTell} from '../../../src/components/kishufiya-guide/tab-fact.js';
import {readFileSync} from 'fs';
import {join} from 'path';
import {CAPS, CONTRACT_VERSION, opens, answerId, asking, heard, inSession, locateOf, looked, newContract, reasonSaid}
    from '../../../src/components/kishufiya-guide/session.js';
import {projectReplies} from '../../../src/components/kishufiya-guide/project-reply.js';
import {costumePickedMessage} from '../../../src/components/kishufiya-guide/costume-pick.js';
import {drawPlan} from '../../../src/components/kishufiya-guide/draw-mark.js';
import {librarySettled} from '../../../src/components/kishufiya-guide/library-settled.js';
import {watchCostume, COSTUME_SEND_MS} from '../../../src/components/kishufiya-guide/costume-watch.js';

const contract = JSON.parse(readFileSync(join(__dirname, 'guide-contract.cases.json'), 'utf8'));

// The caps of the draw contract (draw-contract.cases.json, SPEC-editor-base 3.2.1) are not in this file's `caps` yet: this build says
// them, the welcome cases below do not list them, so what is said beyond the cases' own caps is left out of the comparison here
// (draw-contract.test.js runs the cap itself). Once the cases list a cap, it is compared like the others.
const DRAW_CAPS = ['draw', 'tab'];
const ofContract = say => say.map(one => (one.type === 'engine-welcome' ?
    {...one, caps: one.caps.filter(cap => contract.caps.includes(cap) || !DRAW_CAPS.includes(cap))} : one));

// The costume case: the editor's costume-watch.js run on a fake vm with its timers held by hand. `changes`: the costume the editing
// sprite shows at each update of the targets and whether scripts run then; `runningAtEnd`: whether scripts run when the window ends.
// -> how many times the editor asked to say the project
const watchedCostume = ({changes, runningAtEnd}) => {
    const handlers = [];
    const target = {id: 't1', currentCostume: 0};
    const vm = {runtime: {threads: []}, editingTarget: target, on: (name, handler) => handlers.push(handler), off: () => {}};
    const timers = [];
    let asked = 0;
    watchCostume(vm, () => { asked++; }, {ms: COSTUME_SEND_MS, setTimer: fn => timers.push(fn)});
    changes.forEach(({costume, running}) => {
        target.currentCostume = costume;
        vm.runtime.threads = running ? [{}] : [];
        handlers.forEach(handler => handler());
    });
    vm.runtime.threads = runningAtEnd ? [{}] : [];
    timers.forEach(fn => fn());
    return {asked};
};

// One step of a case on the state so far -> [the state after it, what came out, what the case expects]
const run = (state, step) => {
    if (step.hear) {
        const out = heard(state, step.hear);
        const got = {heard: out.heard, orders: out.orders, pass: out.pass};
        if ('say' in step.expect) got.say = ofContract(out.say);
        if ('session' in step.expect) got.session = out.state.session;
        if ('locates' in step.expect) got.locates = out.state.locates.map(one => one.request);
        return [out.state, got];
    }
    if (step.look) {
        const out = looked(state, step.look.request, step.look.see, step.look.at, contract.after);
        return [out.state, {say: out.say, soft: out.soft}];
    }
    if (step.stamp) return [state, inSession(step.stamp.answer, asking(step.stamp.to), step.stamp.more)];
    if ('id' in step) return [state, answerId(step.id)];
    if ('opens' in step) return [state, opens(step.opens)];
    if ('alive' in step) return [state, Boolean(locateOf(state, step.alive))];
    if (step.reason) return [state, reasonSaid(step.reason.word, asking(step.reason.to))];
    if (step.costume) return [state, watchedCostume(step.costume)];
    throw new Error(`a step this editor's test cannot read: ${JSON.stringify(step)}`);
};

describe('the guide contract, the same cases in both editors', () => {
    test('this build speaks the version of the cases', () => {
        expect(CONTRACT_VERSION).toBe(contract.version);
    });
    // The cases list the caps the PROTOCOL knows. An editor says the ones it implements: a subset (kishufonet does not
    // say 'reply' yet), and each one it says is really implemented here.
    test('the caps this build says are caps of the protocol, and each is implemented', () => {
        const implemented = {
            session: typeof opens === 'function' && typeof heard === 'function',
            locate: typeof locateOf === 'function' && typeof looked === 'function',
            reply: typeof projectReplies === 'function' && typeof librarySettled === 'function',
            'costume-picked': typeof costumePickedMessage === 'function',
            draw: typeof drawPlan === 'function' && typeof pressTold === 'function',
            tab: typeof tabToTell === 'function'
        };
        for (const cap of CAPS) {
            expect([...contract.caps, ...DRAW_CAPS]).toContain(cap);
            expect([cap, implemented[cap]]).toEqual([cap, true]);
        }
    });
    // a case with `needs` is for an editor that says that cap: this one says every cap it names, so none is skipped here
    test('every case that needs a cap needs one this build says', () => {
        contract.cases.filter(one => one.needs).forEach(one => expect(CAPS).toContain(one.needs));
    });
    // The located case of a way on screen says `reason: 'on-the-way'` in this (older) file; the editor says `way` and no reason (platform
    // I-AT, SPEC-editor-base 3.2.1), run by draw-contract.test.js and located-reasons.test.js. The case goes when the platform's file
    // (R3B) is copied over this one.
    const REPLACED_BY_I_AT = ['located: only the way is on screen - found false, on-the-way, via set, no rect, no soft mark'];
    for (const one of contract.cases.filter(each => !REPLACED_BY_I_AT.includes(each.name))) {
        test(one.name, () => {
            let state = newContract();
            one.steps.forEach((step, at) => {
                const before = JSON.stringify(state);
                const [next, got] = run(state, step);
                expect({step: at, got}).toEqual({step: at, got: step.expect});
                expect(JSON.stringify(state)).toBe(before); // pure: the state handed in is never changed
                state = next;
            });
        });
    }
});
