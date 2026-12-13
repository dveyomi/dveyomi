import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { buildVoicePrompt, VOICE_SCHEMA, type VoiceContext } from "./entries";

/** Voice entries need an Anthropic API key in the server's environment (set in Vercel). */
export function voiceEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Asks Claude to read what was said into entries. "refused" when Claude declines; the raw answer otherwise. */
export async function readEntriesWithClaude(text: string, ctx: VoiceContext): Promise<unknown | "refused"> {
  const client = new Anthropic();
  const { system, user } = buildVoicePrompt(text, ctx);
  const response = await client.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort: "low", format: jsonSchemaOutputFormat(VOICE_SCHEMA) },
  });
  if (response.stop_reason === "refusal") return "refused";
  return response.parsed_output;
}
