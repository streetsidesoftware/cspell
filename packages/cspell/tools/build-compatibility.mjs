import { promises as fs } from 'node:fs';

import semver from 'semver';

const urlPackageJson = new URL('../package.json', import.meta.url);
const urlCompatibility = new URL('../compatibility.json', import.meta.url);

/**
 * @param {string} range - the supported versions, such as `>=2.3.7`
 */
function toEntry(range) {
    return { range, minimum: semver.minVersion(range).version };
}

async function run() {
    const { engines, compatibility } = JSON.parse(await fs.readFile(urlPackageJson, 'utf8'));
    const content = {
        node: toEntry(engines.node),
        deno: toEntry(compatibility.deno),
        bun: toEntry(compatibility.bun),
    };
    await fs.writeFile(urlCompatibility, JSON.stringify(content, undefined, 4) + '\n');
}

await run();
