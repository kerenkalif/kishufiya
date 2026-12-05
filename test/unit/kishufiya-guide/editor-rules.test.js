// The editor holds no mark rule (platform SPEC-editor-base 3.2.1): what it still decides on its own is listed in
// scripts/editor-rules.txt, and the list only gets shorter. The gate is scripts/check-editor-rules.js (also run by test:lint).
//   npx jest test/unit/kishufiya-guide/editor-rules
const fs = require('fs');
const path = require('path');
const {check, run} = require('../../../scripts/check-editor-rules.js');

describe('editor-rules: the list only gets shorter', () => {
    test('editor-rules: the list only gets shorter', () => {
        // the real editor and the real list agree
        expect(run()).toEqual([]);
    });
    const files = {'a.js': 'const GAP = 12;\nexport const TAB_EVERY_MS = 200;\nconst fine = 1;\n', 'a.css': '.x { color: #e53935; }\n'};
    const read = file => files[file];
    test('a rule that is gone must be taken off the list', () => {
        expect(check({list: 'a.js GAP\na.js TAB_EVERY_MS\na.js OLD_MS\n', read, files: ['a.js']}))
            .toEqual(['a.js OLD_MS: no longer defined - take it off scripts/editor-rules.txt']);
    });
    test('a new rule of a family must be argued in the list', () => {
        expect(check({list: 'a.js GAP\n', read, files: ['a.js']})).toEqual(['a.js TAB_EVERY_MS: a rule of the editor that is not on scripts/editor-rules.txt']);
    });
    test('a colour may only lose lines, never gain one', () => {
        expect(check({list: 'a.js GAP\na.js TAB_EVERY_MS\na.css #e53935 1\n', read, files: ['a.js']})).toEqual([]);
        expect(check({list: 'a.js GAP\na.js TAB_EVERY_MS\na.css #e53935 0\n', read, files: ['a.js']})[0]).toMatch(/at most 0/);
        expect(check({list: 'a.js GAP\na.js TAB_EVERY_MS\na.css #e53935 2\n', read, files: ['a.js']})[0]).toMatch(/lower the number/);
    });
    test('the list is in package.json test:lint, so it runs with the lint', () => {
        const pack = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf8'));
        expect(pack.scripts['test:lint']).toContain('check-editor-rules');
    });
});
