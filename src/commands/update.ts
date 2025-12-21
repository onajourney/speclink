import { readFile } from 'fs/promises';
import { relative } from 'path';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseExternalReferences } from '../core/parser.js';
import { loadLockfile, saveLockfile, setLockfileEntry } from '../core/lockfile.js';
import { fetchAndHash } from '../core/external.js';
import { ExternalReference, ExitCode } from '../core/types.js';

export async function updateCommand(dir: string, specificUrl?: string): Promise<number> {
  const config = await loadConfig(dir);
  const { specFiles } = await discoverFiles(dir, config);
  const lockfile = await loadLockfile(dir);

  // Collect all external references
  const allExternalRefs: ExternalReference[] = [];
  for (const file of specFiles) {
    const content = await readFile(file, 'utf-8');
    const refs = parseExternalReferences(content, file);
    allExternalRefs.push(...refs);
  }

  // Get unique URLs
  const uniqueUrls = [...new Set(allExternalRefs.map((r) => r.url))];

  // Filter to specific URL if provided
  const urlsToUpdate = specificUrl
    ? uniqueUrls.filter((u) => u === specificUrl)
    : uniqueUrls;

  if (urlsToUpdate.length === 0) {
    if (specificUrl) {
      console.error(`URL not found in any spec file: ${specificUrl}`);
      return ExitCode.INVALID_ARGS;
    }
    console.log('No external references found.');
    return ExitCode.SUCCESS;
  }

  console.log(`Updating ${urlsToUpdate.length} external reference(s)...\n`);

  let hasErrors = false;

  for (const url of urlsToUpdate) {
    process.stdout.write(`Fetching ${url}... `);

    const result = await fetchAndHash(url, config.fetcher);

    if (!result.success) {
      console.log(`FAILED`);
      console.error(`  Error: ${result.error}`);
      hasErrors = true;
      continue;
    }

    const existingEntry = lockfile.external[url];
    const isNew = !existingEntry;
    const isChanged = existingEntry && existingEntry.hash !== result.hash;

    setLockfileEntry(lockfile, url, {
      hash: result.hash!,
      fetched: new Date().toISOString(),
    });

    if (isNew) {
      console.log(`ADDED`);
      console.log(`  Hash: ${result.hash}`);
    } else if (isChanged) {
      console.log(`CHANGED`);
      console.log(`  Old: ${existingEntry.hash}`);
      console.log(`  New: ${result.hash}`);
    } else {
      console.log(`OK (unchanged)`);
    }
  }

  await saveLockfile(dir, lockfile);
  console.log(`\nUpdated .speclink.lock`);

  // Show where each URL is referenced
  if (!specificUrl) {
    console.log('\nExternal references:');
    for (const url of urlsToUpdate) {
      const refs = allExternalRefs.filter((r) => r.url === url);
      console.log(`  ${url}`);
      for (const ref of refs) {
        const relPath = relative(dir, ref.file);
        console.log(`    ${relPath}:${ref.line}`);
      }
    }
  }

  return hasErrors ? ExitCode.BROKEN_LINKS : ExitCode.SUCCESS;
}
