import { readFile } from 'fs/promises';
import { relative, dirname, join } from 'path';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseMarkdownSections, parseMarkdownReferences, parseBindings, parseExternalReferences } from '../core/parser.js';
import { loadLockfile } from '../core/lockfile.js';
import { fetchAndHash } from '../core/external.js';
import { Section, Binding, Reference, ExternalReference, ExitCode, VerifyResult } from '../core/types.js';

export interface VerifyOptions {
  offline?: boolean;
  requireCoverage?: boolean;
}

// @spec:cli.verify
export async function verifyCommand(dir: string, options: VerifyOptions = {}): Promise<number> {
  const config = await loadConfig(dir);
  const { specFiles, codeFiles } = await discoverFiles(dir, config);
  const lockfile = await loadLockfile(dir);

  // Collect all sections from spec files
  const sectionMap = new Map<string, Section>();
  const sectionsByFile = new Map<string, Set<string>>();
  const allReferences: Reference[] = [];
  const allExternalRefs: ExternalReference[] = [];

  for (const file of specFiles) {
    const content = await readFile(file, 'utf-8');
    const sections = parseMarkdownSections(content, file);
    const references = parseMarkdownReferences(content, file);
    const externalRefs = parseExternalReferences(content, file);

    const fileIds = new Set<string>();
    for (const section of sections) {
      sectionMap.set(section.id, section);
      fileIds.add(section.id);
    }
    sectionsByFile.set(file, fileIds);
    allReferences.push(...references);
    allExternalRefs.push(...externalRefs);
  }

  // Collect all bindings from code files
  const allBindings: Binding[] = [];
  for (const file of codeFiles) {
    const content = await readFile(file, 'utf-8');
    const bindings = parseBindings(content, file);
    allBindings.push(...bindings);
  }

  // Verify bindings
  const result: VerifyResult = {
    valid: true,
    brokenBindings: [],
    brokenReferences: [],
    brokenExternalRefs: [],
  };

  for (const binding of allBindings) {
    if (!sectionMap.has(binding.sectionId)) {
      result.valid = false;
      result.brokenBindings.push({
        binding,
        reason: `Section "${binding.sectionId}" does not exist`,
      });
    }
  }

  // Verify references
  for (const ref of allReferences) {
    if (ref.isExternal && ref.targetFile) {
      // External reference: check if target file exists and contains the section
      const sourceDir = dirname(ref.file);
      const targetPath = join(sourceDir, ref.targetFile);
      const targetSections = sectionsByFile.get(targetPath);

      if (!targetSections) {
        result.valid = false;
        result.brokenReferences.push({
          reference: ref,
          reason: `Target file "${ref.targetFile}" not found or is not a spec file`,
        });
      } else if (!targetSections.has(ref.targetId)) {
        result.valid = false;
        result.brokenReferences.push({
          reference: ref,
          reason: `Section "${ref.targetId}" not found in "${ref.targetFile}"`,
        });
      }
    } else {
      // Internal reference: check if section exists in the same file
      const fileSections = sectionsByFile.get(ref.file);
      if (!fileSections?.has(ref.targetId)) {
        result.valid = false;
        result.brokenReferences.push({
          reference: ref,
          reason: `Section "${ref.targetId}" does not exist in this file`,
        });
      }
    }
  }

  // Verify external URL references
  if (!options.offline && allExternalRefs.length > 0) {
    const uniqueUrls = [...new Set(allExternalRefs.map((r) => r.url))];

    console.log(`Checking ${uniqueUrls.length} external URL(s)...`);

    for (const url of uniqueUrls) {
      const lockEntry = lockfile.external[url];
      const refs = allExternalRefs.filter((r) => r.url === url);

      if (!lockEntry) {
        // URL not in lockfile - need to run update first
        result.valid = false;
        for (const ref of refs) {
          result.brokenExternalRefs.push({
            ref,
            reason: `URL not in .speclink.lock. Run 'speclink update' first.`,
          });
        }
        continue;
      }

      // Fetch and verify hash
      const fetchResult = await fetchAndHash(url, config.fetcher);

      if (!fetchResult.success) {
        result.valid = false;
        for (const ref of refs) {
          result.brokenExternalRefs.push({
            ref,
            reason: `Failed to fetch: ${fetchResult.error}`,
          });
        }
        continue;
      }

      if (fetchResult.hash !== lockEntry.hash) {
        result.valid = false;
        for (const ref of refs) {
          result.brokenExternalRefs.push({
            ref,
            reason: `External doc has changed since ${lockEntry.fetched}. Run 'speclink update' to review and update.`,
          });
        }
      }
    }
  } else if (options.offline && allExternalRefs.length > 0) {
    console.log(`Skipping ${allExternalRefs.length} external reference(s) (offline mode)`);
  }

  // Check coverage if required
  const uncoveredSections: Section[] = [];
  if (options.requireCoverage) {
    const bindingSectionIds = new Set(allBindings.map((b) => b.sectionId));
    for (const [id, section] of sectionMap) {
      if (!bindingSectionIds.has(id)) {
        uncoveredSections.push(section);
      }
    }
    if (uncoveredSections.length > 0) {
      result.valid = false;
    }
  }

  // Output results
  if (!result.valid) {
    for (const { binding, reason } of result.brokenBindings) {
      const relPath = relative(dir, binding.file);
      console.error(`ERROR: Binding references unknown section`);
      console.error(`  ${relPath}:${binding.line}: ${binding.content}`);
      console.error(`  ${reason}`);
      console.error();
    }

    for (const { reference, reason } of result.brokenReferences) {
      const relPath = relative(dir, reference.file);
      console.error(`ERROR: Reference points to unknown section`);
      console.error(`  ${relPath}:${reference.line}: [...](${'#' + reference.targetId})`);
      console.error(`  ${reason}`);
      console.error();
    }

    for (const { ref, reason } of result.brokenExternalRefs) {
      const relPath = relative(dir, ref.file);
      console.error(`ERROR: External reference issue`);
      console.error(`  ${relPath}:${ref.line}: [${ref.linkText}](external:${ref.url})`);
      console.error(`  ${reason}`);
      console.error();
    }

    for (const section of uncoveredSections) {
      const relPath = relative(dir, section.file);
      console.error(`ERROR: Section has no code bindings`);
      console.error(`  ${relPath}:${section.line}: ${section.id}`);
      console.error();
    }

    const total = result.brokenBindings.length + result.brokenReferences.length +
                  result.brokenExternalRefs.length + uncoveredSections.length;
    console.error(`Found ${total} issue${total === 1 ? '' : 's'}.`);
    return ExitCode.BROKEN_LINKS;
  }

  console.log('All links valid.');
  return ExitCode.SUCCESS;
}
