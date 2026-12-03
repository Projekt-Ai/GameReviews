// Decides whether a new public comment goes up immediately or waits in "held".

// Links: full URLs, www., or a bare domain on a common spam TLD.
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|ru|xyz|io|info|top|shop|biz|site|online)\b/i;

// Words that hold a comment for review (never delete it). Matched as whole words, any case.
// Keep it short: game talk is full of words like "loan" (Animal Crossing) or "kill".
const BLOCKLIST = [
  'viagra', 'casino', 'bitcoin', 'forex', 'escort', 'porn',
];
// String.raw keeps \b as a word boundary; in a plain template literal it becomes a backspace character.
const BLOCKED = new RegExp(String.raw`\b(${BLOCKLIST.join('|')})\b`, 'i');

export function holdReason(name, body) {
  const text = `${name}\n${body}`;
  if (LINK.test(text)) return 'link';
  if (BLOCKED.test(text)) return 'blocklist';
  return null;
}
