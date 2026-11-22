// Which game answers which 'project-please' (project-reply.js), and when an open library has settled (library-settled.js).
//   npx jest test/unit/kishufiya-guide
import {projectReplies, ADD_DEADLINE_MS} from '../../../src/components/kishufiya-guide/project-reply.js';
import {openingTag, librarySettled} from '../../../src/components/kishufiya-guide/library-settled.js';
import {watchPicks, notePicked} from '../../../src/components/kishufiya-guide/picks.js';

describe('project-please', () => {
    test('a request with no nonce owes nothing and echoes nothing', () => {
        const replies = projectReplies();
        replies.asked(undefined);
        expect(replies.owed()).toBe(false);
        expect(replies.answer()).toEqual({});
    });
    test('two requests a moment apart: the one game echoes both nonces, the last as `nonce`', () => {
        const replies = projectReplies();
        replies.asked('pick-1');
        replies.asked('find-2');
        replies.asked('pick-1');
        expect(replies.owed()).toBe(true);
        expect(replies.answer()).toEqual({nonce: 'find-2', nonces: ['pick-1', 'find-2']});
        expect(replies.owed()).toBe(false);
        expect(replies.answer()).toEqual({});
    });
    test('a nonce waits for the add in progress to end; with no nonce nothing is held', () => {
        const replies = projectReplies();
        const first = replies.addStarted(0);
        expect(replies.held(10)).toBe(false);
        replies.asked('pick-1');
        expect(replies.held(10)).toBe(true);
        const second = replies.addStarted(20);
        replies.addEnded(first);
        expect(replies.held(30)).toBe(true); // the second of a multi pick is still on its way
        replies.addEnded(second);
        expect(replies.held(40)).toBe(false);
        expect(replies.answer()).toEqual({nonce: 'pick-1', nonces: ['pick-1']});
        replies.addEnded(); // an end with no start never holds the next request
        replies.asked('pick-2');
        expect(replies.held(50)).toBe(false);
    });
    test('the send deadline: an add that never ends holds a nonce for ADD_DEADLINE_MS at most', () => {
        expect(ADD_DEADLINE_MS).toBe(5000);
        const replies = projectReplies();
        const add = replies.addStarted(1000);
        replies.asked('pick-1');
        expect(replies.held(1000 + ADD_DEADLINE_MS - 1)).toBe(true);
        expect(replies.addExpired(add, 1000 + ADD_DEADLINE_MS - 1)).toBe(false);
        expect(replies.held(1000 + ADD_DEADLINE_MS)).toBe(false); // answered now, with the game as it is
        expect(replies.addExpired(add, 1000 + ADD_DEADLINE_MS)).toBe(true);
        expect(replies.owed()).toBe(true);
        expect(replies.answer()).toEqual({nonce: 'pick-1', nonces: ['pick-1']});
        // a newer add still within its own deadline holds the next request
        replies.addStarted(1000 + ADD_DEADLINE_MS);
        replies.asked('pick-2');
        expect(replies.held(1000 + ADD_DEADLINE_MS + 1)).toBe(true);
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
    test('a second open, the tag already there at mount: it opens on it and is settled once drawn', () => {
        const selectedTag = openingTag('Space', 'all');
        expect(selectedTag).toBe('space');
        expect(at({initialTag: 'Space', selectedTag})).toBe(true);
        expect(openingTag(null, 'all')).toBe('all');
    });
});
