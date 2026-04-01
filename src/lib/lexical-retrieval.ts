const STOP = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "is",
  "are",
  "was",
  "to",
  "for",
  "of",
  "in",
  "on",
  "with",
  "at",
  "by",
  "it",
  "this",
  "that",
  "as",
  "be",
  "from",
  "your",
  "you",
  "i",
  "we",
  "my",
  "me",
]);

function termFreq(text: string): Map<string, number> {
  const words = text.toLowerCase().match(/[\w']{2,}/g) ?? [];
  const tf = new Map<string, number>();
  for (const w of words) {
    if (STOP.has(w)) continue;
    tf.set(w, (tf.get(w) ?? 0) + 1);
  }
  return tf;
}

/** Lightweight BM25-ish overlap score (no embeddings; works with Anthropic-only keys). */
export function lexicalScore(query: string, document: string): number {
  const qTf = termFreq(query);
  if (qTf.size === 0) return 0;
  const dTf = termFreq(document);
  let score = 0;
  for (const [term, qCount] of qTf) {
    const dCount = dTf.get(term) ?? 0;
    if (dCount > 0) {
      score += (1 + Math.log(1 + dCount)) * (1 + Math.log(1 + qCount));
    }
  }
  const ql = query.trim().toLowerCase();
  const dl = document.toLowerCase();
  if (ql.length > 4 && dl.includes(ql)) {
    score += 6;
  }
  return score;
}
