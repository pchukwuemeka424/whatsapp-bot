export type FilterAction = "block" | "warn" | "replace";

export interface FilterRule {
  id: string;
  word: string;
  exactMatch: boolean;
  caseSensitive: boolean;
  action: FilterAction;
  replacementText?: string | null;
}

export interface FilterResult {
  blocked: boolean;
  blockedBy: FilterRule | null;
  warnings: FilterRule[];
  replacements: FilterRule[];
  violations: FilterRule[];
  processedText: string;
}

export const DEFAULT_REPLACEMENT = "[CENSORED]";

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Unicode-aware word boundaries: `\b` only understands ASCII word characters.
export function buildPattern(rule: Pick<FilterRule, "word" | "exactMatch" | "caseSensitive">): RegExp {
  const body = escapeRegex(rule.word);
  const source = rule.exactMatch ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body;
  return new RegExp(source, rule.caseSensitive ? "gu" : "giu");
}

export function matches(rule: FilterRule, text: string): boolean {
  if (!rule.word) return false;
  return buildPattern(rule).test(text);
}

/**
 * Evaluates every rule against the text. Any "block" match wins over warnings and
 * replacements; otherwise all replacements are applied to every occurrence.
 */
export function applyFilter(rules: FilterRule[], text: string): FilterResult {
  const violations = text.trim() ? rules.filter((rule) => matches(rule, text)) : [];
  const blockedBy = violations.find((rule) => rule.action === "block") ?? null;
  const warnings = violations.filter((rule) => rule.action === "warn");
  const replacements = violations.filter((rule) => rule.action === "replace");

  let processedText = text;
  if (!blockedBy) {
    for (const rule of replacements) {
      processedText = processedText.replace(buildPattern(rule), () => rule.replacementText || DEFAULT_REPLACEMENT);
    }
  }

  return { blocked: blockedBy !== null, blockedBy, warnings, replacements, violations, processedText };
}

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
}
