import { readFile } from 'fs/promises';
import { join } from 'path';
import { parse as parseYaml } from 'yaml';
import { Config, DEFAULT_CONFIG } from './types.js';

// @spec:config
export interface ConfigOverrides {
  specs?: string;
  code?: string | string[];
  extensions?: string[];
  ignore?: string[];
}

export async function loadConfig(dir: string, overrides?: ConfigOverrides): Promise<Config> {
  const configPath = join(dir, '.speclink.yaml');
  let fileConfig: Partial<Config> = {};

  try {
    const content = await readFile(configPath, 'utf-8');
    fileConfig = parseYaml(content) || {};
  } catch {
    // No config file, use defaults
  }

  return {
    specs: overrides?.specs ?? fileConfig.specs ?? DEFAULT_CONFIG.specs,
    code: overrides?.code ?? fileConfig.code ?? DEFAULT_CONFIG.code,
    extensions: overrides?.extensions ?? fileConfig.extensions ?? DEFAULT_CONFIG.extensions,
    ignore: [...DEFAULT_CONFIG.ignore, ...(fileConfig.ignore ?? []), ...(overrides?.ignore ?? [])],
  };
}
