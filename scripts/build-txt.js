// The BUILD.txt of this editor's build in the platform (public/kishufiya/BUILD.txt;
// the platform's scripts/check-editor-builds.mjs):
//   line 1:   `kishufiya <commit>, built YYYY-MM-DD HH:MM`
//   then:     `# draws: a, b` - the signs of a mark this build draws (scripts/draws.txt is the ONE list;
//             platform decision 0055, SPEC-editor-base section 13).
//   then:     `# project-reply: <hash>` - the hash of project-reply.cases.json this build was made with (the
//             platform's editor-platform test holds it to its own copy: one reply rule in both editors).
//             Written only after test/unit/kishufiya-guide/project-reply.test.js passed here: the rule of this
//             build plays those cases.
//   then:     `# copy-stamp: <hash>` - the same for copy-stamp.cases.json (the copy stamp), played by
//             test/unit/kishufiya-guide/copy-stamp.test.js before it is written.
//   then:     `# guide-contract: <hash>` - the same for guide-contract.cases.json (the session / request / locate
//             protocol), played by test/unit/kishufiya-guide/guide-contract.test.js before it is written. The
//             platform's editor-platform test holds it to its own copy: one contract file, byte for byte, in the
//             platform and in both editors.
//   then:     `# draw-contract: <hash>` - the same for draw-contract.cases.json (what the editor draws for a mark),
//             played by test/unit/kishufiya-guide/draw-contract.test.js before it is written.
//   then:     `# freeze-contract: <hash>` and `# veil-gate: <hash>` - the same for freeze-contract.cases.json (what a freeze
//             stops) and for veil-gate.js (the platform's one module that judges it, copied byte for byte: platform decision
//             0262), played by test/unit/kishufiya-guide/freeze-contract.test.js and veil-gate.test.js before they are written.
//             Same format as scratchjr-web's scripts/copy-to-platform.ps1.
// Use, after the build is copied into the platform's public/kishufiya:
//   node scripts/build-txt.js <platform>/public/kishufiya        (writes BUILD.txt there)
//   node scripts/build-txt.js                                    (prints it)
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const crypto = require('crypto');

// The names in draws.txt: one a line, blank lines and `#` comments skipped.
const drawsOf = text => text.split(/\r?\n/).map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

const pad = n => String(n).padStart(2, '0');
const stamp = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`;

// The whole file, as its lines joined.
// The hash of a shared file, the same on every machine: its text with no carriage returns, sha256, 12 hex digits.
const hashOf = text => crypto.createHash('sha256').update(text.replace(/\r/g, ''), 'utf8')
    .digest('hex')
    .slice(0, 12);

const buildTxt = (commit, date, draws, replyCases, contractCases, copyCases, drawCases, freezeCases = null, veilGate = null) => {
    const lines = [`kishufiya ${commit}, built ${stamp(date)}`];
    if (draws.length) lines.push(`# draws: ${draws.join(', ')}`);
    if (replyCases) lines.push(`# project-reply: ${replyCases}`);
    if (contractCases) lines.push(`# guide-contract: ${contractCases}`);
    if (copyCases) lines.push(`# copy-stamp: ${copyCases}`);
    if (drawCases) lines.push(`# draw-contract: ${drawCases}`);
    if (freezeCases) lines.push(`# freeze-contract: ${freezeCases}`);
    if (veilGate) lines.push(`# veil-gate: ${veilGate}`);
    return `${lines.join('\n')}\n`;
};

// The `# project-reply` hash says "this build's reply rule passes these cases" - so the cases are played first, against
// this editor's own project-reply.js, and BUILD.txt is written only when they pass (until 22.11 the hash was of the
// cases file alone: a rule changed without its cases still carried the right hash). Every path is from `root`, never
// from where the script was started. `run`: handed in by the test.
const casesPass = (root, run = execFileSync) => {
    try {
        run(process.execPath, [
            path.join(root, 'node_modules', 'jest', 'bin', 'jest.js'),
            '--rootDir', root,
            'test/unit/kishufiya-guide/project-reply.test.js',
            'test/unit/kishufiya-guide/guide-contract.test.js',
            'test/unit/kishufiya-guide/copy-stamp.test.js',
            'test/unit/kishufiya-guide/draw-contract.test.js',
            'test/unit/kishufiya-guide/freeze-contract.test.js',
            'test/unit/kishufiya-guide/veil-gate.test.js'
        ], {cwd: root, stdio: 'inherit'});
        return true;
    } catch (e) {
        return false;
    }
};

module.exports = {drawsOf, buildTxt, stamp, hashOf, casesPass};

if (require.main === module) {
    const root = path.join(__dirname, '..');
    const git = args => execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
    if (git(['status', '--porcelain', '--untracked-files=no'])) {
        process.stderr.write('warning: kishufiya has uncommitted changes: the build is not of a commit\n');
    }
    if (!casesPass(root)) {
        process.stderr.write('the project-reply or guide-contract test failed: BUILD.txt is not written\n');
        process.exit(1);
    }
    const text = buildTxt(git(['rev-parse', '--short', 'HEAD']), new Date(),
        drawsOf(fs.readFileSync(path.join(__dirname, 'draws.txt'), 'utf8')),
        hashOf(fs.readFileSync(
            path.join(root, 'src', 'components', 'kishufiya-guide', 'project-reply.cases.json'), 'utf8'
        )),
        hashOf(fs.readFileSync(
            path.join(root, 'test', 'unit', 'kishufiya-guide', 'guide-contract.cases.json'), 'utf8'
        )),
        hashOf(fs.readFileSync(
            path.join(root, 'src', 'components', 'kishufiya-guide', 'copy-stamp.cases.json'), 'utf8'
        )),
        hashOf(fs.readFileSync(
            path.join(root, 'test', 'unit', 'kishufiya-guide', 'draw-contract.cases.json'), 'utf8'
        )),
        hashOf(fs.readFileSync(
            path.join(root, 'src', 'components', 'kishufiya-guide', 'freeze-contract.cases.json'), 'utf8'
        )),
        hashOf(fs.readFileSync(
            path.join(root, 'src', 'components', 'kishufiya-guide', 'veil-gate.js'), 'utf8'
        )));
    const target = process.argv[2];
    if (target) {
        fs.writeFileSync(path.join(target, 'BUILD.txt'), text);
        process.stdout.write(`${path.join(target, 'BUILD.txt')} written\n`);
    } else {
        process.stdout.write(text);
    }
}
