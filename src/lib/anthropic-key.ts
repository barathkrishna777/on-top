/** Workspace assistant: key from environment only (keep secrets in `.env`, never in the database). */
export function getAnthropicApiKey(): string | null {
  const k = process.env.ANTHROPIC_API_KEY?.trim();
  return k || null;
}
