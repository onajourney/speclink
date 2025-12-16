import { Command } from 'commander';
import { resolve } from 'path';
import { verifyCommand } from './commands/verify.js';
import { queryCommand } from './commands/query.js';
import { listCommand } from './commands/list.js';
import { ExitCode } from './core/types.js';

// @spec:cli
export function createCli(): Command {
  const program = new Command();

  program
    .name('speclink')
    .description('A CLI tool that links documentation to code')
    .version('1.0.0');

  // @spec:cli.verify
  program
    .command('verify')
    .description('Validate all @spec: bindings and markdown links')
    .argument('[dir]', 'Directory to scan', '.')
    .action(async (dir: string) => {
      try {
        const exitCode = await verifyCommand(resolve(dir));
        process.exit(exitCode);
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
        process.exit(ExitCode.INVALID_ARGS);
      }
    });

  // @spec:cli.query
  program
    .command('query')
    .description('Find code bindings for a section')
    .argument('<section-id>', 'Section ID or glob pattern (e.g., "auth.*")')
    .argument('[dir]', 'Directory to scan', '.')
    .action(async (sectionId: string, dir: string) => {
      try {
        const exitCode = await queryCommand(sectionId, resolve(dir));
        process.exit(exitCode);
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
        process.exit(ExitCode.INVALID_ARGS);
      }
    });

  // @spec:cli.list
  program
    .command('list')
    .description('List all sections in spec files')
    .argument('[dir]', 'Directory to scan', '.')
    .action(async (dir: string) => {
      try {
        const exitCode = await listCommand(resolve(dir));
        process.exit(exitCode);
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
        process.exit(ExitCode.INVALID_ARGS);
      }
    });

  return program;
}
