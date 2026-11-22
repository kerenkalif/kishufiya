// Which game answers which 'project-please' (project-reply.js), and when an open library has settled (library-settled.js).
//   npx jest test/unit/kishufiya-guide
import {projectReplies, ADD_DEADLINE_MS} from '../../../src/components/kishufiya-guide/project-reply.js';
import shared from '../../../src/components/kishufiya-guide/project-reply.cases.json';
import {openingTag, librarySettled} from '../../../src/components/kishufiya-guide/library-settled.js';
import {watchPicks, notePicked} from '../../../src/components/kishufiya-guide/picks.js';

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
    test('a second open, the tag already there at mount: it opens on it and is settled once drawn', () => {
        const selectedTag = openingTag('Space', 'all');
        expect(selectedTag).toBe('space');
        expect(at({initialTag: 'Space', selectedTag})).toBe(true);
        expect(openingTag(null, 'all')).toBe('all');
    });
});
