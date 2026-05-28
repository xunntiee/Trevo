import { generateApiKey, hashApiKey, normalizeIp, parseCsvList } from "@/lib/api-key";

describe("api-key helpers", () => {
  it("generates a Trevo-style API key and prefix", () => {
    const generated = generateApiKey();

    expect(generated.rawKey).toMatch(/^trv_[a-f0-9]{48}$/);
    expect(generated.keyPrefix).toHaveLength(12);
    expect(generated.keyPrefix).toBe(generated.rawKey.slice(0, 12));
  });

  it("hashes the same key deterministically", () => {
    const first = hashApiKey("trv_demo_key");
    const second = hashApiKey("trv_demo_key");
    const third = hashApiKey("trv_other_key");

    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(third).not.toBe(first);
  });

  it("parses CSV lists by trimming and removing empty items", () => {
    expect(parseCsvList(null)).toEqual([]);
    expect(parseCsvList(" products , orders,, customers ")).toEqual([
      "products",
      "orders",
      "customers",
    ]);
  });

  it("normalizes IPv4-mapped IPv6 addresses", () => {
    expect(normalizeIp("::ffff:127.0.0.1")).toBe("127.0.0.1");
    expect(normalizeIp("192.168.1.10")).toBe("192.168.1.10");
  });
});
