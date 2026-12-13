import { describe, expect, it } from "vitest";
import { voiceFailure } from "./errors";

// Shapes as the Anthropic SDK throws them: an APIError with a status and the API's message.
const apiError = (status: number, message: string) => Object.assign(new Error(`${status} ${message}`), { status });

describe("voiceFailure", () => {
  it("spots an account with no credit left", () => {
    expect(
      voiceFailure(apiError(400, "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.")),
    ).toBe("noCredit");
  });

  it("spots a key that isn't valid or was revoked", () => {
    expect(voiceFailure(apiError(401, "invalid x-api-key"))).toBe("badKey");
    expect(voiceFailure(apiError(403, "permission denied"))).toBe("badKey");
  });

  it("treats anything else as a passing problem", () => {
    expect(voiceFailure(apiError(400, "messages: too long"))).toBe("other");
    expect(voiceFailure(apiError(529, "overloaded"))).toBe("other");
    expect(voiceFailure(new Error("fetch failed"))).toBe("other");
    expect(voiceFailure("??")).toBe("other");
  });
});
