/**
 * Guard (platform SPEC-editor-base 3.2.1, card KF2): the editor reports facts and holds no mark rule. What it still
 * decides on its own - timings, geometry, the fixed reds of its own parts - is listed in
 * scripts/editor-rules.txt, and the list only gets shorter:
 *   - a listed name that is no longer defined (or a colour with fewer lines than listed) fails: take it off the list;
 *   - a top-level constant of the editor's guide code that fits a family of rules (timings `_MS`, sizes `_PX`, the
 *     arrow, the gaps, the spotlight, the quiet reports) and is not listed fails: argue it in the list or drop it;
 *   - a colour with more lines than listed fails.
 * Run: npm run test:lint (with eslint)
 */
const fs = require('fs');
const path = require('path');

const GUIDE = path.join(__dirname, '..', 'src', 'components', 'kishufiya-guide');
const LIST = path.join(__dirname, 'editor-rules.txt');
const NEWLINE = /\r?\n/;
const FAMILY = /^(?:export )?const ([A-Z][A-Z0-9_]*)\s*=/;
const FIXED = /^(ARROW|GAP|DROP_MARGIN|QUIET_REPORTS|GROW_DEFAULT|MARGIN\w*)$/;
const isRule = name => (/(_MS|_PX)$/).test(name) || FIXED.test(name) || (/SPOTLIGHT/).test(name);

const parseLine = line => {
    const [file, what, count] = line.trim().split(/\s+/);
    return count ? {file, colour: what, most: Number(count)} : {file, name: what};
};
const isEntry = line => line.trim() && !line.startsWith('#');
const parseList = text => text.split(NEWLINE).filter(isEntry)
    .map(parseLine);

const lost = one => `${one.file} ${one.name}: no longer defined - take it off scripts/editor-rules.txt`;
const SPACE = '\\s*';
const defines = (text, name) => new RegExp(`^(?:export )?const ${name}${SPACE}=`, 'm').test(text);

// -> the problems of one colour entry: the lines of the style file holding it, against the most the list allows
const colourProblems = (one, text) => {
    const has = line => line.toLowerCase().includes(one.colour.toLowerCase());
    const lines = text.split(NEWLINE).filter(has).length;
    const at = `${one.file} ${one.colour}: ${lines} lines, the list says`;
    if (lines > one.most) return [`${at} at most ${one.most} - the editor draws no new colour of its own`];
    if (lines < one.most) return [`${at} ${one.most} - lower the number in scripts/editor-rules.txt`];
    return [];
};

// -> the problems found, as strings (none: the list is true and complete). `read(file)` gives the text of a file of the
// editor's folder; `files` are the code files scanned for rule constants.
const check = ({list, read, files}) => {
    const entries = parseList(list);
    const listed = new Set(entries.filter(one => one.name).map(one => `${one.file} ${one.name}`));
    const problems = [];
    for (const one of entries) {
        if (!one.name) problems.push(...colourProblems(one, read(one.file)));
        else if (!defines(read(one.file), one.name)) problems.push(lost(one));
    }
    for (const file of files) {
        for (const line of read(file).split(NEWLINE)) {
            const name = (FAMILY.exec(line) || [])[1];
            if (name && isRule(name) && !listed.has(`${file} ${name}`)) {
                problems.push(`${file} ${name}: a rule of the editor that is not on scripts/editor-rules.txt`);
            }
        }
    }
    return problems;
};

// One owner of the code workspace (src/lib/code-workspace.js): no other file in src (addons are third party) reads
// Blockly's "main workspace" global, a dead dialog workspace after make-a-block closes.
const SRC = path.join(__dirname, '..', 'src');
const OWNER = path.join(SRC, 'lib', 'code-workspace.js');
const MAIN = /\bmainWorkspace\b|getMainWorkspace/;
const sources = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'addons' ? [] : sources(full);
    return (/\.jsx?$/).test(entry.name) ? [full] : [];
});
const ownerProblems = () => sources(SRC)
    .filter(file => file !== OWNER && MAIN.test(fs.readFileSync(file, 'utf8')))
    .map(file => `${path.relative(SRC, file)}: reads the main workspace global, use codeWorkspace()`);

const run = () => {
    const files = fs.readdirSync(GUIDE).filter(name => name.endsWith('.js'));
    const read = file => fs.readFileSync(path.join(GUIDE, file), 'utf8');
    return check({list: fs.readFileSync(LIST, 'utf8'), read, files}).concat(ownerProblems());
};

module.exports = {check, parseList, run};

if (require.main === module) {
    const problems = run();
    if (problems.length) {
        console.error(`editor rules: ${problems.length} problem(s)\n${problems.map(one => `  ${one}`).join('\n')}`);
        process.exit(1);
    }
    console.log('editor rules: the list is true and complete');
}
