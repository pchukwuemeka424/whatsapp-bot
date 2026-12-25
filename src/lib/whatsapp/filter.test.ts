import { describe, expect, it } from "vitest";
import { applyFilter, DEFAULT_REPLACEMENT, escapeRegex, matches, renderTemplate, type FilterRule } from "./filter";

const rule = (word: string, overrides: Partial<FilterRule> = {}): FilterRule => ({
  id: word,
  word,
  exactMatch: false,
  caseSensitive: false,
  action: "block",
  ...overrides,
});

describe("matches", () => {
  it("is case-insensitive by default", () => {
    expect(matches(rule("spam"), "This is SPAM")).toBe(true);
  });

  it("respects case sensitivity", () => {
    expect(matches(rule("spam", { caseSensitive: true }), "This is SPAM")).toBe(false);
    expect(matches(rule("spam", { caseSensitive: true }), "This is spam")).toBe(true);
  });

  it("matches substrings unless exactMatch is set", () => {
    expect(matches(rule("ass"), "classic")).toBe(true);
    expect(matches(rule("ass", { exactMatch: true }), "classic")).toBe(false);
    expect(matches(rule("ass", { exactMatch: true }), "what an ass!")).toBe(true);
  });

  it("uses Unicode-aware word boundaries", () => {
    expect(matches(rule("café", { exactMatch: true }), "le café noir")).toBe(true);
    expect(matches(rule("caf", { exactMatch: true }), "le café noir")).toBe(false);
  });

  it("treats regex characters literally", () => {
    expect(matches(rule("a.b"), "axb")).toBe(false);
    expect(matches(rule("a.b"), "a.b")).toBe(true);
    expect(matches(rule("(x)"), "say (x) now")).toBe(true);
  });

  it("never matches an empty word", () => {
    expect(matches(rule(""), "anything")).toBe(false);
  });
});

describe("applyFilter", () => {
  it("passes clean text through", () => {
    const result = applyFilter([rule("spam")], "hello there");
    expect(result.blocked).toBe(false);
    expect(result.violations).toHaveLength(0);
    expect(result.processedText).toBe("hello there");
  });

  it("lets a block rule win over warnings and replacements", () => {
    const rules = [
      rule("darn", { action: "warn" }),
      rule("heck", { action: "replace" }),
      rule("spam", { action: "block" }),
    ];
    const result = applyFilter(rules, "darn heck spam");
    expect(result.blocked).toBe(true);
    expect(result.blockedBy?.word).toBe("spam");
    expect(result.violations).toHaveLength(3);
    expect(result.processedText).toBe("darn heck spam");
  });

  it("collects warnings without blocking", () => {
    const result = applyFilter([rule("darn", { action: "warn" })], "oh darn");
    expect(result.blocked).toBe(false);
    expect(result.warnings.map((r) => r.word)).toEqual(["darn"]);
  });

  it("replaces every occurrence, with a default replacement", () => {
    const result = applyFilter(
      [rule("heck", { action: "replace" }), rule("dang", { action: "replace", replacementText: "***" })],
      "Heck, heck and dang",
    );
    expect(result.processedText).toBe(`${DEFAULT_REPLACEMENT}, ${DEFAULT_REPLACEMENT} and ***`);
  });

  it("does not interpret $ patterns in replacement text", () => {
    const result = applyFilter([rule("x", { action: "replace", replacementText: "$&$&" })], "x");
    expect(result.processedText).toBe("$&$&");
  });

  it("ignores whitespace-only text", () => {
    expect(applyFilter([rule(" ")], "   ").violations).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeRegex("a+b*c?")).toBe("a\\+b\\*c\\?");
  });

  it("renders known placeholders and keeps unknown ones", () => {
    expect(renderTemplate("Blocked {word} at {time} {other}", { word: "spam", time: "10:00" })).toBe(
      "Blocked spam at 10:00 {other}",
    );
  });
});
