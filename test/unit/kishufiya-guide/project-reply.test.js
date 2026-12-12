// Which game answers which 'project-please' (project-reply.js), and when an open library has settled (library-settled.js).
//   npx jest test/unit/kishufiya-guide
import {projectPlan} from '../../../src/components/kishufiya-guide/plain-request.js';
import {projectReplies, ADD_DEADLINE_MS} from '../../../src/components/kishufiya-guide/project-reply.js';
import shared from '../../../src/components/kishufiya-guide/project-reply.cases.json';
import {openingTag, librarySettled, searchTyped} from '../../../src/components/kishufiya-guide/library-settled.js';
import {watchPicks, notePicked} from '../../../src/components/kishufiya-guide/picks.js';
import {LIBRARY_LOAD_MS, withDeadline, whenLoaded} from '../../../src/lib/libraries/library-load.js';

// The cases are the platform's (project-reply.cases.json, the same file in both editors): played here one step after the other.
describe('project-please', () => {
    test('the last resort is the one number of the cases file', () => {
        expect(ADD_DEADLINE_MS).toBe(shared.deadlineMs);
    });
    shared.cases.forEach(one => test(one.name, () => {
        const replies = projectReplies();
        const adds = {};
        one.steps.forEach((step, at) => {
            const where = `step ${at + 1} (${step.do})`;
            if (step.do === 'asked') replies.asked(step.nonce);
            else if (step.do === 'addStarted') adds[step.as] = replies.addStarted(step.at);
            else if (step.do === 'addEnded') replies.addEnded(step.add ? adds[step.add] : undefined);
            else if (step.do === 'addExpired') expect([where, replies.addExpired(adds[step.add], step.at)]).toEqual([where, step.is]);
            else if (step.do === 'held') expect([where, replies.held(step.at)]).toEqual([where, step.is]);
            else if (step.do === 'owed') expect([where, replies.owed()]).toEqual([where, step.is]);
            else if (step.do === 'answer') expect([where, replies.answer()]).toEqual([where, step.is]);
            else throw new Error(`unknown step ${step.do}`);
        });
    }));
});

// Keren's rule (29.11): a request with no nonce is answered as before, whatever add is in flight.
describe('a request with no nonce while an add is in flight', () => {
    test('is answered after the 500ms with the game as it is, and the waiting nonces stay owed', () => {
        const replies = projectReplies();
        replies.addStarted(0);
        replies.asked('pick-1');
        expect(projectPlan(replies, 1000, false)).toEqual({send: false, echo: false}); // the nonce alone waits
        expect(projectPlan(replies, 1000, true)).toEqual({send: true, echo: false}); // a plain one is answered, no echo
        expect(replies.owed()).toBe(true); // the nonce is still waiting for its add
        expect(replies.answer()).toEqual({nonce: 'pick-1', nonces: ['pick-1']}); // and gets the game after the add
    });
    test('with no add in flight everything is answered at once, echoing what waits', () => {
        const replies = projectReplies();
        replies.asked('pick-1');
        expect(projectPlan(replies, 1000, true)).toEqual({send: true, echo: true});
        expect(projectPlan(replies, 1000, false)).toEqual({send: true, echo: true});
    });
});

describe('an add told to the page', () => {
    const vmOf = add => ({runtime: {getTargetById: () => ({isStage: false})}, editingTarget: {isStage: false}, addSound: add});
    test('before and after wrap the add; a failed add is over too', async () => {
        const seen = [];
        const vm = vmOf(sound => (sound.fails ? Promise.reject(new Error('offline')) : Promise.resolve()));
        let n = 0;
        watchPicks(vm, () => seen.push('tell'), add => seen.push(`after ${add}`), () => {
            seen.push('before');
            n += 1;
            return n;
        });
        await vm.addSound({name: 'Pop'});
        expect(seen).toEqual(['tell', 'before', 'after 1']);
        await vm.addSound({name: 'Pop', fails: true}).catch(() => {});
        expect(seen).toEqual(['tell', 'before', 'after 1', 'tell', 'before', 'after 2']); // each add ends as itself
    });
    test('the tile label is taken by one add and not by the next', () => {
        const told = [];
        const vm = vmOf(() => Promise.resolve());
        watchPicks(vm, msg => told.push(msg.label), () => {});
        notePicked('פופ');
        vm.addSound({name: 'Pop'});
        vm.addSound({name: 'Meow'});
        expect(told).toEqual(['פופ', undefined]);
    });
});

