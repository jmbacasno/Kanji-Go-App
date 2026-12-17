import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Upload,
} from 'lucide-react';
import { JOYO_KANJI_LIST } from '@/data/kanjiDataset';
import {
  STUDY_GOAL_DEFINITIONS,
  getKanjiForGoal,
  type StudyGoalDefinition,
} from '@/data/studyGoals';
import { useKanjiStore } from '@/store/useKanjiStore';
import type { JlptLevel, KanjiEntry, StudyGoalId } from '@/types/kanji';

type OnboardingStep = 1 | 2 | 3;
type GoalTab = 'jlpt' | 'grades';

const LARGE_GOAL_THRESHOLD = 30;
const ONBOARDING_DAILY_LIMIT = 20;

const JLPT_ORDER: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

interface KanjiGroup {
  key: string;
  label: string;
  items: KanjiEntry[];
}

function getGoalSubtitle(goalId: StudyGoalId): string {
  switch (goalId) {
    case 'jlpt-n5':
      return 'Foundational everyday kanji';
    case 'jlpt-n4':
      return 'Elementary reading & daily life';
    case 'jlpt-n3':
      return 'Intermediate bridge kanji';
    case 'jlpt-n2':
      return 'News, essays & workplace';
    case 'jlpt-n1':
      return 'Advanced literary & formal';
    case 'grade-1':
      return 'First-year school basics';
    case 'grade-2':
      return 'Core elementary vocabulary';
    case 'grade-3':
      return 'Mid-elementary expansion';
    case 'grade-4':
      return 'Upper-elementary concepts';
    case 'grade-5':
      return 'Abstract & civic terms';
    case 'grade-6':
      return 'Completing primary school';
    case 'secondary':
      return 'Junior & senior high curriculum';
    case 'all-joyo':
      return 'Complete study deck';
  }
}

function buildKanjiGroups(
  goalId: StudyGoalId,
  activeTab: GoalTab,
  items: KanjiEntry[]
): KanjiGroup[] {
  if (items.length <= LARGE_GOAL_THRESHOLD) {
    return [];
  }

  const groupByJlpt =
    goalId === 'grade-1' ||
    goalId === 'grade-2' ||
    goalId === 'grade-3' ||
    goalId === 'grade-4' ||
    goalId === 'grade-5' ||
    goalId === 'grade-6' ||
    goalId === 'secondary' ||
    (goalId === 'all-joyo' && activeTab === 'jlpt');

  if (groupByJlpt) {
    return JLPT_ORDER.map((level) => ({
      key: `jlpt-${level}`,
      label: `JLPT ${level}`,
      items: items.filter((k) => k.jlptLevel === level),
    })).filter((g) => g.items.length > 0);
  }

  const gradeBuckets: { key: string; label: string; match: (g: number) => boolean }[] = [
    { key: 'grade-1', label: 'Grade 1', match: (g) => g === 1 },
    { key: 'grade-2', label: 'Grade 2', match: (g) => g === 2 },
    { key: 'grade-3', label: 'Grade 3', match: (g) => g === 3 },
    { key: 'grade-4', label: 'Grade 4', match: (g) => g === 4 },
    { key: 'grade-5', label: 'Grade 5', match: (g) => g === 5 },
    { key: 'grade-6', label: 'Grade 6', match: (g) => g === 6 },
    { key: 'secondary', label: 'Secondary school', match: (g) => g > 6 },
  ];

  return gradeBuckets
    .map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      items: items.filter((k) => bucket.match(k.grade)),
    }))
    .filter((g) => g.items.length > 0);
}

