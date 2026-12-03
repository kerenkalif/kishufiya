//   npx jest kishufiya-menus/foreign
import {loadIsForeign, projectLoaded, noteOwnTitle, forgetOwnTitles, restoreIsOwn, beginRestoreLoad, cancelRestoreLoad, ownNow} from '../../../src/lib/kishufiya-showing.js';

beforeEach(() => {
    forgetOwnTitles();
    cancelRestoreLoad();
    projectLoaded({byPage: true});
});

describe('loadIsForeign: the one rule', () => {
    test('the page\'s own load is not foreign', () => {
        expect(loadIsForeign({byPage: true})).toBe(false);
    });
    test('a file from the computer is foreign', () => {
        expect(loadIsForeign({byPage: false})).toBe(true);
        expect(loadIsForeign()).toBe(true);
    });
    test('a restore of the game\'s own project is not foreign, another game\'s is', () => {
        expect(loadIsForeign({restoreOwn: true})).toBe(false);
        expect(loadIsForeign({restoreOwn: false})).toBe(true);
    });
});

describe('own restore point', () => {
    test('own only when its title is one this game carried (platform title or a rename)', () => {
        noteOwnTitle('דרקון');
        noteOwnTitle('דרקון שלי');
        expect(restoreIsOwn('דרקון')).toBe(true);
        expect(restoreIsOwn('דרקון שלי')).toBe(true);
        expect(restoreIsOwn('משחק אחר')).toBe(false);
        expect(restoreIsOwn(undefined)).toBe(false);
    });
    test('a restore of the own game keeps the guide (never foreign)', () => {
        noteOwnTitle('דרקון');
        beginRestoreLoad('דרקון');
        expect(projectLoaded({byPage: false})).toBe(false);
        expect(ownNow()).toBe(true);
    });
    test('a restore of another game is foreign', () => {
        noteOwnTitle('דרקון');
        beginRestoreLoad('משחק אחר');
        expect(projectLoaded({byPage: false})).toBe(true);
        expect(ownNow()).toBe(false);
    });
});

describe('never stuck', () => {
    test('a failed restore does not make the next file load look own', () => {
        noteOwnTitle('דרקון');
        beginRestoreLoad('דרקון');
        cancelRestoreLoad();
        expect(projectLoaded({byPage: false})).toBe(true);
    });
    test('an own restore does not leak into the next load', () => {
        noteOwnTitle('דרקון');
        beginRestoreLoad('דרקון');
        projectLoaded({byPage: false});
        expect(projectLoaded({byPage: false})).toBe(true);
    });
    test('the page\'s next load() always clears foreign', () => {
        projectLoaded({byPage: false});
        expect(ownNow()).toBe(false);
        projectLoaded({byPage: true});
        expect(ownNow()).toBe(true);
    });
});

describe('titles belong to the game on show', () => {
    test('load A then B: a restore point titled A is foreign', () => {
        noteOwnTitle('A');
        forgetOwnTitles(); // load() of game B starts
        noteOwnTitle('B');
        beginRestoreLoad('A');
        expect(projectLoaded({byPage: false})).toBe(true);
        beginRestoreLoad('B');
        expect(projectLoaded({byPage: false})).toBe(false);
    });
});
