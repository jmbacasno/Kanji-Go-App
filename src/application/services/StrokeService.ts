import type {
  KanjiStrokeData,
  KanjiStrokeGroup,
} from '@/domain/entities/stroke';
import type { StrokeProvider } from '@/application/ports/providers/StrokeProvider';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import { getValidComponentGroupIndices } from '@/domain/services/quizEngine';
import { characterToHexCode } from '@/shared/utils/unicode';

export class StrokeService {
  private missingComponentEligiblePromise: Promise<ReadonlySet<string>> | null =
    null;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly strokeProvider: StrokeProvider
  ) {}

  getValidComponentGroupIndices(
    groups: readonly KanjiStrokeGroup[] | undefined,
    totalStrokes: number
  ): number[] {
    return getValidComponentGroupIndices(groups, totalStrokes);
  }

  getMissingComponentEligibleCharacters(): Promise<ReadonlySet<string>> {
    if (!this.missingComponentEligiblePromise) {
      this.missingComponentEligiblePromise = this.strokeProvider
        .getStrokeDataMap()
        .then((strokeMap) => {
          const eligible = new Set<string>();
          if (!strokeMap) return eligible;
          for (const [character, data] of Object.entries(strokeMap)) {
            if (
              getValidComponentGroupIndices(data.groups, data.paths.length)
                .length > 0
            ) {
              eligible.add(character);
            }
          }
          return eligible;
        })
        .catch(() => new Set<string>());
    }
    return this.missingComponentEligiblePromise;
  }

  async getStrokes(character: string): Promise<KanjiStrokeData | null> {
    const code = characterToHexCode(character);
    if (!code) return null;

    try {
      const cached = await this.uow.strokeCache.getByCharacter(character);
      if (cached && cached.paths.length > 0 && Array.isArray(cached.groups)) {
        return {
          code: cached.code,
          paths: cached.paths,
          nums: cached.nums,
          groups: cached.groups,
        };
      }
    } catch {
      // Continue to remote fetch if IndexedDB read fails
    }

    const fetched = await this.strokeProvider.fetchStrokeData(code);
    if (!fetched) return null;

    void this.uow.strokeCache
      .save({
        character,
        ...fetched,
        cachedAt: new Date().toISOString(),
      })
      .catch(() => {
        // Ignore cache write errors
      });

    return fetched;
  }
}
