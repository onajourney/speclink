import { readFile } from 'fs/promises';
import { relative } from 'path';
import { loadConfig } from '../core/config.js';
import { discoverFiles } from '../core/discovery.js';
import { parseMarkdownSections, parseBindings } from '../core/parser.js';
import { Section, Binding, ExitCode } from '../core/types.js';

export interface CoverageResult {
  sections: Array<{
    section: Section;
    bindings: Binding[];
  }>;
  totalSections: number;
  coveredSections: number;
}

export async function getCoverage(dir: string): Promise<CoverageResult> {
  const config = await loadConfig(dir);
  const { specFiles, codeFiles } = await discoverFiles(dir, config);

  // Collect all sections
  const allSections: Section[] = [];
  for (const file of specFiles) {
    const content = await readFile(file, 'utf-8');
    const sections = parseMarkdownSections(content, file);
    allSections.push(...sections);
  }

  // Collect all bindings
  const allBindings: Binding[] = [];
  for (const file of codeFiles) {
    const content = await readFile(file, 'utf-8');
    const bindings = parseBindings(content, file);
    allBindings.push(...bindings);
  }

  // Map sections to their bindings
  const results = allSections.map((section) => ({
    section,
    bindings: allBindings.filter((b) => b.sectionId === section.id),
  }));

  const coveredSections = results.filter((r) => r.bindings.length > 0).length;

  return {
    sections: results,
    totalSections: allSections.length,
    coveredSections,
  };
}

export async function coverageCommand(dir: string): Promise<number> {
  const coverage = await getCoverage(dir);

  if (coverage.totalSections === 0) {
    console.log('No spec sections found.');
    return ExitCode.SUCCESS;
  }

  // Sort: uncovered first, then by section ID
  const sorted = [...coverage.sections].sort((a, b) => {
    const aCovered = a.bindings.length > 0;
    const bCovered = b.bindings.length > 0;
    if (aCovered !== bCovered) return aCovered ? 1 : -1;
    return a.section.id.localeCompare(b.section.id);
  });

  for (const { section, bindings } of sorted) {
    const relPath = relative(dir, section.file);
    if (bindings.length === 0) {
      console.log(`✗ ${section.id}`);
      console.log(`    ${relPath}:${section.line}`);
    } else {
      console.log(`✓ ${section.id} (${bindings.length} binding${bindings.length === 1 ? '' : 's'})`);
    }
  }

  const percentage = Math.round((coverage.coveredSections / coverage.totalSections) * 100);
  console.log();
  console.log(`Coverage: ${coverage.coveredSections}/${coverage.totalSections} sections (${percentage}%)`);

  return ExitCode.SUCCESS;
}
