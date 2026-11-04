// The caption's extra lines, edited from the studio: the location keywords line (always
// English, for Instagram search) and the news source line. Both live in the caption text, so
// what's on screen is exactly what's posted. Mirrors app/services/caption_keywords.py.
export const KEYWORDS_MARK = '📍';
export const MAX_KEYWORDS = 8;
const ENGLISH = /^[A-Za-z0-9][A-Za-z0-9 .,&'()/-]*$/;

export const isEnglishKeyword = (text) => ENGLISH.test((text || '').trim());

const lines = (caption) => (caption || '').split('\n');
const isKeywordsLine = (line) => line.trim().startsWith(KEYWORDS_MARK);
// Lines dropped from the middle can leave three or more line breaks; keep at most one blank line.
const tidy = (text) => text.replace(/\n{3,}/g, '\n\n').trim();

export function captionKeywords(caption) {
  const line = lines(caption).find(isKeywordsLine);
  if (!line) return [];
  return line.trim().slice(KEYWORDS_MARK.length).split('|').map((k) => k.trim()).filter(Boolean);
}

// The caption with its keywords line set to `keywords`: replaced where it is, added at the
// end when there was none, removed when the list is empty.
export function withKeywords(caption, keywords) {
  const line = keywords.length ? `${KEYWORDS_MARK} ${keywords.join(' | ')}` : null;
  const all = lines(caption);
  const at = all.findIndex(isKeywordsLine);
  if (at >= 0) {
    if (line) all[at] = line;
    else all.splice(at, 1);
    return tidy(all.join('\n'));
  }
  return line ? `${(caption || '').trimEnd()}\n\n${line}` : caption;
}

export const hasSource = (caption, source) => Boolean(source) && lines(caption).some((l) => l.trim() === source);

// The caption with the source line in (`on`) or out. Added at the end, above nothing else.
export function withSource(caption, source, on) {
  if (!source || on === hasSource(caption, source)) return caption;
  if (!on) return tidy(lines(caption).filter((l) => l.trim() !== source).join('\n'));
  return `${(caption || '').trimEnd()}\n\n${source}`;
}
