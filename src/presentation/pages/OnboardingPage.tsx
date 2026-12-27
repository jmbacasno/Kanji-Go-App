import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Upload,
} from 'lucide-react';
import type { JlptLevel, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  ScrollArea,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import {
  useBackupActions,
  useCompleteOnboarding,
} from '@/presentation/hooks/useStudyMutations';
import {
  STUDY_GOAL_UI_OPTIONS,
  type StudyGoalUiOption,
} from '@/presentation/utils/goalUi';

type OnboardingStep = 1 | 2 | 3 | 4;

const DEFAULT_DAILY_TARGET = 20;
const DAILY_TARGET_PRESETS = [5, 10, 15, 20] as const;
const MIN_DAILY_TARGET = 1;
const MAX_DAILY_TARGET = 50;

const JLPT_ORDER: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

interface JlptTabGroup {
  level: JlptLevel;
  items: KanjiEntry[];
}

function goalIdToJlptLevel(goalId: StudyGoalId): JlptLevel | null {
  switch (goalId) {
    case 'jlpt-n5':
      return 'N5';
    case 'jlpt-n4':
      return 'N4';
    case 'jlpt-n3':
      return 'N3';
    case 'jlpt-n2':
      return 'N2';
    case 'jlpt-n1':
      return 'N1';
    default:
      return null;
  }
}

const ONBOARDING_GRID_COLUMNS = 5;
const ONBOARDING_ROW_HEIGHT = 68;

interface VirtualizedOnboardingKanjiGridProps {
  level: JlptLevel;
  items: KanjiEntry[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  renderTile: (kanji: KanjiEntry) => React.ReactNode;
}

function VirtualizedOnboardingKanjiGrid({
  level,
  items,
  scrollRef,
  renderTile,
}: VirtualizedOnboardingKanjiGridProps) {
  const rows = useMemo(() => {
    const chunked: KanjiEntry[][] = [];
    for (let i = 0; i < items.length; i += ONBOARDING_GRID_COLUMNS) {
      chunked.push(items.slice(i, i + ONBOARDING_GRID_COLUMNS));
    }
    return chunked;
  }, [items]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ONBOARDING_ROW_HEIGHT,
    overscan: 5,
  });

  return (
    <ScrollArea
      viewportRef={scrollRef}
      viewportClassName="max-h-[400px] pr-2.5"
      viewportProps={{
        id: 'onboarding-kanji-panel',
        role: 'region',
        'aria-labelledby': `onboarding-tab-${level}`,
      }}
    >
      <div
        className="relative w-full"
        style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
      >
        {rowVirtualizer.getVirtualItems().map((vRow) => {
          const rowItems = rows[vRow.index];
          if (!rowItems) return null;
          return (
            <div
              key={vRow.key}
              className="absolute left-0 top-0 w-full grid grid-cols-5 gap-2 pb-2"
              style={{
                height: `${ONBOARDING_ROW_HEIGHT}px`,
                transform: `translateY(${vRow.start}px)`,
              }}
            >
              {rowItems.map(renderTile)}
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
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
              filled ? 'bg-[#A92F25]' : 'bg-muted'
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
  const kanjiScrollRef = useRef<HTMLDivElement | null>(null);

  const { onboardingService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { mutateAsync: completeOnboarding } = useCompleteOnboarding();
  const { importBackupJson } = useBackupActions();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [displayName, setDisplayName] = useState<string>('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<StudyGoalId>('jlpt-n5');
  const [dailyReviewTarget, setDailyReviewTarget] = useState<number>(DEFAULT_DAILY_TARGET);
  const [dailyTargetInput, setDailyTargetInput] = useState<string>(String(DEFAULT_DAILY_TARGET));
  const [dailyTargetError, setDailyTargetError] = useState<string | null>(null);
  const [activeJlptTab, setActiveJlptTab] = useState<JlptLevel>('N5');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [importError, setImportError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const trimmedName = displayName.trim();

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

  const jlptTabs: JlptTabGroup[] = useMemo(() => {
    const byGoal = catalogQuery.data?.kanjiByGoal;
    return JLPT_ORDER.map((level) => {
      const goalKey = `jlpt-${level.toLowerCase()}` as StudyGoalId;
      return {
        level,
        items: byGoal?.[goalKey] ?? [],
      };
    }).filter((tab) => tab.items.length > 0);
  }, [catalogQuery.data]);

  const selectedCountByLevel = useMemo(() => {
    const counts = new Map<JlptLevel, number>();
    for (const tab of jlptTabs) {
      let count = 0;
      for (const item of tab.items) {
        if (selectedIds.has(item.character)) count += 1;
      }
      counts.set(tab.level, count);
    }
    return counts;
  }, [jlptTabs, selectedIds]);

  const activeTabGroup: JlptTabGroup | undefined = useMemo(() => {
    if (jlptTabs.length === 0) return undefined;
    return (
      jlptTabs.find((tab) => tab.level === activeJlptTab) ?? jlptTabs[0]
    );
  }, [jlptTabs, activeJlptTab]);

  const activeTabSelectedCount = activeTabGroup
    ? (selectedCountByLevel.get(activeTabGroup.level) ?? 0)
    : 0;

  const allInActiveTabSelected = Boolean(
    activeTabGroup &&
      activeTabGroup.items.length > 0 &&
      activeTabSelectedCount === activeTabGroup.items.length
  );

  const handleSelectGoal = (goalId: StudyGoalId) => {
    setSelectedGoal(goalId);
    const goalLevel = goalIdToJlptLevel(goalId);
    if (goalLevel) {
      setActiveJlptTab(goalLevel);
    }
  };

  const handleGoalContinue = () => {
    const parsed = Number(dailyTargetInput);
    if (
      !dailyTargetInput.trim() ||
      !Number.isInteger(parsed) ||
      parsed < MIN_DAILY_TARGET ||
      parsed > MAX_DAILY_TARGET
    ) {
      setDailyTargetError(
        `Enter a whole number from ${MIN_DAILY_TARGET} to ${MAX_DAILY_TARGET}.`
      );
      return;
    }
    setDailyTargetError(null);
    setDailyReviewTarget(parsed);
    const goalLevel = goalIdToJlptLevel(effectiveGoal);
    const targetTab =
      (goalLevel && jlptTabs.some((t) => t.level === goalLevel)
        ? goalLevel
        : jlptTabs[0]?.level) ?? 'N5';
    setActiveJlptTab(targetTab);
    setStep(4);
  };

  const handleSelectTab = (level: JlptLevel) => {
    setActiveJlptTab(level);
    if (kanjiScrollRef.current) {
      kanjiScrollRef.current.scrollTop = 0;
    }
  };

  const toggleKanji = (character: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  };

  const handleSelectAllInTab = (items: KanjiEntry[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        next.add(item.character);
      }
      return next;
    });
  };

  const handleClearTab = (items: KanjiEntry[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        next.delete(item.character);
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
        goalType: effectiveGoal,
        dailyReviewTarget,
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
      <Button
        key={goal.id}
        variant="outline"
        aria-pressed={isSelected}
        onPress={() => handleSelectGoal(goal.id)}
        className={`w-full h-auto min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-3 whitespace-normal ${
          isSelected
            ? 'border-[#A92F25] bg-[#A92F25]/8 text-foreground hover:bg-[#A92F25]/12 hover:text-foreground'
            : 'bg-card text-card-foreground hover:border-[#23406B]'
        }`}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-snug">{goal.label}</div>
          <div className="text-xs font-normal text-muted-foreground leading-snug">
            {goal.subtitle}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono text-xs tabular-nums text-[#23406B] dark:text-[#6D94CE] font-medium">
            {count} kanji
          </span>
          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
              isSelected
                ? 'border-[#A92F25] bg-[#A92F25] text-white'
                : 'border-border bg-transparent'
            }`}
          >
            {isSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
          </span>
        </div>
      </Button>
    );
  };

  const renderKanjiTile = (kanji: KanjiEntry) => {
    const isKnown = selectedIds.has(kanji.character);
    return (
      <Button
        key={kanji.character}
        variant="outline"
        aria-pressed={isKnown}
        aria-label={`${kanji.character} (${kanji.meanings[0] ?? ''})`}
        onPress={() => toggleKanji(kanji.character)}
        className={`relative h-[60px] w-full flex-col justify-center py-2 px-1 ${
          isKnown
            ? 'border-[#4C6632] bg-[#4C6632] text-white hover:bg-[#3F5628] hover:text-white'
            : 'bg-card text-card-foreground hover:border-[#23406B]'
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
      </Button>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-body flex flex-col items-center px-4 py-8 sm:py-12">
      <main className="w-full max-w-2xl my-auto">
        {step > 1 && (
          <div className="flex items-center gap-3 mb-6">
            <Button
              variant="outline"
              onPress={() =>
                setStep(step === 4 ? 3 : step === 3 ? 2 : 1)
              }
              className="min-h-[48px] px-3.5 text-sm font-medium shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </Button>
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
                <span className="font-display text-2xl font-bold text-white">
                  漢
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
                  漢字ゴー / Kanji Go
                </h1>
                <p className="text-base text-muted-foreground">
                  Track every kanji you learn.
                </p>
              </div>
            </div>

            {importError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg border border-destructive/40 bg-destructive/10 text-sm text-destructive"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}

            <div className="space-y-3">
              <Button
                size="lg"
                onPress={() => setStep(2)}
                className="w-full min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#91261D] text-white text-base font-medium"
              >
                <span>Get started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>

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

              <Button
                variant="outline"
                size="lg"
                onPress={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-5 border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE] text-base font-medium"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Import backup</span>
              </Button>
            </div>

            <p className="text-center text-xs text-muted-foreground">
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
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                About you
              </h1>
              <p className="text-sm text-muted-foreground">
                We&apos;ll use your name to personalize your study space.
              </p>
            </div>

            <div className="space-y-4">
              <Field>
                <FieldLabel htmlFor="onboarding-display-name">
                  Display name <span className="text-[#A92F25]">*</span>
                </FieldLabel>
                <Input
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
                  className="min-h-[48px] px-3.5 text-base"
                />
                {nameError && (
                  <FieldError id="onboarding-name-error">
                    {nameError}
                  </FieldError>
                )}
              </Field>
            </div>

            <div className="space-y-3 pt-2">
              <Button
                type="submit"
                size="lg"
                className="w-full min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#91261D] text-white text-base font-medium"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Stored only on this device. You can edit this anytime in Settings.
              </p>
            </div>
          </form>
        )}

        {step === 3 && (
          <section className="space-y-6">
            <div className="space-y-1.5">
              {trimmedName && (
                <p className="text-sm font-medium text-[#23406B] dark:text-[#6D94CE]">
                  Nice to meet you, {trimmedName}!
                </p>
              )}
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                What are you working towards?
              </h1>
            </div>

            <div
              role="group"
              aria-label="Study goal"
              className="space-y-2.5"
            >
              {availableGoals.map(renderGoalCard)}
            </div>

            <Field className="pt-1">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel
                  htmlFor="onboarding-daily-target"
                  className="text-sm font-semibold"
                >
                  Daily kanji review target
                </FieldLabel>
                <span className="font-mono text-xs tabular-nums font-medium text-[#23406B] dark:text-[#6D94CE]">
                  {dailyReviewTarget} / day
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {DAILY_TARGET_PRESETS.map((val) => {
                  const active = dailyReviewTarget === val;
                  return (
                    <Button
                      key={val}
                      variant="outline"
                      aria-pressed={active}
                      onPress={() => {
                        setDailyReviewTarget(val);
                        setDailyTargetInput(String(val));
                        setDailyTargetError(null);
                      }}
                      className={`min-h-[48px] font-mono text-sm font-medium tabular-nums ${
                        active
                          ? 'border-[#A92F25] bg-[#A92F25]/10 text-[#A92F25] hover:bg-[#A92F25]/15 hover:text-[#A92F25]'
                          : 'bg-card hover:border-[#23406B]'
                      }`}
                    >
                      {val}
                    </Button>
                  );
                })}
                <Input
                  id="onboarding-daily-target"
                  type="number"
                  inputMode="numeric"
                  min={MIN_DAILY_TARGET}
                  max={MAX_DAILY_TARGET}
                  aria-label="Custom daily review target"
                  aria-invalid={Boolean(dailyTargetError)}
                  aria-describedby={
                    dailyTargetError ? 'onboarding-daily-target-error' : undefined
                  }
                  value={dailyTargetInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDailyTargetInput(raw);
                    if (!raw.trim()) {
                      setDailyTargetError(null);
                      return;
                    }
                    const parsed = Number(raw);
                    if (
                      Number.isInteger(parsed) &&
                      parsed >= MIN_DAILY_TARGET &&
                      parsed <= MAX_DAILY_TARGET
                    ) {
                      setDailyReviewTarget(parsed);
                      setDailyTargetError(null);
                    } else {
                      setDailyTargetError(
                        `Enter a whole number from ${MIN_DAILY_TARGET} to ${MAX_DAILY_TARGET}.`
                      );
                    }
                  }}
                  onBlur={() => {
                    const parsed = Number(dailyTargetInput);
                    if (
                      !dailyTargetInput.trim() ||
                      !Number.isInteger(parsed) ||
                      parsed < MIN_DAILY_TARGET ||
                      parsed > MAX_DAILY_TARGET
                    ) {
                      setDailyTargetInput(String(dailyReviewTarget));
                      setDailyTargetError(null);
                    }
                  }}
                  placeholder="1–50"
                  className="min-h-[48px] px-2 font-mono text-sm text-center tabular-nums"
                />
              </div>

              {dailyTargetError && (
                <FieldError id="onboarding-daily-target-error">
                  {dailyTargetError}
                </FieldError>
              )}
            </Field>

            <div className="space-y-3 pt-2">
              <Button
                size="lg"
                onPress={handleGoalContinue}
                className="w-full min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#91261D] text-white text-base font-medium"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                You can change this later in Settings.
              </p>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-5">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Tap the kanji you already know
              </h1>
              <p className="text-sm text-muted-foreground">
                We&apos;ll mark them mastered and spread their first reviews out.
              </p>
            </div>

            {jlptTabs.length > 0 && activeTabGroup && (
              <>
                <div
                  role="group"
                  aria-label="JLPT levels"
                  className="grid grid-cols-5 gap-1 sm:gap-1.5"
                >
                  {jlptTabs.map((tab) => {
                    const isActive = tab.level === activeTabGroup.level;
                    const tabSelected = selectedCountByLevel.get(tab.level) ?? 0;
                    const allSelected =
                      tab.items.length > 0 && tabSelected === tab.items.length;

                    return (
                      <Button
                        key={tab.level}
                        id={`onboarding-tab-${tab.level}`}
                        variant="outline"
                        aria-pressed={isActive}
                        aria-controls="onboarding-kanji-panel"
                        onPress={() => handleSelectTab(tab.level)}
                        className={`h-auto min-h-[48px] min-w-0 px-1 py-1.5 flex-col gap-0.5 ${
                          isActive
                            ? 'border-[#A92F25] bg-[#A92F25]/10 text-foreground hover:bg-[#A92F25]/15'
                            : 'bg-card text-muted-foreground hover:border-[#23406B]'
                        }`}
                      >
                        <span
                          className={`text-xs font-bold leading-none ${
                            isActive ? 'text-[#A92F25]' : 'text-foreground'
                          }`}
                        >
                          {tab.level}
                        </span>
                        <span
                          className={`font-mono text-[10px] sm:text-[11px] leading-none tabular-nums whitespace-nowrap ${
                            allSelected || tabSelected > 0
                              ? 'text-[#4C6632] dark:text-[#57B389] font-medium'
                              : 'text-muted-foreground'
                          }`}
                        >
                          {tabSelected}/{tab.items.length}
                        </span>
                      </Button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      isDisabled={allInActiveTabSelected}
                      onPress={() => handleSelectAllInTab(activeTabGroup.items)}
                      className="min-h-[48px] px-3.5 border-[#4C6632]/40 text-xs font-medium text-[#4C6632] dark:text-[#57B389] hover:bg-[#4C6632]/10"
                    >
                      Select all {activeTabGroup.level}
                    </Button>
                    <Button
                      variant="outline"
                      isDisabled={activeTabSelectedCount === 0}
                      onPress={() => handleClearTab(activeTabGroup.items)}
                      className="min-h-[48px] px-3.5 text-xs font-medium"
                    >
                      Clear {activeTabGroup.level}
                    </Button>
                  </div>

                  <span className="font-mono text-xs tabular-nums font-medium text-[#4C6632] dark:text-[#57B389] shrink-0">
                    {selectedIds.size} selected
                  </span>
                </div>

                <VirtualizedOnboardingKanjiGrid
                  level={activeTabGroup.level}
                  items={activeTabGroup.items}
                  scrollRef={kanjiScrollRef}
                  renderTile={renderKanjiTile}
                />
              </>
            )}

            <div className="space-y-2.5 pt-2">
              <Button
                size="lg"
                isDisabled={isSubmitting}
                onPress={() => {
                  void handleFinish(Array.from(selectedIds));
                }}
                className="w-full min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#91261D] text-white text-base font-medium"
              >
                <span>Finish</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>

              <Button
                variant="outline"
                size="lg"
                isDisabled={isSubmitting}
                onPress={() => {
                  void handleFinish([]);
                }}
                className="w-full min-h-[48px] px-5 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Skip for now
              </Button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
