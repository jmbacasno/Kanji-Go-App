import type {
  KanjiStrokeData,
  KanjiStrokeGroup,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '../../src/domain/entities/stroke.ts';

/**
 * Node shape produced by the `fast-xml-parser` adapter for KanjiVG SVGs.
 */
export interface KanjiVgXmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: KanjiVgXmlNode[];
  text: string;
}

const MAX_COMPONENT_STROKES = 8;
const MAX_SPLIT_DEPTH = 4;

function collectDescendantsByTag(
  node: KanjiVgXmlNode,
  tag: string,
  out: KanjiVgXmlNode[] = []
): KanjiVgXmlNode[] {
  for (const child of node.children) {
    if (child.tag === tag) {
      out.push(child);
    }
    collectDescendantsByTag(child, tag, out);
  }
  return out;
}

function findFirstGroupByIdPrefix(
  node: KanjiVgXmlNode,
  prefix: string
): KanjiVgXmlNode | null {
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
  node: KanjiVgXmlNode,
  pathIndexMap: WeakMap<KanjiVgXmlNode, number>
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
  node: KanjiVgXmlNode;
  isSplit: boolean;
}

function unwrapSingleChildContainer(root: KanjiVgXmlNode): KanjiVgXmlNode {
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
  container: KanjiVgXmlNode,
  pathIndexMap: WeakMap<KanjiVgXmlNode, number>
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
  container: KanjiVgXmlNode,
  pathIndexMap: WeakMap<KanjiVgXmlNode, number>,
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
  svgRoot: KanjiVgXmlNode,
  pathIndexMap: WeakMap<KanjiVgXmlNode, number>
): KanjiStrokeGroup[] {
  const strokePathsWrapper = findFirstGroupByIdPrefix(svgRoot, 'kvg:StrokePaths_');
  if (!strokePathsWrapper) return [];

  const firstChildGroup = strokePathsWrapper.children.find((el) => el.tag === 'g');
  const rootGroup = firstChildGroup ?? strokePathsWrapper;
  const container = unwrapSingleChildContainer(rootGroup);
  return collectGroupsFromContainer(container, pathIndexMap, 0);
}

/**
 * Extracts strokes, stroke numbers, and component groups from a parsed
 * KanjiVG SVG tree, merging split `kvg:part` siblings and recursively
 * splitting oversized components (> 8 strokes).
 */
export function parseKanjiVgTree(
  svgRoot: KanjiVgXmlNode,
  code: string
): KanjiStrokeData | null {
  const pathIndexMap = new WeakMap<KanjiVgXmlNode, number>();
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
