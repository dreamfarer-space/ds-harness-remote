/**
 * Structured composer quote helpers, selection extraction, send serialization,
 * and session-scoped draft persistence state.
 *
 * Pure ArkTS module (no @kit.* dependencies) so it can be unit-tested directly
 * alongside HarmonyOS runtime and UI layers.
 */

export function normalizeQuoteText(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim();
}

/**
 * Extract a trimmed quote from a text selection range.
 * Handles reversed drag ranges (start > end) and out-of-bounds indices safely.
 */
export function extractSelectedQuote(source: string, start: number, end: number): string {
  if (source.length === 0) {
    return '';
  }
  const safeStart: number = Number.isFinite(start) ? Math.floor(start) : 0;
  const safeEnd: number = Number.isFinite(end) ? Math.floor(end) : source.length;
  const lo: number = Math.max(0, Math.min(source.length, Math.min(safeStart, safeEnd)));
  const hi: number = Math.max(0, Math.min(source.length, Math.max(safeStart, safeEnd)));
  if (lo >= hi) {
    return '';
  }
  return normalizeQuoteText(source.slice(lo, hi));
}

export function normalizeQuoteList(quotes: string[]): string[] {
  const out: string[] = [];
  for (let i: number = 0; i < quotes.length; i += 1) {
    const normalized: string = normalizeQuoteText(quotes[i]);
    if (normalized.length > 0) {
      out.push(normalized);
    }
  }
  return out;
}

export function appendPendingQuote(quotes: string[], rawText: string): string[] {
  const normalized: string = normalizeQuoteText(rawText);
  if (normalized.length === 0) {
    return quotes;
  }
  return quotes.concat([normalized]);
}

export function removePendingQuoteAt(quotes: string[], index: number): string[] {
  if (index < 0 || index >= quotes.length) {
    return quotes;
  }
  const next: string[] = [];
  for (let i: number = 0; i < quotes.length; i += 1) {
    if (i !== index) {
      next.push(quotes[i]);
    }
  }
  return next;
}

export function toggleExpandedQuoteIndex(expanded: number[], index: number): number[] {
  if (index < 0) {
    return expanded;
  }
  const next: number[] = [];
  let found: boolean = false;
  for (let i: number = 0; i < expanded.length; i += 1) {
    if (expanded[i] === index) {
      found = true;
    } else {
      next.push(expanded[i]);
    }
  }
  if (!found) {
    next.push(index);
  }
  return next;
}

export function removeExpandedQuoteIndex(expanded: number[], removedIndex: number): number[] {
  const next: number[] = [];
  for (let i: number = 0; i < expanded.length; i += 1) {
    const current: number = expanded[i];
    if (current < removedIndex) {
      next.push(current);
    } else if (current > removedIndex) {
      next.push(current - 1);
    }
  }
  return next;
}

export function formatQuoteSummary(text: string, maxLength: number = 80): string {
  const compact: string = text.replace(/\s+/g, ' ').trim();
  if (maxLength <= 0 || compact.length <= maxLength) {
    return compact;
  }
  return compact.slice(0, maxLength) + '…';
}

export function formatBlockquote(text: string): string {
  const normalized: string = normalizeQuoteText(text);
  if (normalized.length === 0) {
    return '';
  }
  const lines: string[] = normalized.split('\n');
  const out: string[] = [];
  for (let i: number = 0; i < lines.length; i += 1) {
    out.push('> ' + lines[i]);
  }
  return out.join('\n');
}

/**
 * Serialize structured pending quotes + composer body into outgoing Markdown prompt text:
 * - No quotes: returns body unchanged.
 * - Quotes + non-empty body: `> ...\n\n<body text>` (multiple quotes separated by `\n\n`).
 * - Quotes + empty/whitespace body: `> ...` (no dangling blank lines).
 */
