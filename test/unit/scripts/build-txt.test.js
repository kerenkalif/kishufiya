// The BUILD.txt of the editor's build in the platform (scripts/build-txt.js): the commit line, then the signs it draws.
//   npx jest test/unit/scripts/build-txt
import fs from 'fs';
import path from 'path';
const {drawsOf, buildTxt, hashOf, casesPass} = require('../../../scripts/build-txt.js');

describe('build-txt', () => {
    test('the draws are the names of draws.txt, comments and blank lines skipped', () => {
        expect(drawsOf('# a comment\n\nvalue\r\n  key  \n')).toEqual(['value', 'key']);
        expect(drawsOf(fs.readFileSync(path.join(__dirname, '../../../scripts/draws.txt'), 'utf8'))).toEqual(['value', 'key', 'pick', 'delete', 'toTile', 'toPalette']); // expectation-changed: 202fa6b and 5838b44 added delete, toTile, toPalette with the code that draws them
    });
    test('the file: the commit and the time, then the draws', () => {
        const date = new Date(2026, 10, 19, 7, 5);
        expect(buildTxt('87e13ec', date, ['value'])).toBe('kishufiya 87e13ec, built 2026-11-19 07:05\n# draws: value\n');
        expect(buildTxt('87e13ec', date, ['press', 'value'])).toContain('# draws: press, value');
    });
    test('the hash of the shared reply cases is the last note, the same with either line ending', () => {
        const date = new Date(2026, 10, 19, 7, 5);
        expect(hashOf('{"a": 1}\r\n')).toBe(hashOf('{"a": 1}\n'));
        expect(hashOf('x')).toMatch(/^[0-9a-f]{12}$/);
        expect(buildTxt('87e13ec', date, ['value'], 'abc123abc123'))
            .toBe('kishufiya 87e13ec, built 2026-11-19 07:05\n# draws: value\n# project-reply: abc123abc123\n');
    });
    test('the draw-contract hash is written as its own note', () => {
        expect(buildTxt('87e13ec', new Date(2026, 10, 19, 7, 5), [], null, null, null, 'abc123abc123'))
            .toContain('# draw-contract: abc123abc123');
    });
    test('the freeze-contract and veil-gate hashes are written as their own notes, the same as the platform reads them', () => {
        const text = buildTxt('87e13ec', new Date(2026, 10, 19, 7, 5), [], null, null, null, null, 'abc123abc123', 'def456def456');
        expect(text).toContain('# freeze-contract: abc123abc123\n# veil-gate: def456def456\n');
        expect(buildTxt('87e13ec', new Date(2026, 10, 19, 7, 5), [])).not.toContain('veil-gate');
    });
    test('a build that draws no sign says none', () => {
        expect(buildTxt('87e13ec', new Date(2026, 10, 19, 7, 5), [])).toBe('kishufiya 87e13ec, built 2026-11-19 07:05\n');
    });
    test('the reply cases are played before the hash is written: a failing rule writes no BUILD.txt', () => {
        const calls = [];
        const root = path.join(__dirname, '../../..');
        expect(casesPass(root, (bin, args, options) => calls.push({args, options}))).toBe(true);
        // the editor's own test, from the editor's folder whatever the caller's
        expect(calls[0].args).toContain('test/unit/kishufiya-guide/project-reply.test.js');
        expect(calls[0].args).toContain('test/unit/kishufiya-guide/guide-contract.test.js');
        expect(calls[0].args).toContain('test/unit/kishufiya-guide/veil-gate.test.js');
        expect(calls[0].options.cwd).toBe(root);
        expect(casesPass(root, () => {
            throw new Error('jest exited 1');
        })).toBe(false);
    });
});
