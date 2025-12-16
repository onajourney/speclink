import { readFile } from 'fs/promises';
import { relative, dirname, join } from 'path';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseMarkdownSections, parseMarkdownReferences, parseBindings } from '../core/parser.js';
import { Section, Binding, Reference, ExitCode, VerifyResult } from '../core/types.js';

// @spec:cli.verify
export async function verifyCommand(dir: string): Promise<number> {
  const config = await loadConfig(dir);
  const { specFiles, codeFiles } = await discoverFiles(dir, config);

  // Collect all sections from spec files
  const sectionMap = new Map<string, Section>();
  const sectionsByFile = new Map<string, Set<string>>();
  const allReferences: Reference[] = [];

  for (const file of specFiles) {
    const content = await readFile(file, 'utf-8');
    const sections = parseMarkdownSections(content, file);
    const references = parseMarkdownReferences(content, file);

    const fileIds = new Set<string>();
    for (const section of sections) {
      sectionMap.set(section.id, section);
      fileIds.add(section.id);
    }
    sectionsByFile.set(file, fileIds);
    allReferences.push(...references);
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

    const total = result.brokenBindings.length + result.brokenReferences.length;
    console.error(`Found ${total} broken link${total === 1 ? '' : 's'}.`);
    return ExitCode.BROKEN_LINKS;
  }

  console.log('All links valid.');
  return ExitCode.SUCCESS;
}
