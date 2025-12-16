import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { Lockfile, LockfileEntry } from './types.js';

const LOCKFILE_NAME = '.speclink.lock';

export async function loadLockfile(dir: string): Promise<Lockfile> {
  const lockfilePath = join(dir, LOCKFILE_NAME);

  try {
    const content = await readFile(lockfilePath, 'utf-8');
    const parsed = parseYaml(content) as Lockfile | null;
    return {
      external: parsed?.external ?? {},
    };
  } catch {
    // No lockfile exists yet
    return { external: {} };
  }
}

export async function saveLockfile(dir: string, lockfile: Lockfile): Promise<void> {
  const lockfilePath = join(dir, LOCKFILE_NAME);
  const content = stringifyYaml(lockfile, { lineWidth: 0 });
  await writeFile(lockfilePath, content, 'utf-8');
}

export function getLockfileEntry(lockfile: Lockfile, url: string): LockfileEntry | undefined {
  return lockfile.external[url];
}

export function setLockfileEntry(lockfile: Lockfile, url: string, entry: LockfileEntry): void {
  lockfile.external[url] = entry;
}
