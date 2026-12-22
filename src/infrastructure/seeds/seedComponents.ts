import type {
  ComponentEntry,
  KanjiComponentsEntry,
  RadicalEntry,
} from '@/domain/entities/kanji';
import type { ComponentRepository } from '@/domain/repositories/ComponentRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { RadicalRepository } from '@/domain/repositories/RadicalRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';
import {
  readSeedState,
  writeSeedState,
} from '@/infrastructure/seeds/seedState';

const COMPONENTS_SEED_VERSION = 1;
const DEFAULT_COMPONENTS_DATA_URL = '/data/components.json';

interface RawKradfileJson {
  version?: string;
  kanji: Record<string, string[]>;
}

/**
 * Fallback lookup for the two shinjitai/variant glyphs missing from KRADFILE 3.6.2
 * in our 2,383-kanji dataset.
 */
const KANJI_KEY_FALLBACKS: Record<string, string> = {
  剝: '剥',
  '𠮟': '叱',
};

/**
 * Display glyphs, stroke counts, and short meanings for the 62 KRADFILE parts
 * that are not directly listed in radicals.json (including classic KRADFILE
 * surrogate kanji such as 汁→氵, 化→亻, 扎→扌, 忙→忄, 艾→艹, 込→辶).
 */
const KRADFILE_PART_OVERRIDES: Record<
  string,
  { display: string; strokes: number; meanings: string[]; position?: string }
> = {
  ノ: { display: 'ノ', strokes: 1, meanings: ['slash'] },
  '｜': { display: '｜', strokes: 1, meanings: ['line', 'bar'] },
  ハ: { display: 'ハ', strokes: 2, meanings: ['eight', 'fins'] },
  个: { display: '个', strokes: 2, meanings: ['hat', 'tent'] },
  化: { display: '亻', strokes: 2, meanings: ['person'], position: 'L' },
  刈: { display: '刂', strokes: 2, meanings: ['knife'], position: 'R' },
  并: { display: '丷', strokes: 2, meanings: ['horns'] },
  九: { display: '九', strokes: 2, meanings: ['nine'] },
  乃: { display: '乃', strokes: 2, meanings: ['from'] },
  マ: { display: 'マ', strokes: 2, meanings: ['ma'] },
  ユ: { display: 'ユ', strokes: 2, meanings: ['yu'] },
  乞: { display: '乞', strokes: 3, meanings: ['beg', 'top-left'] },
  川: { display: '川', strokes: 3, meanings: ['river'] },
  尚: { display: '⺌', strokes: 3, meanings: ['small', 'little'] },
  ヨ: { display: 'ヨ', strokes: 3, meanings: ['snout'] },
  也: { display: '也', strokes: 3, meanings: ['also'] },
  込: { display: '辶', strokes: 3, meanings: ['walk', 'road'] },
  阡: { display: '阝', strokes: 3, meanings: ['mound', 'village left'], position: 'L' },
  汁: { display: '氵', strokes: 3, meanings: ['water'], position: 'L' },
  已: { display: '已', strokes: 3, meanings: ['already'] },
  艾: { display: '艹', strokes: 3, meanings: ['grass', 'flower'] },
  邦: { display: '阝', strokes: 3, meanings: ['city', 'village right'], position: 'R' },
  忙: { display: '忄', strokes: 3, meanings: ['heart'], position: 'L' },
  亡: { display: '亡', strokes: 3, meanings: ['deceased', 'lost'] },
  犯: { display: '犭', strokes: 3, meanings: ['dog', 'animal'], position: 'L' },
  彑: { display: '彑', strokes: 3, meanings: ['snout'] },
  及: { display: '及', strokes: 3, meanings: ['reach'] },
  久: { display: '久', strokes: 3, meanings: ['long time'] },
  扎: { display: '扌', strokes: 3, meanings: ['hand'], position: 'L' },
  五: { display: '五', strokes: 4, meanings: ['five'] },
  杰: { display: '灬', strokes: 4, meanings: ['fire', 'dots'] },
  勿: { display: '勿', strokes: 4, meanings: ['not'] },
  元: { display: '元', strokes: 4, meanings: ['origin'] },
  巴: { display: '巴', strokes: 4, meanings: ['comma'] },
  戸: { display: '戸', strokes: 4, meanings: ['door'] },
  井: { display: '井', strokes: 4, meanings: ['well'] },
  屯: { display: '屯', strokes: 4, meanings: ['barracks'] },
  尤: { display: '尤', strokes: 4, meanings: ['reasonable'] },
  礼: { display: '礻', strokes: 4, meanings: ['spirit', 'altar'], position: 'L' },
  母: { display: '母', strokes: 5, meanings: ['mother'] },
  世: { display: '世', strokes: 5, meanings: ['world'] },
  疔: { display: '疒', strokes: 5, meanings: ['sickness'] },
  買: { display: '罒', strokes: 5, meanings: ['net', 'eye top'] },
  初: { display: '衤', strokes: 5, meanings: ['clothes'], position: 'L' },
  冊: { display: '冊', strokes: 5, meanings: ['book', 'volume'] },
  巨: { display: '巨', strokes: 5, meanings: ['gigantic'] },
  西: { display: '西', strokes: 6, meanings: ['west'] },
  麦: { display: '麦', strokes: 7, meanings: ['wheat'] },
  青: { display: '青', strokes: 8, meanings: ['blue', 'green'] },
  斉: { display: '斉', strokes: 8, meanings: ['alike'] },
  免: { display: '免', strokes: 8, meanings: ['excuse'] },
  岡: { display: '岡', strokes: 8, meanings: ['hill'] },
  奄: { display: '奄', strokes: 8, meanings: ['cover'] },
  品: { display: '品', strokes: 9, meanings: ['goods'] },
  禹: { display: '禹', strokes: 9, meanings: ['yu'] },
  竜: { display: '竜', strokes: 10, meanings: ['dragon'] },
  黒: { display: '黒', strokes: 11, meanings: ['black'] },
  黄: { display: '黄', strokes: 11, meanings: ['yellow'] },
  亀: { display: '亀', strokes: 11, meanings: ['turtle'] },
  滴: { display: '啇', strokes: 11, meanings: ['stem', 'drop base'] },
  無: { display: '無', strokes: 12, meanings: ['nothing'] },
  歯: { display: '歯', strokes: 12, meanings: ['tooth'] },
};

