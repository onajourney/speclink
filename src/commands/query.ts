import { readFile } from 'fs/promises';
import { relative } from 'path';
import { minimatch } from 'minimatch';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseBindings } from '../core/parser.js';
import { Binding, ExitCode } from '../core/types.js';

function matchesPattern(sectionId: string, pattern: string): boolean {
  if (!pattern.includes('*')) {
    return sectionId === pattern;
  }
  return minimatch(sectionId, pattern);
}

// @spec:cli.query
export async function queryCommand(sectionPattern: string, dir: string): Promise<number> {
  const config = await loadConfig(dir);
  const { codeFiles } = await discoverFiles(dir, config);

  const allBindings: Binding[] = [];

  for (const file of codeFiles) {
    const content = await readFile(file, 'utf-8');
    const bindings = parseBindings(content, file);
    allBindings.push(...bindings);
  }

  const matches = allBindings.filter((b) => matchesPattern(b.sectionId, sectionPattern));

  if (matches.length === 0) {
    return ExitCode.BROKEN_LINKS; // No matches found
  }

  for (const match of matches) {
    const relPath = relative(dir, match.file);
    console.log(`${relPath}:${match.line}: ${match.content}`);
  }

  return ExitCode.SUCCESS;
}
