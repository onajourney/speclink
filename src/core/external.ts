import { createHash } from 'crypto';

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

export async function fetchAndHash(url: string): Promise<FetchResult> {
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
