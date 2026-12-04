// sprite-ids plan U1a: every GitHub dependency is pinned by a full commit SHA, and the lock agrees with package.json.
//   npm run test:ids
// A floating `#develop` / `#master` / tag moves on `npm install` without a lock, or on a lock refresh; the editor engine
// (our fork of scratch-vm) must be the exact commit we reviewed.
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..', '..');
const readJson = name => JSON.parse(fs.readFileSync(path.join(ROOT, name), 'utf8'));
const pkg = readJson('package.json');
const lock = readJson('package-lock.json');

const SHA = /^[0-9a-f]{40}$/;
const isGithub = spec => typeof spec === 'string' && /^(github:|git\+|git:)/.test(spec);
const shaOf = spec => (spec.split('#')[1] || '');

// Every github dependency spec in package.json (all dependency kinds, plus overrides at any depth).
const specsOf = () => {
    const found = [];
    for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
        for (const [name, spec] of Object.entries(pkg[kind] || {})) found.push({where: `${kind}.${name}`, name, spec});
    }
    const walk = (obj, trail) => {
        for (const [name, spec] of Object.entries(obj)) {
            if (typeof spec === 'object' && spec !== null) walk(spec, `${trail}.${name}`);
            else found.push({where: `${trail}.${name}`, name, spec});
        }
    };
    walk(pkg.overrides || {}, 'overrides');
    return found.filter(f => isGithub(f.spec));
};

describe('github dependencies are pinned', () => {
    test('the list is not empty (scratch-vm and friends)', () => {
        const names = specsOf().map(f => f.name);
        for (const n of ['scratch-vm', 'scratch-audio', 'scratch-blocks', 'scratch-paint', 'scratch-render',
            'scratch-parser', 'scratch-render-fonts']) {
            expect(names).toContain(n);
        }
    });

    test('every github: spec ends in a 40-character commit SHA', () => {
        const floating = specsOf().filter(f => !SHA.test(shaOf(f.spec))).map(f => `${f.where} = ${f.spec}`);
        expect(floating).toEqual([]);
    });

    test('scratch-vm comes from our fork', () => {
        expect(pkg.dependencies['scratch-vm']).toMatch(/^github:kerenkalif\/scratch-vm#[0-9a-f]{40}$/);
    });

    test('the root entry of the lock repeats package.json exactly', () => {
        const root = lock.packages[''];
        for (const kind of ['dependencies', 'devDependencies']) {
            for (const [name, spec] of Object.entries(pkg[kind] || {})) {
                if (isGithub(spec)) expect([kind, name, root[kind][name]]).toEqual([kind, name, spec]);
            }
        }
    });

    test('the locked commit of every pinned dependency is the SHA in package.json', () => {
        const wanted = {};
        for (const f of specsOf()) wanted[f.name] = shaOf(f.spec);
        for (const [name, sha] of Object.entries(wanted)) {
            const entry = lock.packages[`node_modules/${name}`];
            expect([name, entry && entry.resolved && shaOf(entry.resolved)]).toEqual([name, sha]);
        }
    });

    test('no github dependency anywhere in the lock is left floating', () => {
        const floating = [];
        for (const [key, entry] of Object.entries(lock.packages)) {
            if (entry.resolved && isGithub(entry.resolved) && !SHA.test(shaOf(entry.resolved))) floating.push(key);
        }
        expect(floating).toEqual([]);
    });
});