export function composePromptWithQuotes(quotes: string[], body: string): string {
  const blocks: string[] = [];
  for (let i: number = 0; i < quotes.length; i += 1) {
    const block: string = formatBlockquote(quotes[i]);
    if (block.length > 0) {
      blocks.push(block);
    }
  }
  if (blocks.length === 0) {
    return body;
  }
  const quotedPrefix: string = blocks.join('\n\n');
  if (body.trim().length === 0) {
    return quotedPrefix;
  }
  return quotedPrefix + '\n\n' + body;
}

export function canSendComposer(body: string, quotes: string[], imageCount: number): boolean {
  if (body.trim().length > 0 || imageCount > 0) {
    return true;
  }
  for (let i: number = 0; i < quotes.length; i += 1) {
    if (normalizeQuoteText(quotes[i]).length > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Session-keyed draft store for both plain text and structured pending quotes.
 */
export class SessionDraftStore {
  private texts: Record<string, string> = {};
  private quotes: Record<string, string[]> = {};

  load(texts: Record<string, string>, quotes: Record<string, string[]>): void {
    const nextTexts: Record<string, string> = {};
    const textKeys: string[] = Object.keys(texts);
    for (let i: number = 0; i < textKeys.length; i += 1) {
      const key: string = textKeys[i];
      const value: string = texts[key];
      if (key.length > 0 && value.trim().length > 0) {
        nextTexts[key] = value;
      }
    }
    const nextQuotes: Record<string, string[]> = {};
    const quoteKeys: string[] = Object.keys(quotes);
    for (let i: number = 0; i < quoteKeys.length; i += 1) {
      const key: string = quoteKeys[i];
      const normalized: string[] = normalizeQuoteList(quotes[key]);
      if (key.length > 0 && normalized.length > 0) {
        nextQuotes[key] = normalized;
      }
    }
    this.texts = nextTexts;
    this.quotes = nextQuotes;
  }

  textOf(sessionId: string): string {
    const value: string | undefined = this.texts[sessionId];
    return value === undefined ? '' : value;
  }

  quotesOf(sessionId: string): string[] {
    const list: string[] | undefined = this.quotes[sessionId];
    return list === undefined ? [] : list.slice();
  }

  hasDraft(sessionId: string): boolean {
    return this.textOf(sessionId).trim().length > 0 || this.quotesOf(sessionId).length > 0;
  }

  saveText(sessionId: string, text: string): Record<string, string> {
    if (sessionId.length === 0) {
      return this.textSnapshot();
    }
    const next: Record<string, string> = {};
    const keys: string[] = Object.keys(this.texts);
    for (let i: number = 0; i < keys.length; i += 1) {
      const key: string = keys[i];
      if (key !== sessionId) {
        next[key] = this.texts[key];
      }
    }
    if (text.trim().length > 0) {
      next[sessionId] = text;
    }
    this.texts = next;
    return this.textSnapshot();
  }

  saveQuotes(sessionId: string, quotes: string[]): Record<string, string[]> {
    if (sessionId.length === 0) {
      return this.quotesSnapshot();
    }
    const next: Record<string, string[]> = {};
    const keys: string[] = Object.keys(this.quotes);
    for (let i: number = 0; i < keys.length; i += 1) {
      const key: string = keys[i];
      if (key !== sessionId) {
        next[key] = this.quotes[key].slice();
      }
    }
    const normalized: string[] = normalizeQuoteList(quotes);
    if (normalized.length > 0) {
      next[sessionId] = normalized;
    }
    this.quotes = next;
    return this.quotesSnapshot();
  }

  clear(): void {
    this.texts = {};
    this.quotes = {};
  }

  textSnapshot(): Record<string, string> {
    const out: Record<string, string> = {};
    const keys: string[] = Object.keys(this.texts);
    for (let i: number = 0; i < keys.length; i += 1) {
      const key: string = keys[i];
      out[key] = this.texts[key];
    }
    return out;
  }

  quotesSnapshot(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    const keys: string[] = Object.keys(this.quotes);
    for (let i: number = 0; i < keys.length; i += 1) {
      const key: string = keys[i];
      out[key] = this.quotes[key].slice();
    }
    return out;
  }
}
