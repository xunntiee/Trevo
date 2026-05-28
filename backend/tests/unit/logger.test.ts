import { redact } from "@/lib/logger";

describe("redact", () => {
  it("redacts sensitive keys without mutating the original object", () => {
    const original = {
      email: "demo@trevo.vn",
      password: "TrevoDemo123!",
      apiKeyValue: "trv_secret",
      Authorization: "Bearer token",
      nested: {
        token: "kept-because-redact-is-shallow",
      },
    };

    const redacted = redact(original);

    expect(redacted).toEqual({
      email: "demo@trevo.vn",
      password: "[REDACTED]",
      apiKeyValue: "[REDACTED]",
      Authorization: "[REDACTED]",
      nested: original.nested,
    });
    expect(original.password).toBe("TrevoDemo123!");
    expect(original.apiKeyValue).toBe("trv_secret");
  });

  it("supports custom sensitive field matching", () => {
    const result = redact(
      {
        sessionId: "sess_123",
        requestId: "req_456",
      },
      ["session"]
    );

    expect(result).toEqual({
      sessionId: "[REDACTED]",
      requestId: "req_456",
    });
  });
});
