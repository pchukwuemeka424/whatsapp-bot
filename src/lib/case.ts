// Postgres columns are snake_case; the app works with camelCase objects.

type Row = Record<string, unknown>;

const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const toSnake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export function camelize<T>(row: Row): T {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [toCamel(key), value])) as T;
}

export function camelizeAll<T>(rows: Row[] | null | undefined): T[] {
  return (rows ?? []).map((row) => camelize<T>(row));
}

/** Converts a camelCase patch to column names, dropping undefined values. */
export function snakeify(patch: object): Row {
  return Object.fromEntries(
    Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [toSnake(key), value]),
  );
}
