import { describe, expect, it } from "vitest";
import { ilikePattern, isUuid, orEq, orIlike, quoteFilterValue, searchQuery, uuidInList } from "./db";

describe("searchQuery", () => {
  it("trims, strips control characters, and caps length", () => {
    expect(searchQuery("  hello\nworld  ")).toBe("helloworld");
    expect(searchQuery("x".repeat(120))?.length).toBe(80);
    expect(searchQuery("   ")).toBeNull();
    expect(searchQuery(null)).toBeNull();
  });
});

describe("orIlike", () => {
  it("quotes the pattern so PostgREST operators stay literal", () => {
    const filter = orIlike(["content", "from"], `foo",id.eq.1,bar`);
    expect(filter).toBe(`content.ilike."%foo\\",id.eq.1,bar%",from.ilike."%foo\\",id.eq.1,bar%"`);
  });

  it("escapes LIKE wildcards", () => {
    expect(orIlike(["word"], "100%_off")).toBe('word.ilike."%100\\\\%\\\\_off%"');
  });

  it("rejects unsafe column names", () => {
    expect(() => orIlike(["content;drop"], "x")).toThrow(/Unsafe column name/);
  });
});

describe("orEq", () => {
  it("quotes values used in registration lookups", () => {
    expect(orEq([{ column: "email", value: `a"b@example.com` }, { column: "username", value: "jane" }])).toBe(
      `email.eq."a\\"b@example.com",username.eq."jane"`,
    );
  });
});

describe("ilikePattern", () => {
  it("escapes wildcards after sanitizing", () => {
    expect(ilikePattern("a%b")).toBe("%a\\%b%");
  });
});

describe("uuid helpers", () => {
  const id = "550e8400-e29b-41d4-a716-446655440000";

  it("accepts RFC UUIDs and rejects injected lists", () => {
    expect(isUuid(id)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("550e8400-e29b-41d4-a716-446655440000,id.eq.1")).toBe(false);
    expect(uuidInList([id])).toBe(`(${id})`);
    expect(() => uuidInList([`${id},evil`])).toThrow(/Invalid UUID/);
  });
});

describe("quoteFilterValue", () => {
  it("escapes quotes and backslashes", () => {
    expect(quoteFilterValue(`a\\b"c`)).toBe(`"a\\\\b\\"c"`);
  });
});
