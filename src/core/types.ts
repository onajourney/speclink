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

// @spec:config
export interface Config {
  specs: string;
  code: string;
  extensions: string[];
  ignore: string[];
}

export const DEFAULT_CONFIG: Config = {
  specs: '.',
  code: '.',
  extensions: ['.ts', '.js', '.py', '.go', '.rs', '.c', '.cpp', '.h', '.java', '.rb', '.swift', '.kt'],
  ignore: [],
};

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
}
