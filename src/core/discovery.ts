import fg from 'fast-glob';
import ignore from 'ignore';
import { readFile } from 'fs/promises';
import { join, relative } from 'path';
import { Config, DEFAULT_IGNORES, normalizeCodePaths } from './types.js';

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---/;

// @spec:discovery.specs
async function isSpecFile(filePath: string): Promise<boolean> {
  try {
    const content = await readFile(filePath, 'utf-8');
    const match = content.match(FRONTMATTER_REGEX);
    if (!match) return false;
    return match[1].includes('spec:');
  } catch {
    return false;
  }
}

// @spec:discovery.ignore
async function loadGitignore(dir: string): Promise<ReturnType<typeof ignore>> {
  const ig = ignore();
  ig.add(DEFAULT_IGNORES);

  try {
    const gitignorePath = join(dir, '.gitignore');
    const content = await readFile(gitignorePath, 'utf-8');
    ig.add(content);
  } catch {
    // No .gitignore file
  }

  return ig;
}

export interface DiscoveryResult {
  specFiles: string[];
  codeFiles: string[];
}

// @spec:discovery
export async function discoverFiles(dir: string, config: Config): Promise<DiscoveryResult> {
  const ig = await loadGitignore(dir);
  config.ignore.forEach((pattern) => ig.add(pattern));

  // Find all markdown files
  const specsDir = join(dir, config.specs);
  const mdFiles = await fg('**/*.md', {
    cwd: specsDir,
    absolute: true,
    ignore: DEFAULT_IGNORES,
  });

  // Filter to only spec files (those with spec: in frontmatter)
  const specFileChecks = await Promise.all(
    mdFiles.map(async (file) => ({
      file,
      isSpec: await isSpecFile(file),
    }))
  );
  const specFiles = specFileChecks.filter((r) => r.isSpec).map((r) => r.file);

  // Find all code files from all code paths
  const codePaths = normalizeCodePaths(config.code);
  const extPattern = config.extensions.map((e) => e.replace('.', '')).join(',');
  const codePattern = `**/*.{${extPattern}}`;

  const allCodeFiles: string[] = [];
  for (const codePath of codePaths) {
    const codeDir = join(dir, codePath);
    const files = await fg(codePattern, {
      cwd: codeDir,
      absolute: true,
      ignore: DEFAULT_IGNORES,
    });
    allCodeFiles.push(...files);
  }

  // Deduplicate files (in case paths overlap)
  const uniqueCodeFiles = [...new Set(allCodeFiles)];

  // Apply gitignore and config ignore patterns
  const codeFiles = uniqueCodeFiles.filter((file) => {
    const rel = relative(dir, file);
    return !ig.ignores(rel);
  });

  return { specFiles, codeFiles };
}
