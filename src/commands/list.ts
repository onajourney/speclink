import { readFile } from 'fs/promises';
import { relative } from 'path';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseMarkdownSections } from '../core/parser.js';
import { ExitCode } from '../core/types.js';

// @spec:cli.list
export async function listCommand(dir: string): Promise<number> {
  const config = await loadConfig(dir);
  const { specFiles } = await discoverFiles(dir, config);

  if (specFiles.length === 0) {
    console.log('No spec files found.');
    return ExitCode.SUCCESS;
  }

  const results: string[] = [];

  for (const file of specFiles) {
    const content = await readFile(file, 'utf-8');
    const sections = parseMarkdownSections(content, file);
    const relPath = relative(dir, file);

    for (const section of sections) {
      results.push(`${relPath}: ${section.id}`);
    }
  }

  for (const line of results) {
    console.log(line);
  }

  return ExitCode.SUCCESS;
}
