/**
 * Find the first http(s) link in pasted text, e.g. a share message like
 * "Check out this place I found on Expedia. https://expe.onelink.me/x".
 * Trailing punctuation that ends the sentence is not part of the link.
 * Returns the normalized URL, or null when there is no link.
 */
export function parseStayUrl(text: string): string | null {
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
    let candidate = match[0].replace(/[.,;:!?'"’”]+$/, "");
    // Drop an unmatched closing bracket, e.g. "(see https://x.com/a)".
    for (const [open, close] of [
      ["(", ")"],
      ["[", "]"],
      ["{", "}"],
    ]) {
      while (
        candidate.endsWith(close) &&
        candidate.split(close).length > candidate.split(open).length
      ) {
        candidate = candidate.slice(0, -1);
      }
    }
    try {
      const url = new URL(candidate);
      if (url.hostname.includes(".")) return url.toString();
    } catch {
      // Not a valid URL; try the next match.
    }
  }
  return null;
}
