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
import {drawPlan, scrollsFor} from '../../../src/components/kishufiya-guide/draw-mark.js';
import {librarySettled} from '../../../src/components/kishufiya-guide/library-settled.js';
import {watchCostume, COSTUME_SEND_MS} from '../../../src/components/kishufiya-guide/costume-watch.js';

const contract = JSON.parse(readFileSync(join(__dirname, 'guide-contract.cases.json'), 'utf8'));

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
        if ('say' in step.expect) got.say = out.say;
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
            expect(contract.caps).toContain(cap);
            expect([cap, implemented[cap]]).toEqual([cap, true]);
        }
    });
    // a case with `needs` is for an editor that says that cap: a cap this build does not say (page-flags: a Scratch game has one stage) skips its cases, and is a cap of the protocol
    // expectation-changed: the cases of page-flags (contract v5) need a cap this editor does not say, so they are skipped here, not asserted as said
    test('a case that needs a cap this build does not say is skipped, and the cap is one of the protocol', () => {
        contract.cases.filter(one => one.needs && !CAPS.includes(one.needs)).forEach(one => expect(contract.caps).toContain(one.needs));
        expect([...new Set(contract.cases.filter(one => one.needs && !CAPS.includes(one.needs)).map(one => one.needs))].sort()).toEqual(['page-flags']); // the one cap this build does not say
    });
    // every case runs: the located case of a way on screen says `way` (see.way), read by looked() from the editor's own code
    const ran = [];
    for (const one of contract.cases.filter(c => !c.needs || CAPS.includes(c.needs))) {
        test(one.name, () => {
            ran.push(one.name);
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
    // a skip is only for a case with `needs`: every case without it ran above (ran === count), and none of the skipped says a cap of this build
    test('every case without needs ran, and only cases of a cap this build does not say were skipped', () => {
        const unskippable = contract.cases.filter(one => !one.needs || CAPS.includes(one.needs));
        expect(ran.length).toBe(unskippable.length);
        contract.cases.filter(one => !one.needs).forEach(one => expect(ran).toContain(one.name));
    });
});

test('locate: want carries no highlight or markColour', () => {
    const wants = contract.cases.flatMap(one => one.steps.map(step => step.hear)).filter(hear => hear && hear.type === 'locate').map(hear => hear.want);
    expect(wants.length).toBeGreaterThan(0);
    for (const want of wants) {
        expect('highlight' in want).toBe(false);
        expect('markColour' in want).toBe(false);
    }
    // an old platform that still sent them: they are not read, the draw is the only order
    const draw = {at: {style: 'ring', colour: '#e53935', arrow: false}, way: {style: 'none', colour: null, arrow: false}};
    const told = heard(newContract(), {type: 'locate', session: 1, request: 1, want: {key: 'k', point: {ui: 'flag'}, highlight: true, markColour: '#6a1b9a', draw}});
    const kept = told.state.locates.find(one => one.request === 1);
    expect(kept).toBeDefined();
    expect('highlight' in kept).toBe(false);
    expect('markColour' in kept).toBe(false);
    expect(kept.draw).toEqual(draw);
});

// A bare draw (cases with `bare`): the guide draws nothing, so this editor never scrolls its code for it (guide.js mayScroll) - and a drawn one does.
test('bare draw: nothing is drawn and the code area is not scrolled for it', () => {
    const bare = contract.cases.filter(one => one.bare);
    expect(bare.length).toBe(1);
    const guide = bare[0].steps.map(step => step.hear).find(hear => hear && hear.type === 'guide');
    expect(drawPlan(guide.draw, null).draws).toBe(false);
    expect(scrollsFor(guide.draw)).toBe(false);
    const ring = {at: {style: 'ring', colour: '#e53935', arrow: false, grow: null, louderAfterMs: null}, way: {style: 'none', colour: null, arrow: false, grow: null, louderAfterMs: null}};
    expect(scrollsFor(ring)).toBe(true);
    expect(scrollsFor(undefined)).toBe(true); // a draw it does not know is no bare one: the unsupported branch answers it, nothing here guesses
});
