import { XMLParser } from 'fast-xml-parser';
import type { KanjiStrokeData } from '../../src/domain/entities/stroke.ts';
import {
  parseKanjiVgTree,
  type KanjiVgXmlNode,
} from './kanjivg-tree.ts';

type OrderedXmlNode = Record<string, unknown>;

const xmlParser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseAttributeValue: false,
  parseTagValue: false,
  trimValues: false,
  processEntities: true,
  removeNSPrefix: false,
});

function toXmlNode(rawNode: OrderedXmlNode): KanjiVgXmlNode | null {
  let tag: string | null = null;
  let rawChildren: unknown;

  for (const key of Object.keys(rawNode)) {
    if (key === ':@' || key === '#text' || key.startsWith('?') || key.startsWith('!')) {
      continue;
    }
    tag = key;
    rawChildren = rawNode[key];
    break;
  }

  if (!tag) return null;

  const attrs: Record<string, string> = {};
  const rawAttrs = rawNode[':@'];
  if (rawAttrs && typeof rawAttrs === 'object') {
    for (const [k, v] of Object.entries(rawAttrs as Record<string, unknown>)) {
      if (v !== undefined && v !== null) {
        attrs[k] = String(v);
      }
    }
  }

  const children: KanjiVgXmlNode[] = [];
  let text = '';
  if (Array.isArray(rawChildren)) {
    for (const item of rawChildren) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as OrderedXmlNode;
      if (typeof entry['#text'] === 'string' || typeof entry['#text'] === 'number') {
        text += String(entry['#text']);
      } else {
        const child = toXmlNode(entry);
        if (child) children.push(child);
      }
    }
  }

  return { tag: tag.toLowerCase(), attrs, children, text };
}

export function parseKanjiVgSvgNode(
  svgText: string,
  code: string
): KanjiStrokeData | null {
  // Strip KanjiVG's internal DTD subset (<!DOCTYPE ... [ <!ATTLIST ...> ]>)
  // so fast-xml-parser walks strictly the SVG element tree.
  const cleaned = svgText
    .replace(/<!DOCTYPE[\s\S]*?\]>/g, '')
    .replace(/<!DOCTYPE[^>]*>/g, '');

  const parsed = xmlParser.parse(cleaned) as unknown;
  if (!Array.isArray(parsed)) return null;

  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const node = toXmlNode(item as OrderedXmlNode);
    if (node?.tag === 'svg') {
      return parseKanjiVgTree(node, code);
    }
  }

  return null;
}
