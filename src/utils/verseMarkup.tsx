import React from 'react';

export interface VerseMarkupFlags {
  italiciseBrackets?: boolean;
  paragraphMarks?: boolean;
}

export interface VerseMarkupSettings {
  italics: boolean;
  paragraphMarks: boolean;
}

const BRACKET_CONTENTS = /^\[([^\]]+)\]$/;
const ASTERISK_TOKEN = /(\*[^*]+\*)/;
const ASTERISK_CONTENTS = /^\*([^*]+)\*$/;
/** Bracket italics (opt-in) and *bold* (always). */
const MARKUP_TOKEN = /(\*[^*]+\*|\[[^\]]+\])/;

/** Muted grey used for verse numbers and translator italics in clipboard HTML. */
export const CLIPBOARD_MUTED_COLOR = '#808080';

/** Remove opted-in translator markers and *bold* wrappers for plain-text consumers. */
export function stripVerseMarkers(text: string, flags: VerseMarkupFlags = {}): string {
  let result = text;
  if (flags.paragraphMarks) {
    result = result.replace(/^#\s*/, '');
  }
  if (flags.italiciseBrackets) {
    result = result.replace(/\[([^\]]+)\]/g, '$1');
  }
  result = result.replace(/\*([^*]+)\*/g, '$1');
  return result;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function htmlWithLineBreaks(value: string): string {
  return escapeHtml(value).replace(/\r\n|\n|\r/g, '<br>');
}

function appendHtmlMarkup(
  html: string,
  part: string,
  flags: VerseMarkupFlags,
  settings: Pick<VerseMarkupSettings, 'italics'>
): string {
  const asterisk = ASTERISK_CONTENTS.exec(part);
  if (asterisk) {
    return `${html}<b>${htmlWithLineBreaks(asterisk[1])}</b>`;
  }

  if (flags.italiciseBrackets) {
    const bracket = BRACKET_CONTENTS.exec(part);
    if (bracket) {
      const words = escapeHtml(bracket[1]);
      return (
        html
        + (settings.italics
          ? `<i style="color:${CLIPBOARD_MUTED_COLOR};">${words}</i>`
          : words)
      );
    }
  }

  return html + htmlWithLineBreaks(part);
}

/**
 * HTML verse for clipboard: italicize bracket words when enabled. Paragraph marks are never copied.
 * `*text*` is always bold. Newlines become `<br>`.
 */
export function formatVerseHtml(
  text: string,
  flags: VerseMarkupFlags = {},
  settings: Pick<VerseMarkupSettings, 'italics'>
): string {
  const interpretBrackets = Boolean(flags.italiciseBrackets);
  const interpretParagraphs = Boolean(flags.paragraphMarks);

  let remaining = text;
  let html = '';

  if (interpretParagraphs && remaining.startsWith('#')) {
    remaining = remaining.slice(1).replace(/^\s*/, '');
  }

  const token = interpretBrackets ? MARKUP_TOKEN : ASTERISK_TOKEN;
  const parts = remaining.split(token);
  for (const part of parts) {
    if (!part) {
      continue;
    }
    html = appendHtmlMarkup(html, part, flags, settings);
  }

  return html;
}

function pushPlainWithBreaks(nodes: React.ReactNode[], text: string, keyStart: number): number {
  let key = keyStart;
  const pieces = text.split(/(\r\n|\n|\r)/);
  for (const piece of pieces) {
    if (!piece) {
      continue;
    }
    if (piece === '\r\n' || piece === '\n' || piece === '\r') {
      nodes.push(<br key={key++} />);
      continue;
    }
    nodes.push(piece);
  }
  return key;
}

/**
 * Render verse text, interpreting `#` / `[brackets]` only when the translation opts in.
 * `*text*` is bold for every translation. User settings control italics styling and pilcrows.
 */
export function renderVerseMarkers(
  text: string,
  flags: VerseMarkupFlags = {},
  settings: VerseMarkupSettings
): React.ReactNode {
  const interpretBrackets = Boolean(flags.italiciseBrackets);
  const interpretParagraphs = Boolean(flags.paragraphMarks);

  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  if (interpretParagraphs && remaining.startsWith('#')) {
    remaining = remaining.slice(1).replace(/^\s*/, '');
    if (settings.paragraphMarks) {
      nodes.push(
        <span key={key++} className="verse-paragraph-mark" aria-hidden="true">
          ¶
        </span>
      );
      nodes.push(' ');
    }
  }

  const token = interpretBrackets ? MARKUP_TOKEN : ASTERISK_TOKEN;
  const parts = remaining.split(token);
  for (const part of parts) {
    if (!part) {
      continue;
    }

    const asterisk = ASTERISK_CONTENTS.exec(part);
    if (asterisk) {
      nodes.push(
        <strong key={key++} className="verse-bold">
          {asterisk[1]}
        </strong>
      );
      continue;
    }

    if (interpretBrackets) {
      const bracket = BRACKET_CONTENTS.exec(part);
      if (bracket) {
        const words = bracket[1];
        if (settings.italics) {
          nodes.push(
            <span key={key++} className="verse-italics">
              {words}
            </span>
          );
        } else {
          nodes.push(words);
        }
        continue;
      }
    }

    key = pushPlainWithBreaks(nodes, part, key);
  }

  if (nodes.length === 0) {
    return '';
  }

  return nodes.length === 1 ? nodes[0] : <>{nodes}</>;
}

export function markupFlagsFromBible(bible: {
  italiciseBrackets?: boolean;
  paragraphMarks?: boolean;
} | null | undefined): VerseMarkupFlags {
  return {
    italiciseBrackets: Boolean(bible?.italiciseBrackets),
    paragraphMarks: Boolean(bible?.paragraphMarks),
  };
}
