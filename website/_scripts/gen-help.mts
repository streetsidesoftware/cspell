import fs from 'node:fs/promises';
import * as md from '@streetsidesoftware/markdown-toolkit';
import { unindent } from '@streetsidesoftware/unindent';

import { relativeToSite } from './lib/utils.mts';
import { URL_REPO_ROOT_PKG, URL_SITE_PKG } from './lib/constants.mts';

const urlPkgCSpell = new URL('packages/cspell/package.json', URL_REPO_ROOT_PKG);
const urlCSpellStaticDir = new URL('static/', urlPkgCSpell);
const urlComponentsDir = new URL('src/components/', URL_SITE_PKG);

const commands = ['lint', 'trace'];

function makeMD(command: string, helpText: string): string {
    const frontmatter = unindent`\
        # AUTO-GENERATED ALL CHANGES WILL BE LOST
        # See \`${relativeToSite(import.meta.url)}\`
        title: 'cspell ${command} --help'
        format: md
    `;

    return md.document(md.frontmatter(frontmatter), md.codeBlock(helpText.trimEnd(), 'text')).toString();
}

async function genHelp(command: string): Promise<void> {
    const urlHelpFile = new URL(`help-${command}.txt`, urlCSpellStaticDir);
    const urlTarget = new URL(`help-${command}.md`, urlComponentsDir);
    console.log(`Generating help-${command} at ${relativeToSite(urlTarget)}`);
    const helpText = await fs.readFile(urlHelpFile, 'utf-8');
    const markdown = makeMD(command, helpText);
    await fs.writeFile(urlTarget, markdown, 'utf-8');
    console.log(`Generating help-${command} at ${relativeToSite(urlTarget)} - Done.`);
}

export async function run(): Promise<void> {
    for (const command of commands) {
        await genHelp(command);
    }
}

if (import.meta.main) {
    run();
}
