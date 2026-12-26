import type {
  KanjiStrokeData,
  KanjiStrokeGroup,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '@/domain/entities/stroke';
import type { StrokeProvider } from '@/application/ports/providers/StrokeProvider';

const DEFAULT_KANJIVG_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji';

/**
 * Collects the global path indices (in true stroke order) contained inside a
 * KanjiVG `<g>` element.
 */
function collectStrokeIndices(
  node: Element,
  pathIndexMap: WeakMap<Element, number>
): number[] {
  const indices: number[] = [];
  for (const pathEl of node.querySelectorAll('path')) {
    const idx = pathIndexMap.get(pathEl);
    if (idx !== undefined) {
      indices.push(idx);
    }
  }
  indices.sort((a, b) => a - b);
  return indices;
}

/**
 * Strips numeric suffixes KanjiVG sometimes attaches to split part positions
 * (e.g. `kamae1` / `kamae2` -> `kamae`).
 */
function normalizePosition(raw: string | null): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const cleaned = trimmed.replace(/\d+$/, '').trim();
  return cleaned || undefined;
}

const MAX_COMPONENT_STROKES = 8;
const MAX_SPLIT_DEPTH = 4;

interface ParsedGroupEntry {
  element: string;
  position?: string;
  strokeIndices: number[];
  node: Element;
  isSplit: boolean;
}

/**
 * Unwraps single-child `<g>` wrapper layers (up to depth 3) until reaching
 * the element where sibling components sit side by side.
 */
function unwrapSingleChildContainer(root: Element): Element {
  let container: Element = root;
  for (let depth = 0; depth < 3; depth += 1) {
    const children = Array.from(container.children);
    const childGroups = children.filter(
      (el) => el.tagName.toLowerCase() === 'g'
    );
    const hasDirectPath = children.some(
      (el) => el.tagName.toLowerCase() === 'path'
    );

    if (childGroups.length !== 1 || hasDirectPath) {
      break;
    }
    container = childGroups[0];
  }
  return container;
}

/**
 * Parses direct child `<g>` elements of a container and merges split
 * `kvg:part` siblings belonging to the same logical component.
 */
