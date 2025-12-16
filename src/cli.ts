import { Command } from 'commander';
import { resolve } from 'path';
import { verifyCommand } from './commands/verify.js';
import { queryCommand } from './commands/query.js';
import { listCommand } from './commands/list.js';
import { updateCommand } from './commands/update.js';
import { coverageCommand } from './commands/coverage.js';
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
    .description('Validate all @spec: bindings, markdown links, and external references')
    .argument('[dir]', 'Directory to scan', '.')
    .option('--offline', 'Skip external URL verification')
    .option('--require-coverage', 'Fail if any spec section has no code bindings')
    .action(async (dir: string, options: { offline?: boolean; requireCoverage?: boolean }) => {
      try {
        const exitCode = await verifyCommand(resolve(dir), {
          offline: options.offline,
          requireCoverage: options.requireCoverage,
        });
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

  // @spec:cli.update
  program
    .command('update')
    .description('Fetch external URLs and update .speclink.lock')
    .argument('[url]', 'Specific URL to update (updates all if omitted)')
    .argument('[dir]', 'Directory to scan', '.')
    .action(async (url: string | undefined, dir: string) => {
      try {
        // Handle case where first arg is actually the dir (no URL specified)
        if (url && !url.startsWith('http')) {
          dir = url;
          url = undefined;
        }
        const exitCode = await updateCommand(resolve(dir), url);
        process.exit(exitCode);
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
        process.exit(ExitCode.INVALID_ARGS);
      }
    });

  // @spec:cli.coverage
  program
    .command('coverage')
    .description('Show which spec sections have code bindings')
    .argument('[dir]', 'Directory to scan', '.')
    .action(async (dir: string) => {
      try {
        const exitCode = await coverageCommand(resolve(dir));
        process.exit(exitCode);
      } catch (err) {
        console.error('Error:', err instanceof Error ? err.message : err);
        process.exit(ExitCode.INVALID_ARGS);
      }
    });

  return program;
}
