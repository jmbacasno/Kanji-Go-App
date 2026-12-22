import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Upload,
} from 'lucide-react';
import type { JlptLevel, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import {
  useBackupActions,
  useCompleteOnboarding,
} from '@/presentation/hooks/useStudyMutations';
import { toLocalDateKey } from '@/presentation/utils/dateKey';
import {
  STUDY_GOAL_UI_OPTIONS,
  type StudyGoalUiOption,
} from '@/presentation/utils/goalUi';

type OnboardingStep = 1 | 2 | 3 | 4;

const LARGE_GOAL_THRESHOLD = 30;
const ONBOARDING_DAILY_LIMIT = 20;

const JLPT_ORDER: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

interface KanjiGroup {
  key: string;
  label: string;
  items: KanjiEntry[];
}

function buildKanjiGroups(
  goalId: StudyGoalId,
  items: KanjiEntry[]
): KanjiGroup[] {
  if (goalId !== 'all-jlpt' || items.length <= LARGE_GOAL_THRESHOLD) {
    return [];
  }

  return JLPT_ORDER.map((level) => ({
    key: `jlpt-${level}`,
    label: `JLPT ${level}`,
    items: items.filter((k) => k.level === level),
  })).filter((g) => g.items.length > 0);
}

function StepProgressBar({ step }: { step: 2 | 3 | 4 }) {
  return (
    <div
      className="grid grid-cols-4 gap-2 flex-1"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={4}
      aria-valuenow={step}
      aria-label={`Step ${step} of 4`}
    >
      {[1, 2, 3, 4].map((part) => {
        const filled = part <= step;
        return (
          <div
            key={part}
            className={`h-1.5 rounded-full transition-colors ${
              filled ? 'bg-[#A92F25]' : 'bg-[#DFD9CB]'
            }`}
          />
        );
      })}
    </div>
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { onboardingService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { mutateAsync: completeOnboarding } = useCompleteOnboarding();
  const { importBackupJson } = useBackupActions();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [displayName, setDisplayName] = useState<string>('');
  const [dateOfBirth, setDateOfBirth] = useState<string>('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<StudyGoalId>('jlpt-n5');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [importError, setImportError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const trimmedName = displayName.trim();
  const maxBirthDate = toLocalDateKey();

  const catalogQuery = useQuery({
    queryKey: queryKeys.onboardingGoals,
    queryFn: () => onboardingService.getGoalOptions(),
    enabled: hydrated,
  });

  const goalCounts = useMemo(() => {
    const counts = new Map<StudyGoalId, number>();
    const rawCounts = catalogQuery.data?.goalCounts;
    for (const def of STUDY_GOAL_UI_OPTIONS) {
      counts.set(def.id, rawCounts?.[def.id] ?? 0);
    }
    return counts;
  }, [catalogQuery.data]);

  const availableGoals = useMemo(
    () => STUDY_GOAL_UI_OPTIONS.filter((g) => (goalCounts.get(g.id) ?? 0) > 0),
    [goalCounts]
  );

  const effectiveGoal: StudyGoalId = useMemo(() => {
    if ((goalCounts.get(selectedGoal) ?? 0) > 0) return selectedGoal;
    return availableGoals[0]?.id ?? 'jlpt-n5';
  }, [selectedGoal, goalCounts, availableGoals]);

  const goalKanji = useMemo(
    () => catalogQuery.data?.kanjiByGoal[effectiveGoal] ?? [],
    [catalogQuery.data, effectiveGoal]
  );

  const kanjiGroups = useMemo(
    () => buildKanjiGroups(effectiveGoal, goalKanji),
    [effectiveGoal, goalKanji]
  );

  const handleSelectGoal = (goalId: StudyGoalId) => {
    setSelectedGoal(goalId);
    const allowed = new Set(
      (catalogQuery.data?.kanjiByGoal[goalId] ?? []).map((k) => k.character)
    );
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const ch of prev) {
        if (allowed.has(ch)) next.add(ch);
      }
      return next;
    });
  };

  const toggleKanji = (character: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(goalKanji.map((k) => k.character)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleMarkGroupKnown = (items: KanjiEntry[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        next.add(item.character);
      }
      return next;
    });
  };

  const handleProfileContinue = () => {
    if (!trimmedName) {
      setNameError('Please enter a display name to continue.');
      return;
    }
    setNameError(null);
    setStep(3);
  };

  const handleFinish = async (knownCharacters: string[]) => {
    setIsSubmitting(true);
    try {
      await completeOnboarding({
        displayName: trimmedName,
        dateOfBirth: dateOfBirth || null,
        goalType: effectiveGoal,
        dailyReviewTarget: ONBOARDING_DAILY_LIMIT,
        knownCharacters,
      });
      navigate('/', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    try {
      const text = await file.text();
      const result = await importBackupJson(text);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      navigate('/', { replace: true });
    } catch {
      setImportError('Could not read the selected backup file.');
    }
  };

  const renderGoalCard = (goal: StudyGoalUiOption) => {
    const count = goalCounts.get(goal.id) ?? 0;
    const isSelected = effectiveGoal === goal.id;

    return (
      <button
        key={goal.id}
        type="button"
        role="radio"
        aria-checked={isSelected}
        onClick={() => handleSelectGoal(goal.id)}
        className={`w-full min-h-[48px] px-4 py-3 rounded-[6px] border text-left flex items-center justify-between gap-3 transition-colors ${
          isSelected
            ? 'border-[#A92F25] bg-[#A92F25]/8 text-[#1F1D1B]'
            : 'border-[#DDD6C6] bg-white/80 text-[#1F1D1B] hover:border-[#23406B]'
        }`}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-snug">{goal.label}</div>
          <div className="text-xs text-[#5E5951] leading-snug">
            {goal.subtitle}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono text-xs tabular-nums text-[#23406B] font-medium">
            {count} kanji
          </span>
          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
              isSelected
                ? 'border-[#A92F25] bg-[#A92F25] text-white'
                : 'border-[#C9C1B0] bg-transparent'
            }`}
          >
            {isSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
          </span>
        </div>
      </button>
    );
  };

  const renderKanjiTile = (kanji: KanjiEntry) => {
    const isKnown = selectedIds.has(kanji.character);
    return (
      <button
        key={kanji.character}
        type="button"
        aria-pressed={isKnown}
        aria-label={`${kanji.character} (${kanji.meanings[0] ?? ''})`}
        onClick={() => toggleKanji(kanji.character)}
        className={`relative min-h-[60px] rounded-[6px] border flex flex-col items-center justify-center py-2 px-1 transition-colors ${
          isKnown
            ? 'border-[#4C6632] bg-[#4C6632] text-white'
            : 'border-[#DDD6C6] bg-white text-[#1F1D1B] hover:border-[#23406B]'
        }`}
      >
        {isKnown && (
          <Check
            className="w-3.5 h-3.5 absolute top-1 right-1 text-white"
            strokeWidth={2.75}
            aria-hidden="true"
          />
        )}
        <span className="font-display text-2xl font-bold leading-none">
          {kanji.character}
        </span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F3EA] text-[#1F1D1B] font-sans flex flex-col items-center px-4 py-8 sm:py-12">
      <main className="w-full max-w-[440px] my-auto">
        {step > 1 && (
          <div className="flex items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() =>
                setStep(step === 4 ? 3 : step === 3 ? 2 : 1)
              }
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white/75 text-sm font-medium text-[#1F1D1B] hover:border-[#23406B] transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <StepProgressBar step={step as 2 | 3 | 4} />
          </div>
        )}

        {step === 1 && (
          <section className="space-y-8 py-4">
            <div className="flex flex-col items-center text-center space-y-4">
              <div
                className="w-16 h-16 rounded-full bg-[#A92F25] flex items-center justify-center shadow-sm"
                aria-hidden="true"
              >
                <span className="font-display text-2xl font-bold text-[#F7F3EA]">
                  漢
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#1F1D1B]">
                  漢字ゴー / Kanji Go
                </h1>
                <p className="text-base text-[#4A463F]">
                  Track every kanji you learn.
                </p>
              </div>
            </div>

            {importError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-[6px] border border-[#A92F25]/50 bg-[#A92F25]/10 text-sm text-[#A92F25]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] text-white text-base font-medium hover:bg-[#91261D] transition-colors flex items-center justify-center gap-2"
              >
                <span>Get started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  void handleFileChange(e);
                }}
                className="hidden"
                aria-label="Import backup file"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-5 rounded-[6px] border border-[#23406B]/40 bg-white/80 text-[#23406B] text-base font-medium hover:bg-white transition-colors flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Import backup</span>
              </button>
            </div>

            <p className="text-center text-xs text-[#5E5951]">
              Your progress is saved on this device. No account needed.
            </p>
          </section>
        )}

        {step === 2 && (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              handleProfileContinue();
            }}
            noValidate
          >
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1D1B]">
                About you
              </h1>
              <p className="text-sm text-[#4A463F]">
                We&apos;ll use your name to personalize your study space.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-display-name"
                  className="block text-sm font-medium text-[#1F1D1B]"
                >
                  Display name <span className="text-[#A92F25]">*</span>
                </label>
                <input
                  id="onboarding-display-name"
                  type="text"
                  autoComplete="given-name"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (nameError && e.target.value.trim()) {
                      setNameError(null);
                    }
                  }}
                  placeholder="e.g. Yuki"
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'onboarding-name-error' : undefined}
                  className="w-full min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white text-base text-[#1F1D1B] placeholder:text-[#8A8376] focus:outline-none focus:border-[#23406B]"
                />
                {nameError && (
                  <p
                    id="onboarding-name-error"
                    role="alert"
                    className="text-xs font-medium text-[#A92F25]"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-dob"
                  className="block text-sm font-medium text-[#1F1D1B]"
                >
                  Date of birth{' '}
                  <span className="text-xs font-normal text-[#5E5951]">
                    (optional)
                  </span>
                </label>
                <input
                  id="onboarding-dob"
                  type="date"
                  max={maxBirthDate}
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white text-base text-[#1F1D1B] focus:outline-none focus:border-[#23406B]"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] text-white text-base font-medium hover:bg-[#91261D] transition-colors flex items-center justify-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <p className="text-center text-xs text-[#5E5951]">
                Stored only on this device. You can edit this anytime in Settings.
              </p>
            </div>
          </form>
        )}

        {step === 3 && (
          <section className="space-y-6">
            <div className="space-y-1.5">
              {trimmedName && (
                <p className="text-sm font-medium text-[#23406B]">
                  Nice to meet you, {trimmedName}!
                </p>
              )}
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1D1B]">
                What are you working towards?
              </h1>
            </div>

            <div
              role="radiogroup"
              aria-label="Study goal"
              className="space-y-2.5"
            >
              {availableGoals.map(renderGoalCard)}
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] text-white text-base font-medium hover:bg-[#91261D] transition-colors flex items-center justify-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <p className="text-center text-xs text-[#5E5951]">
                You can change this later in Settings.
              </p>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-5">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1D1B]">
                Tap the kanji you already know
              </h1>
              <p className="text-sm text-[#4A463F]">
                We&apos;ll mark them mastered and spread their first reviews out.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white text-xs font-medium text-[#1F1D1B] hover:border-[#23406B] transition-colors"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  disabled={selectedIds.size === 0}
                  className="min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white text-xs font-medium text-[#1F1D1B] disabled:opacity-45 hover:border-[#23406B] transition-colors"
                >
                  Clear
                </button>
              </div>

              <span className="font-mono text-xs tabular-nums font-medium text-[#4C6632]">
                {selectedIds.size} selected
              </span>
            </div>

            <div className="max-h-[400px] overflow-y-auto pr-1 space-y-5">
              {kanjiGroups.length > 0 ? (
                kanjiGroups.map((group) => {
                  const allGroupKnown = group.items.every((item) =>
                    selectedIds.has(item.character)
                  );
                  return (
                    <div key={group.key} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-base font-bold text-[#1F1D1B]">
                          {group.label}{' '}
                          <span className="font-mono text-xs font-normal text-[#5E5951] tabular-nums">
                            ({group.items.length})
                          </span>
                        </h2>
                        <button
                          type="button"
                          disabled={allGroupKnown}
                          onClick={() => handleMarkGroupKnown(group.items)}
                          className="min-h-[48px] px-3 rounded-[6px] border border-[#4C6632]/40 bg-white text-xs font-medium text-[#4C6632] disabled:opacity-45 hover:bg-[#4C6632]/10 transition-colors shrink-0"
                        >
                          Mark all known
                        </button>
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {group.items.map(renderKanjiTile)}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {goalKanji.map(renderKanjiTile)}
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  void handleFinish(Array.from(selectedIds));
                }}
                className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] text-white text-base font-medium hover:bg-[#91261D] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                <span>Finish</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  void handleFinish([]);
                }}
                className="w-full min-h-[48px] px-5 rounded-[6px] border border-[#DDD6C6] bg-white/80 text-sm font-medium text-[#5E5951] hover:text-[#1F1D1B] disabled:opacity-60 transition-colors"
              >
                Skip for now
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