describe('the library has settled', () => {
    const at = more => librarySettled({canDisplay: true, hasData: true, initialTag: null, tagChosen: false, selectedTag: 'all', ...more});
    test('not before its items are drawn', () => {
        expect(at({canDisplay: false})).toBe(false);
        expect(at({hasData: false})).toBe(false);
        expect(at({})).toBe(true); // no opening category of the game's: nowhere to be on the way to
    });
    test('with an opening category: once it shows it, or the child chose another', () => {
        expect(at({initialTag: 'Space'})).toBe(false);
        expect(at({initialTag: 'Space', selectedTag: 'space'})).toBe(true);
        expect(at({initialTag: 'Space', tagChosen: true, selectedTag: 'animals'})).toBe(true);
    });
    test('the platform asks for a category to open on (issue 63): "all" or a category the library has; else the lesson\'s own', () => {
        expect(openingTag('Space', 'all', 'הכל', ['space'])).toBe('all');
        expect(openingTag('Space', 'all', 'all', null)).toBe('all');
        expect(openingTag('Space', 'all', 'Animals', ['space', 'animals'])).toBe('animals');
        expect(openingTag('Space', 'all', 'Gone', ['space'])).toBe('space');
        expect(openingTag('Space', 'all', null, ['space'])).toBe('space');
        expect(openingTag(null, 'all', undefined, null)).toBe('all');
    });
    test('a second open, the tag already there at mount: it opens on it and is settled once drawn', () => {
        const selectedTag = openingTag('Space', 'all');
        expect(selectedTag).toBe('space');
        expect(at({initialTag: 'Space', selectedTag})).toBe(true);
        expect(openingTag(null, 'all')).toBe('all');
    });
    // "settled: false" must always have an end (platform decision 77): the lesson says nothing of a library that
    // has not come to rest
    test('a search typed is the child\'s own act: the library stays settled, also once the box is emptied', () => {
        const typed = searchTyped('ח', 'all');
        expect(typed).toEqual({filterQuery: 'ח', selectedTag: 'all', tagChosen: true});
        expect(at({initialTag: 'Space', ...typed})).toBe(true);
        expect(at({initialTag: 'Space', ...typed, filterQuery: ''})).toBe(true);
    });
});

describe('a library\'s list is waited for with an end', () => {
    const fakeTimers = () => {
        const set = [];
        return {set: (fn, ms) => set.push({fn, ms}) - 1, clear: id => {
            set[id].cleared = true;
        }, all: set};
    };
    test('the deadline is one number, long enough for a slow list', () => {
        expect(LIBRARY_LOAD_MS).toBe(20000);
    });
    test('a list that comes in time is the list, and its timer is cleared', async () => {
        const timers = fakeTimers();
        await expect(withDeadline(Promise.resolve(['a']), LIBRARY_LOAD_MS, timers)).resolves.toEqual(['a']);
        expect(timers.all).toEqual([expect.objectContaining({ms: LIBRARY_LOAD_MS, cleared: true})]);
    });
    test('library load with the default timers resolves', async () => {
        // a browser built-in throws "Illegal invocation" when called with `this` set to some other object
        const realSet = global.setTimeout;
        const realClear = global.clearTimeout;
        const strict = realFn => function (...args) {
            if (this !== undefined && this !== global) throw new TypeError('Illegal invocation');
            return realFn(...args);
        };
        global.setTimeout = strict(realSet);
        global.clearTimeout = strict(realClear);
        try {
            await expect(withDeadline(Promise.resolve(['a']), LIBRARY_LOAD_MS)).resolves.toEqual(['a']);
        } finally {
            global.setTimeout = realSet;
            global.clearTimeout = realClear;
        }
    });
    test('a load that fails is a failure at once', async () => {
        const timers = fakeTimers();
        await expect(withDeadline(Promise.reject(new Error('HTTP 500')), 50, timers)).rejects.toThrow('HTTP 500');
        expect(timers.all[0].cleared).toBe(true);
    });
    test('a load that hangs fails at the deadline', async () => {
        const timers = fakeTimers();
        const waited = withDeadline(new Promise(() => {}), 50, timers);
        timers.all[0].fn();
        await expect(waited).rejects.toThrow('timed out');
    });
    test('a container hears the list or the failure, never nothing', async () => {
        const heard = [];
        whenLoaded(Promise.resolve(['a']), data => heard.push(data), () => heard.push('failed'));
        whenLoaded(Promise.reject(new Error('offline')), data => heard.push(data), () => heard.push('failed'));
        whenLoaded(['cached'], () => heard.push('never'), () => heard.push('never')); // a cached list is not waited for
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(heard).toEqual([['a'], 'failed']);
    });
});
