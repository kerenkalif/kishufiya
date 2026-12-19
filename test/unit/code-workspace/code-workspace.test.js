// One owner of the code workspace (src/lib/code-workspace.js): after the make-a-block dialog closed, Blockly's global
// "main workspace" is the dead dialog workspace; the guide, tidy and backpack must still get the live code area, and the
// global is handed back after the dialog's inject and dispose. Root: spec-diffs-pending/my-blocks/revival-1812/root-mainworkspace.md
import fs from 'fs';
import path from 'path';
import {codeWorkspace, setCodeWorkspace, clearCodeWorkspace, reclaimMainWorkspace} from '../../../src/lib/code-workspace.js';
import {workspace} from '../../../src/components/kishufiya-guide/targets.js';

const SRC = path.join(__dirname, '..', '..', '..', 'src');
const live = name => ({name, svgGroup_: {}});
const disposed = name => ({name, svgGroup_: null});

describe('code workspace', () => {
    afterEach(() => {
        clearCodeWorkspace();
        delete global.window;
    });
    test('a disposed global main workspace does not hide the live code workspace', () => {
        const code = live('code');
        global.window = {ScratchBlocks: {getMainWorkspace: () => disposed('dialog')}};
        setCodeWorkspace(code);
        expect(codeWorkspace()).toBe(code);
        expect(workspace()).toBe(code); // the guide's reader, and so its callers
    });
    test('while the dialog is open (main = dialog workspace) the code workspace is still the code area', () => {
        const code = live('code');
        global.window = {ScratchBlocks: {getMainWorkspace: () => live('dialog')}};
        setCodeWorkspace(code);
        expect(workspace()).toBe(code);
    });
    test('never returns a disposed workspace', () => {
        global.window = {ScratchBlocks: {getMainWorkspace: () => disposed('dialog')}};
        expect(codeWorkspace()).toBeNull();
        setCodeWorkspace(disposed('code'));
        expect(codeWorkspace()).toBeNull();
    });
    test('unmount clears it; a late clear of an older workspace does not wipe a newer one', () => {
        global.window = {ScratchBlocks: {getMainWorkspace: () => null}};
        const first = live('first');
        const second = live('second');
        setCodeWorkspace(first);
        setCodeWorkspace(second);
        clearCodeWorkspace(first);
        expect(codeWorkspace()).toBe(second);
        clearCodeWorkspace(second);
        expect(codeWorkspace()).toBeNull();
    });
    test('after the dialog inject and after its dispose, Blockly main is the code workspace again', () => {
        const code = live('code');
        const SB = {mainWorkspace: code, getMainWorkspace: () => SB.mainWorkspace};
        global.window = {ScratchBlocks: SB};
        setCodeWorkspace(code);
        SB.mainWorkspace = live('dialog'); // the dialog's inject
        expect(reclaimMainWorkspace()).toBe(true);
        expect(SB.getMainWorkspace()).toBe(code);
        SB.mainWorkspace = disposed('dialog'); // its dispose leaves the dead one
        expect(reclaimMainWorkspace()).toBe(true);
        expect(SB.getMainWorkspace()).toBe(code);
    });
    test('the dialog gives the global back inside componentWillUnmount, after the dispose (Ok, Cancel and X all unmount it)', () => {
        const text = fs.readFileSync(path.join(SRC, 'containers', 'custom-procedures.jsx'), 'utf8');
        const start = text.indexOf('componentWillUnmount ()');
        expect(start).toBeGreaterThan(-1);
        const body = text.slice(start, text.indexOf('\n    }\n', start));
        const dispose = body.indexOf('this.workspace.dispose()');
        expect(dispose).toBeGreaterThan(-1);
        expect(body.indexOf('reclaimMainWorkspace()')).toBeGreaterThan(dispose);
    });
    test('while the dialog is open its own workspace stays main: no reclaim in setBlocks (undo acts in the dialog)', () => {
        const text = fs.readFileSync(path.join(SRC, 'containers', 'custom-procedures.jsx'), 'utf8');
        const start = text.indexOf('setBlocks (blocksRef)');
        const body = text.slice(start, text.indexOf('\n    }\n', start));
        expect(body).toContain('ScratchBlocks.inject(');
        expect(body).not.toContain('reclaimMainWorkspace');
    });
});

describe('guard: one road to the code workspace', () => {
    const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === 'addons' ? [] : walk(full);
        return (/\.jsx?$/).test(entry.name) ? [full] : [];
    });
    test('no file in src outside addons and the owner read Blockly main workspace', () => {
        const owner = path.join(SRC, 'lib', 'code-workspace.js');
        const offenders = walk(SRC).filter(file => file !== owner && (/\bmainWorkspace\b|getMainWorkspace/).test(fs.readFileSync(file, 'utf8')));
        expect(offenders.map(file => path.relative(SRC, file))).toEqual([]);
    });
});
