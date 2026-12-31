import type {
  KanjiStrokeData,
  KanjiStrokeGroup,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '../../src/domain/entities/stroke.ts';

interface XmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: XmlElement[];
  text: string;
}

const MAX_COMPONENT_STROKES = 8;
const MAX_SPLIT_DEPTH = 4;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(raw)) !== null) {
    attrs[match[1]] = decodeXmlEntities(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

/**
 * Lightweight XML tree parser scoped to KanjiVG SVG files so the build script
 * runs in pure Node with zero external dependencies.
 */
function parseKanjiVgXmlTree(xml: string): XmlElement | null {
  const cleaned = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[\s\S]*?\]>/g, '')
    .replace(/<!DOCTYPE[^>]*>/g, '');

  const tokenRegex = /<\/?([A-Za-z_][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;
  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const full = match[0];
    if (match[4] !== undefined) {
      if (stack.length > 0) {
        stack[stack.length - 1].text += decodeXmlEntities(match[4]);
      }
      continue;
    }

    const tag = match[1].toLowerCase();
    const isClosing = full.startsWith('</');
    const isSelfClosing = match[3] === '/';

    if (isClosing) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const node: XmlElement = {
      tag,
      attrs: parseAttributes(match[2] ?? ''),
      children: [],
      text: '',
    };

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else if (!root) {
      root = node;
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function collectDescendantsByTag(node: XmlElement, tag: string, out: XmlElement[] = []): XmlElement[] {
  for (const child of node.children) {
    if (child.tag === tag) {
      out.push(child);
    }
    collectDescendantsByTag(child, tag, out);
  }
  return out;
}

function findFirstGroupByIdPrefix(node: XmlElement, prefix: string): XmlElement | null {
  for (const child of node.children) {
    if (child.tag === 'g' && (child.attrs.id ?? '').startsWith(prefix)) {
      return child;
    }
    const nested = findFirstGroupByIdPrefix(child, prefix);
    if (nested) return nested;
  }
  return null;
}

function normalizePosition(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const cleaned = trimmed.replace(/\d+$/, '').trim();
  return cleaned || undefined;
}

function collectStrokeIndices(
  node: XmlElement,
  pathIndexMap: WeakMap<XmlElement, number>
): number[] {
  const indices: number[] = [];
  for (const pathEl of collectDescendantsByTag(node, 'path')) {
    const idx = pathIndexMap.get(pathEl);
    if (idx !== undefined) {
      indices.push(idx);
    }
  }
  indices.sort((a, b) => a - b);
  return indices;
}

interface ParsedGroupEntry {
  element: string;
  position?: string;
  strokeIndices: number[];
  node: XmlElement;
  isSplit: boolean;
}

function unwrapSingleChildContainer(root: XmlElement): XmlElement {
  let container = root;
  for (let depth = 0; depth < 3; depth += 1) {
    const childGroups = container.children.filter((el) => el.tag === 'g');
    const hasDirectPath = container.children.some((el) => el.tag === 'path');
    if (childGroups.length !== 1 || hasDirectPath) {
      break;
    }
    container = childGroups[0];
  }
  return container;
}

function parseSiblingGroupEntries(
  container: XmlElement,
  pathIndexMap: WeakMap<XmlElement, number>
): ParsedGroupEntry[] {
  const entries: ParsedGroupEntry[] = [];
  const splitGroupIndex = new Map<string, number>();

  for (const child of container.children) {
    if (child.tag !== 'g') continue;
    const strokeIndices = collectStrokeIndices(child, pathIndexMap);
    if (strokeIndices.length === 0) continue;

    const element = child.attrs['kvg:element']?.trim() ?? '';
    const position = normalizePosition(child.attrs['kvg:position']);
    const part = child.attrs['kvg:part']?.trim() ?? '';
    const number = child.attrs['kvg:number']?.trim() ?? '';

    if (part && element) {
      const mergeKey = `${element}::${number}`;
      const existingIdx = splitGroupIndex.get(mergeKey);

      if (existingIdx !== undefined) {
        const existing = entries[existingIdx];
        existing.strokeIndices = Array.from(
          new Set([...existing.strokeIndices, ...strokeIndices])
        ).sort((a, b) => a - b);
        if (!existing.position && position) {
          existing.position = position;
        }
        existing.isSplit = true;
        continue;
      }

      splitGroupIndex.set(mergeKey, entries.length);
    }

    entries.push({
      element,
      ...(position ? { position } : {}),
      strokeIndices,
      node: child,
      isSplit: Boolean(part),
    });
  }

  return entries;
}

function collectGroupsFromContainer(
  container: XmlElement,
  pathIndexMap: WeakMap<XmlElement, number>,
  depth: number,
  fallbackPosition?: string
): KanjiStrokeGroup[] {
  const entries = parseSiblingGroupEntries(container, pathIndexMap);
  const result: KanjiStrokeGroup[] = [];

  for (const entry of entries) {
    const position = entry.position ?? fallbackPosition;
    const canTrySplit =
      !entry.isSplit &&
      entry.strokeIndices.length > MAX_COMPONENT_STROKES &&
      depth < MAX_SPLIT_DEPTH;

    if (canTrySplit) {
      const innerContainer = unwrapSingleChildContainer(entry.node);
      const hasDirectPath = innerContainer.children.some((el) => el.tag === 'path');
      const nestedGroups = innerContainer.children.filter((el) => el.tag === 'g');

      if (!hasDirectPath && nestedGroups.length >= 2) {
        const innerEntries = parseSiblingGroupEntries(innerContainer, pathIndexMap);
        if (innerEntries.length >= 2) {
          result.push(
            ...collectGroupsFromContainer(
              innerContainer,
              pathIndexMap,
              depth + 1,
              position
            )
          );
          continue;
        }
      }
    }

    result.push({
      element: entry.element,
      ...(position ? { position } : {}),
      strokeIndices: entry.strokeIndices,
    });
  }

  return result;
}

function extractComponentGroups(
  svgRoot: XmlElement,
  pathIndexMap: WeakMap<XmlElement, number>
): KanjiStrokeGroup[] {
  const strokePathsWrapper = findFirstGroupByIdPrefix(svgRoot, 'kvg:StrokePaths_');
  if (!strokePathsWrapper) return [];

  const firstChildGroup = strokePathsWrapper.children.find((el) => el.tag === 'g');
  const rootGroup = firstChildGroup ?? strokePathsWrapper;
  const container = unwrapSingleChildContainer(rootGroup);
  return collectGroupsFromContainer(container, pathIndexMap, 0);
}

/**
 * Parses a KanjiVG SVG string in Node with identical stroke and component-group
 * semantics to `KanjiVgCdnClient`.
 */
export function parseKanjiVgSvgNode(
  svgText: string,
  code: string
): KanjiStrokeData | null {
  const svgRoot = parseKanjiVgXmlTree(svgText);
  if (!svgRoot) return null;

  const pathIndexMap = new WeakMap<XmlElement, number>();
  const paths: KanjiVGStroke[] = [];
  for (const p of collectDescendantsByTag(svgRoot, 'path')) {
    const d = p.attrs.d ?? '';
    if (d.length === 0) continue;
    const idx = paths.length;
    pathIndexMap.set(p, idx);
    paths.push({
      id: p.attrs.id ?? `${code}-s${idx + 1}`,
      d,
      type: p.attrs['kvg:type'] ?? '',
    });
  }

  if (paths.length === 0) return null;

  const groups = extractComponentGroups(svgRoot, pathIndexMap);

  const nums: KanjiVGStrokeNumber[] = [];
  for (const textEl of collectDescendantsByTag(svgRoot, 'text')) {
    const transform = textEl.attrs.transform ?? '';
    const match = transform.match(/matrix\([^)]*\s+([\d.-]+)\s+([\d.-]+)\)/);
    const n = Number.parseInt(textEl.text.trim(), 10);
    if (match && Number.isFinite(n)) {
      nums.push({
        x: Number.parseFloat(match[1]),
        y: Number.parseFloat(match[2]),
        n,
      });
    }
  }

  return { code, paths, nums, groups };
}