export async function seedComponents(
  componentRepository: ComponentRepository,
  kanjiRepository: KanjiRepository,
  radicalRepository: RadicalRepository,
  db: DexieClient,
  componentsDataUrl: string = DEFAULT_COMPONENTS_DATA_URL
): Promise<void> {
  const [existingCompCount, existingMapCount, seedState] = await Promise.all([
    componentRepository.countComponents(),
    componentRepository.countKanjiComponents(),
    readSeedState(db),
  ]);

  if (
    existingCompCount > 0 &&
    existingMapCount > 0 &&
    seedState.componentsVersion === COMPONENTS_SEED_VERSION
  ) {
    return;
  }

  const [res, kanjiList, radicalList] = await Promise.all([
    fetch(componentsDataUrl),
    kanjiRepository.getAll(),
    radicalRepository.getAll(),
  ]);

  if (!res.ok) {
    throw new Error(`Failed to seed components dataset (${res.status})`);
  }

  const raw = (await res.json()) as RawKradfileJson;
  const kradMap = raw.kanji ?? {};

  const radicalBySymbol = new Map<string, RadicalEntry>();
  for (const r of radicalList) {
    radicalBySymbol.set(r.radical, r);
    for (const v of r.variants) {
      if (!radicalBySymbol.has(v)) {
        radicalBySymbol.set(v, r);
      }
    }
  }

  const usedParts = new Set<string>();
  const kanjiEntries: KanjiComponentsEntry[] = [];

  for (const k of kanjiList) {
    const rawParts =
      kradMap[k.character] ??
      (KANJI_KEY_FALLBACKS[k.character]
        ? kradMap[KANJI_KEY_FALLBACKS[k.character]]
        : undefined);
    if (!rawParts || rawParts.length === 0) continue;

    const deduped = Array.from(new Set(rawParts));
    for (const p of deduped) {
      usedParts.add(p);
    }
    kanjiEntries.push({
      character: k.character,
      components: deduped,
    });
  }

  const componentEntries: ComponentEntry[] = [];
  for (const part of usedParts) {
    const override = KRADFILE_PART_OVERRIDES[part];
    if (override) {
      componentEntries.push({
        component: part,
        display: override.display,
        strokes: override.strokes,
        meanings: override.meanings,
        ...(override.position ? { position: override.position } : {}),
      });
      continue;
    }

    const rad = radicalBySymbol.get(part);
    if (rad) {
      componentEntries.push({
        component: part,
        display: part,
        strokes: rad.strokes,
        meanings: rad.meanings,
      });
      continue;
    }

    componentEntries.push({
      component: part,
      display: part,
      strokes: 1,
      meanings: [],
    });
  }

  await componentRepository.clearComponents();
  await componentRepository.clearKanjiComponents();
  await componentRepository.saveComponents(componentEntries);
  await componentRepository.saveKanjiComponents(kanjiEntries);
  await writeSeedState(db, { componentsVersion: COMPONENTS_SEED_VERSION });
}
