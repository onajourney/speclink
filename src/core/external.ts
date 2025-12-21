import { createHash } from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';
import { FetcherConfig } from './types.js';

const execAsync = promisify(exec);

export interface FetchResult {
  success: boolean;
  hash?: string;
  error?: string;
}

// Strip HTML tags and normalize whitespace to get text content
function extractTextContent(html: string): string {
  return html
    // Remove script and style tags with their content
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common HTML entities
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashContent(content: string): string {
  const hash = createHash('sha256');
  hash.update(content);
  return 'sha256:' + hash.digest('hex');
}

/**
 * Check if a URL should use the custom fetcher based on domain matching
 */
function shouldUseCustomFetcher(url: string, fetcher?: FetcherConfig): boolean {
  if (!fetcher?.domains?.length) return false;

  try {
    const urlObj = new URL(url);
    return fetcher.domains.some(domain =>
      urlObj.hostname === domain || urlObj.hostname.endsWith('.' + domain)
    );
  } catch {
    return false;
  }
}

/**
 * Fetch content using custom fetcher command (for JS-rendered pages)
 */
async function fetchWithCustomCommand(url: string, command: string): Promise<FetchResult> {
  try {
    // Execute the custom fetcher command with the URL as argument
    const { stdout, stderr } = await execAsync(`${command} "${url}"`, {
      timeout: 120000, // 2 minute timeout
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });

    if (stderr && !stdout) {
      return {
        success: false,
        error: stderr.trim(),
      };
    }

    const content = stdout.trim();
    if (!content) {
      return {
        success: false,
        error: 'Custom fetcher returned empty content',
      };
    }

    const hash = hashContent(content);
    return {
      success: true,
      hash,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Fetch content using standard HTTP fetch
 */
async function fetchWithHttp(url: string): Promise<FetchResult> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SpecLink/1.0 (https://github.com/onajourney/speclink)',
        'Accept': 'text/html,application/xhtml+xml,text/plain,*/*',
      },
    });

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const html = await response.text();
    const textContent = extractTextContent(html);
    const hash = hashContent(textContent);

    return {
      success: true,
      hash,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Fetch URL content and compute hash
 * Uses custom fetcher for configured domains (e.g., JS-rendered pages)
 */
export async function fetchAndHash(url: string, fetcher?: FetcherConfig): Promise<FetchResult> {
  if (shouldUseCustomFetcher(url, fetcher)) {
    return fetchWithCustomCommand(url, fetcher!.command);
  }
  return fetchWithHttp(url);
}