function parseSiblingGroupEntries(
  container: Element,
  pathIndexMap: WeakMap<Element, number>
): ParsedGroupEntry[] {
  const entries: ParsedGroupEntry[] = [];
  // Tracks already-seen split components keyed by `element::number` so two
  // separate copies of the same component (if numbered) never collide.
  const splitGroupIndex = new Map<string, number>();

  for (const child of Array.from(container.children)) {
    if (child.tagName.toLowerCase() !== 'g') continue;
    const strokeIndices = collectStrokeIndices(child, pathIndexMap);
    if (strokeIndices.length === 0) continue;

    const element = child.getAttribute('kvg:element')?.trim() ?? '';
    const position = normalizePosition(child.getAttribute('kvg:position'));
    // `kvg:part` is present ONLY when KanjiVG split one logical component across
    // non-contiguous stroke positions (e.g. 国, 回, 街, 裏). Repeated separate
    // components like 林 (two 木) do NOT set `kvg:part`, so they stay distinct.
    const part = child.getAttribute('kvg:part')?.trim() ?? '';
    const number = child.getAttribute('kvg:number')?.trim() ?? '';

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

/**
 * Expands a container's `<g>` children into flat `KanjiStrokeGroup` items.
 * Components with more than `MAX_COMPONENT_STROKES` (8) strokes are recursively
 * split into their nested `<g>` children unless they are merged `kvg:part`
 * groups or mix nested `<g>` elements with loose direct `<path>` strokes.
 */
function collectGroupsFromContainer(
  container: Element,
  pathIndexMap: WeakMap<Element, number>,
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
      const innerChildren = Array.from(innerContainer.children);
      const hasDirectPath = innerChildren.some(
        (el) => el.tagName.toLowerCase() === 'path'
      );
      const nestedGroups = innerChildren.filter(
        (el) => el.tagName.toLowerCase() === 'g'
      );

      // Only split clean multi-group containers so we never emit unlabeled
      // stray-stroke fragments from mixed `<path>` + `<g>` parents.
      if (!hasDirectPath && nestedGroups.length >= 2) {
        const innerEntries = parseSiblingGroupEntries(
          innerContainer,
          pathIndexMap
        );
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

/**
 * Extracts component groups from a KanjiVG SVG, merging split `kvg:part`
 * siblings and recursively splitting oversized components (> 8 strokes).
 *
 * Example: In `国`, KanjiVG keeps `<g>` tags in strict stroke order, so the
 * enclosing radical `囗` is split into:
 *   - `<g kvg:element="囗" kvg:part="1" kvg:position="kamae">` (strokes 1–2)
 *   - `<g kvg:element="玉">`                                    (strokes 3–7)
 *   - `<g kvg:element="囗" kvg:part="2" kvg:position="kamae">` (stroke 8)
 * Merging siblings that carry `kvg:part` produces two logical groups:
 *   `囗` -> [0, 1, 7] and `玉` -> [2, 3, 4, 5, 6].
 *
 * Larger compound components such as `優`'s `憂` (15 strokes) expand into
 * their nested child groups (`百`, `冖`, `心`, `夂`) since each is <= 8 strokes.
 */
function extractComponentGroups(
  svg: Document,
  pathIndexMap: WeakMap<Element, number>
): KanjiStrokeGroup[] {
  // KanjiVG wraps stroke paths inside `<g id="kvg:StrokePaths_XXXXX">`, whose
  // direct child `<g>` represents the full kanji.
  const strokePathsRoot =
    svg.querySelector('g[id^="kvg:StrokePaths_"] > g') ??
    svg.querySelector('g[id^="kvg:StrokePaths_"]');
  if (!strokePathsRoot) return [];

  const container = unwrapSingleChildContainer(strokePathsRoot);
  return collectGroupsFromContainer(container, pathIndexMap, 0);
}

function parseKanjiVgSvg(svgText: string, code: string): KanjiStrokeData | null {
  const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (svg.querySelector('parsererror')) {
    return null;
  }

  // Record each `<path>` DOM node's 0-based stroke index before extracting groups
  // so group references stay aligned with `paths[]`.
  const pathIndexMap = new WeakMap<Element, number>();
  const paths: KanjiVGStroke[] = [];
  for (const p of svg.querySelectorAll('path')) {
    const d = p.getAttribute('d') ?? '';
    if (d.length === 0) continue;
    const idx = paths.length;
    pathIndexMap.set(p, idx);
    paths.push({
      id: p.getAttribute('id') ?? `${code}-s${idx + 1}`,
      d,
      type: p.getAttribute('kvg:type') ?? '',
    });
  }

  if (paths.length === 0) {
    return null;
  }

  const groups = extractComponentGroups(svg, pathIndexMap);

  const nums: KanjiVGStrokeNumber[] = [];
  for (const textEl of [...svg.querySelectorAll('text')]) {
    const transform = textEl.getAttribute('transform') ?? '';
    const match = transform.match(/matrix\([^)]*\s+([\d.-]+)\s+([\d.-]+)\)/);
    const n = Number.parseInt(textEl.textContent?.trim() ?? '', 10);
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

export class KanjiVgCdnClient implements StrokeProvider {
  constructor(private readonly baseUrl: string = DEFAULT_KANJIVG_CDN_BASE) {}

  async fetchStrokeData(code: string): Promise<KanjiStrokeData | null> {
    try {
      const res = await fetch(`${this.baseUrl}/${code}.svg`);
      if (!res.ok) return null;
      return parseKanjiVgSvg(await res.text(), code);
    } catch {
      return null;
    }
  }
}

export const kanjiVgCdnClient = new KanjiVgCdnClient();
