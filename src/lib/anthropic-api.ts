/** Default: Claude Haiku (fast). Override with `ANTHROPIC_MODEL` if your org uses a different id. */
const HAIKU_MODEL =
  process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-4-5-20251001";

/**
 * Anthropic Messages API. `messages` must start with a `user` turn.
 */
export async function anthropicChat(
  apiKey: string,
  system: string,
  messages: { role: "user" | "assistant"; content: string }[]
): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: HAIKU_MODEL,
      max_tokens: 8192,
      system,
      messages,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic ${res.status}: ${err}`);
  }

  const json = (await res.json()) as {
    content?: { type: string; text?: string }[];
  };
  const blocks = json.content;
  if (!Array.isArray(blocks)) {
    throw new Error("Anthropic: empty response");
  }
  const text = blocks
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("");
  if (!text) {
    throw new Error("Anthropic: no text in response");
  }
  return text;
}
