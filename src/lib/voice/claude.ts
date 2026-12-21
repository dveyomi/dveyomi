import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { testClockOn } from "@/lib/clock";
import { buildVoicePrompt, VOICE_SCHEMA, type VoiceContext } from "./entries";
import { readEntriesForTest } from "./testReader";

/** The local design audit (test clock on a local stack) with no key reads with a stand-in, never Claude. */
const standIn = () => !process.env.ANTHROPIC_API_KEY && testClockOn();

/** Voice entries need an Anthropic API key in the server's environment (set in Vercel). */
export function voiceEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY) || standIn();
}

/** Asks Claude to read what was said into entries. "refused" when Claude declines; the raw answer otherwise. */
export async function readEntriesWithClaude(text: string, ctx: VoiceContext): Promise<unknown | "refused"> {
  if (standIn()) return readEntriesForTest(text, ctx);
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
