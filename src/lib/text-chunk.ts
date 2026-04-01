/** Character-based chunking for embeddings (keeps under typical token limits). */
export function splitIntoChunks(
  text: string,
  maxChars = 1800,
  overlap = 200
): string[] {
  const t = text.trim();
  if (!t) return [];
  if (t.length <= maxChars) return [t];
  const chunks: string[] = [];
  let i = 0;
  while (i < t.length) {
    const end = Math.min(i + maxChars, t.length);
    chunks.push(t.slice(i, end));
    if (end >= t.length) break;
    i = Math.max(0, end - overlap);
  }
  return chunks;
}