function StepProgressBar({ step }: { step: 2 | 3 }) {
  return (
    <div
      className="grid grid-cols-3 gap-2 flex-1"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={3}
      aria-valuenow={step}
      aria-label={`Step ${step} of 3`}
    >
      {[1, 2, 3].map((part) => {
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

  const completeOnboarding = useKanjiStore((s) => s.completeOnboarding);
  const importBackupJson = useKanjiStore((s) => s.importBackupJson);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [activeTab, setActiveTab] = useState<GoalTab>('jlpt');
  const [showMoreJlpt, setShowMoreJlpt] = useState<boolean>(false);
  const [selectedGoal, setSelectedGoal] = useState<StudyGoalId>('jlpt-n5');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [importError, setImportError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const goalCounts = useMemo(() => {
    const counts = new Map<StudyGoalId, number>();
    for (const def of STUDY_GOAL_DEFINITIONS) {
      counts.set(def.id, getKanjiForGoal(def.id, JOYO_KANJI_LIST).length);
    }
    return counts;
  }, []);

  const jlptPrimaryGoals = useMemo(
    () =>
      STUDY_GOAL_DEFINITIONS.filter(
        (g) =>
          g.tab === 'jlpt' &&
          !g.isMoreLevel &&
          (goalCounts.get(g.id) ?? 0) > 0
      ),
    [goalCounts]
  );

  const jlptMoreGoals = useMemo(
    () =>
      STUDY_GOAL_DEFINITIONS.filter(
        (g) =>
          g.tab === 'jlpt' &&
          g.isMoreLevel === true &&
          (goalCounts.get(g.id) ?? 0) > 0
      ),
    [goalCounts]
  );

  const gradeGoals = useMemo(
    () =>
      STUDY_GOAL_DEFINITIONS.filter(
        (g) => g.tab === 'grades' && (goalCounts.get(g.id) ?? 0) > 0
      ),
    [goalCounts]
  );

  const allJoyoGoal = useMemo(
    () =>
      STUDY_GOAL_DEFINITIONS.find(
        (g) => g.id === 'all-joyo' && (goalCounts.get(g.id) ?? 0) > 0
      ) ?? null,
    [goalCounts]
  );

  const availableTabs = useMemo(() => {
    const tabs: { id: GoalTab; label: string }[] = [];
    if (jlptPrimaryGoals.length > 0 || jlptMoreGoals.length > 0 || allJoyoGoal) {
      tabs.push({ id: 'jlpt', label: 'JLPT' });
    }
    if (gradeGoals.length > 0 || allJoyoGoal) {
      tabs.push({ id: 'grades', label: 'School grades' });
    }
    return tabs;
  }, [jlptPrimaryGoals.length, jlptMoreGoals.length, gradeGoals.length, allJoyoGoal]);

  const effectiveGoal: StudyGoalId = useMemo(() => {
    if ((goalCounts.get(selectedGoal) ?? 0) > 0) return selectedGoal;
    const fallback = STUDY_GOAL_DEFINITIONS.find(
      (g) => (goalCounts.get(g.id) ?? 0) > 0
    );
    return fallback?.id ?? 'jlpt-n5';
  }, [selectedGoal, goalCounts]);

  const goalKanji = useMemo(
    () => getKanjiForGoal(effectiveGoal, JOYO_KANJI_LIST),
    [effectiveGoal]
  );

  const kanjiGroups = useMemo(
    () => buildKanjiGroups(effectiveGoal, activeTab, goalKanji),
    [effectiveGoal, activeTab, goalKanji]
  );

  const handleSelectGoal = (goalId: StudyGoalId) => {
    setSelectedGoal(goalId);
    // Keep only selections that still belong to the chosen goal
    const allowed = new Set(
      getKanjiForGoal(goalId, JOYO_KANJI_LIST).map((k) => k.id)
    );
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const id of prev) {
        if (allowed.has(id)) next.add(id);
      }
      return next;
    });
  };

  const toggleKanji = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(goalKanji.map((k) => k.id)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleMarkGroupKnown = (items: KanjiEntry[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        next.add(item.id);
      }
      return next;
    });
  };

  const handleFinish = async (knownIds: string[]) => {
    setIsSubmitting(true);
    try {
      await completeOnboarding(effectiveGoal, ONBOARDING_DAILY_LIMIT, knownIds);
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

  const renderGoalCard = (goal: StudyGoalDefinition) => {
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
            {getGoalSubtitle(goal.id)}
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
    const isKnown = selectedIds.has(kanji.id);
    return (
      <button
        key={kanji.id}
        type="button"
        aria-pressed={isKnown}
        aria-label={`${kanji.character} (${kanji.meanings[0] ?? ''})`}
        onClick={() => toggleKanji(kanji.id)}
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
              onClick={() => setStep(step === 3 ? 2 : 1)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 rounded-[6px] border border-[#DDD6C6] bg-white/75 text-sm font-medium text-[#1F1D1B] hover:border-[#23406B] transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <StepProgressBar step={step as 2 | 3} />
          </div>
        )}

        {/* Step 1: Welcome */}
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

        {/* Step 2: Pick a goal */}
        {step === 2 && (
          <section className="space-y-6">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1D1B]">
              What are you working towards?
            </h1>

            {availableTabs.length > 1 && (
              <div
                role="tablist"
                aria-label="Goal category"
                className="grid grid-cols-2 gap-2 p-1 rounded-[6px] bg-[#EAE3D3]"
              >
                {availableTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[48px] px-3 rounded-[6px] text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-white text-[#1F1D1B] shadow-xs'
                          : 'text-[#5E5951] hover:text-[#1F1D1B]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div
              role="radiogroup"
              aria-label="Study goal"
              className="space-y-2.5"
            >
              {activeTab === 'jlpt' && (
                <>
                  {jlptPrimaryGoals.map(renderGoalCard)}

                  {jlptMoreGoals.length > 0 && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        aria-expanded={showMoreJlpt}
                        onClick={() => setShowMoreJlpt((prev) => !prev)}
                        className="w-full min-h-[48px] px-4 rounded-[6px] border border-dashed border-[#C9C1B0] bg-white/50 text-sm font-medium text-[#23406B] hover:border-[#23406B] transition-colors flex items-center justify-between"
                      >
                        <span>More levels (N2, N1)</span>
                        {showMoreJlpt ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>

                      {showMoreJlpt && (
                        <div className="space-y-2.5">
                          {jlptMoreGoals.map(renderGoalCard)}
                        </div>
                      )}
                    </div>
                  )}

                  {allJoyoGoal && renderGoalCard(allJoyoGoal)}
                </>
              )}

              {activeTab === 'grades' && (
                <>
                  {gradeGoals.map(renderGoalCard)}
                  {allJoyoGoal && renderGoalCard(allJoyoGoal)}
                </>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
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

        {/* Step 3: Mark what you know */}
        {step === 3 && (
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
                    selectedIds.has(item.id)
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
