// Names for the files Grillado writes into a project (plan 010): a plan in the plans folder and a
// decision record in docs/adr are both `NNNN-<slug>.md`, numbered in the order they were written.
// Pure: the folder's listing comes in, a name comes out.

/** A file-name slug of a title: ASCII, lower case, hyphens, cut at a word. "" when nothing is left. */
export function slugOf(title: string, max = 60): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^\s*plan\s*:\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max);
  const word = cut.lastIndexOf("-");
  return (word >= max / 2 ? cut.slice(0, word) : cut).replace(/-+$/, "");
}

// Three to six digits, then the name. A date at the start (2026-11-28-notes.md) is not a number of this kind.
const NUMBERED = /^(\d{3,6})-(?!\d{2}-\d{2}(\D|$)).*\.md$/;
const DEFAULT_WIDTH = 4;

/**
 * The next `NNNN-<slug>.md` for a folder holding `existing`: one past its highest number, in the
 * width the folder already uses (four digits when it has no numbered file). `fallback` names a
 * title that left no slug.
 */
export function nextNumberedName(existing: string[], slug: string, fallback: string): string {
  let highest = 0;
  let width = DEFAULT_WIDTH;
  for (const name of existing) {
    const m = NUMBERED.exec(name);
    if (!m) continue;
    const n = Number(m[1]);
    if (n >= highest) {
      highest = n;
      width = m[1].length;
    }
  }
  const next = String(highest + 1);
  return `${next.padStart(Math.max(width, next.length), "0")}-${slug || fallback}.md`;
}
