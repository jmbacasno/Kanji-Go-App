import fs from 'node:fs';
import path from 'node:path';

export function readJson<T>(dir: string, file: string): T {
  return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as T;
}

export function writeJson(dir: string, file: string, data: unknown): void {
  fs.writeFileSync(path.join(dir, file), JSON.stringify(data), 'utf8');
}

export function toUnicodeHex(char: string): string {
  return (char.codePointAt(0) ?? 0).toString(16).padStart(5, '0');
}

export function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function addToCharMap<T>(
  map: Map<string, T[]>,
  text: string,
  value: T
): void {
  const seen = new Set<string>();
  for (const ch of text) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    let list = map.get(ch);
    if (!list) {
      list = [];
      map.set(ch, list);
    }
    list.push(value);
  }
}
