/*
 * Write compatibility.json from the supported versions in package.json.
 * Usage: node ./scripts/build-compatibility.mts
 */

import fs from 'node:fs/promises';

import semver from 'semver';

interface PackageJson {
    engines: { node: string };
    compatibility: { deno: string; bun: string };
}

interface SupportedVersions {
    /** The supported versions, such as `>=2.3.7`. */
    range: string;
    /** The oldest supported version, such as `2.3.7`. */
    minimum: string;
}

const urlPackageJson = new URL('../package.json', import.meta.url);
const urlCompatibility = new URL('../compatibility.json', import.meta.url);

function supportedVersions(range: string): SupportedVersions {
    const minimum = semver.minVersion(range);
    if (!minimum) throw new Error(`No version matches "${range}"`);
    return { range, minimum: minimum.version };
}

async function run(): Promise<void> {
    const { engines, compatibility }: PackageJson = JSON.parse(await fs.readFile(urlPackageJson, 'utf8'));
    const content: Record<string, SupportedVersions> = {
        node: supportedVersions(engines.node),
        deno: supportedVersions(compatibility.deno),
        bun: supportedVersions(compatibility.bun),
    };
    await fs.writeFile(urlCompatibility, JSON.stringify(content, undefined, 4) + '\n');
}

await run();
