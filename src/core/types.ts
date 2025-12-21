// @spec:model.section
export interface Section {
  id: string;
  file: string;
  line: number;
  title: string;
}

// @spec:model.binding
export interface Binding {
  sectionId: string;
  file: string;
  line: number;
  content: string;
}

// @spec:model.ref
export interface Reference {
  targetId: string;
  file: string;
  line: number;
  isExternal: boolean;
  targetFile?: string;
}

// External URL reference (external:https://...)
export interface ExternalReference {
  url: string;
  file: string;
  line: number;
  linkText: string;
}

// Lockfile entry for external URL
export interface LockfileEntry {
  hash: string;
  fetched: string; // ISO timestamp
}

// Full lockfile structure
export interface Lockfile {
  external: Record<string, LockfileEntry>;
}

// Custom fetcher configuration for JS-rendered pages
export interface FetcherConfig {
  /** Command to execute for fetching (receives URL as argument) */
  command: string;
  /** Domains that should use this custom fetcher */
  domains: string[];
}

// @spec:config
export interface Config {
  specs: string;
  code: string | string[];
  extensions: string[];
  ignore: string[];
  /** Optional custom fetcher for JS-rendered documentation pages */
  fetcher?: FetcherConfig;
}

export const DEFAULT_CONFIG: Config = {
  specs: '.',
  code: ['.'],
  extensions: ['.ts', '.js', '.py', '.go', '.rs', '.c', '.cpp', '.h', '.java', '.rb', '.swift', '.kt'],
  ignore: [],
};

// Helper to normalize code paths to array
export function normalizeCodePaths(code: string | string[]): string[] {
  return Array.isArray(code) ? code : [code];
}

// @spec:discovery.ignore
export const DEFAULT_IGNORES = ['node_modules', 'vendor', '.git', 'dist', 'build'];

// @spec:exit
export const ExitCode = {
  SUCCESS: 0,
  BROKEN_LINKS: 1,
  INVALID_ARGS: 2,
} as const;

export interface VerifyResult {
  valid: boolean;
  brokenBindings: Array<{ binding: Binding; reason: string }>;
  brokenReferences: Array<{ reference: Reference; reason: string }>;
  brokenExternalRefs: Array<{ ref: ExternalReference; reason: string }>;
}
