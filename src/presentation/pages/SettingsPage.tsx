import { useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Moon,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toLocalDateKey } from '@/presentation/utils/dateKey';
import type { GoalType } from '@/domain/entities/kanji';
import {
  useSettingsQuery,
  useUpdateSettings,
  useUpdateUser,
  useUserQuery,
} from '@/presentation/hooks/useAppData';
import { useBackupActions } from '@/presentation/hooks/useStudyMutations';
import { SETTINGS_GOAL_CHOICES } from '@/presentation/utils/goalUi';

const DAILY_PRESETS = [5, 10, 15, 20] as const;

export function SettingsPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { user } = useUserQuery();
  const { settings } = useSettingsQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const { mutateAsync: updateSettings } = useUpdateSettings();
  const {
    exportBackupJson,
    markBackupExported,
    importBackupJson,
    resetAllData,
  } = useBackupActions();

  const [profileDraft, setProfileDraft] = useState<{
    displayName: string;
    dateOfBirth: string;
  } | null>(null);
  const [profileMessage, setProfileMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState<boolean>(false);

  const displayNameValue = profileDraft?.displayName ?? user.displayName;
  const dateOfBirthValue =
    profileDraft?.dateOfBirth ?? user.dateOfBirth ?? '';
  const maxBirthDate = toLocalDateKey();
  const isProfileDirty =
    profileDraft !== null &&
    (profileDraft.displayName.trim() !== user.displayName ||
      (profileDraft.dateOfBirth || null) !== user.dateOfBirth);

  const handleSaveProfile = async () => {
    const trimmed = displayNameValue.trim();
    if (!trimmed) {
      setProfileMessage({
        type: 'error',
        text: 'Display name cannot be empty.',
      });
      return;
    }
    await updateUser({
      displayName: trimmed,
      dateOfBirth: dateOfBirthValue || null,
    });
    setProfileDraft(null);
    setProfileMessage({
      type: 'success',
      text: 'Profile saved.',
    });
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kanji-go-backup-${toLocalDateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    void markBackupExported();
    setBackupMessage({
      type: 'success',
      text: 'Backup JSON downloaded successfully.',
    });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupMessage(null);

    try {
      const text = await file.text();
      const result = await importBackupJson(text);
      if (!result.ok) {
        setBackupMessage({ type: 'error', text: result.error });
        return;
      }
      setBackupMessage({
        type: 'success',
        text: 'Backup validated and restored to IndexedDB.',
      });
    } catch {
      setBackupMessage({
        type: 'error',
        text: 'Could not read the selected file.',
      });
    }
  };

  const handleResetConfirm = async () => {
    await resetAllData();
    setConfirmingReset(false);
    navigate('/onboarding', { replace: true });
  };

  return (
    <div className="max-w-3xl space-y-8">
      <header className="border-b border-[#E5E1D8] dark:border-[#2C2A25] pb-5 space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
          Manage your profile, daily study target, appearance theme, and portable JSON backups.
        </p>
      </header>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-xl font-bold">Profile</h2>

        <form
          className="space-y-4 max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveProfile();
          }}
          noValidate
        >
          <div className="space-y-1.5">
            <label
              htmlFor="settings-display-name"
              className="block text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]"
            >
              Display Name
            </label>
            <input
              id="settings-display-name"
              type="text"
              autoComplete="given-name"
              maxLength={40}
              value={displayNameValue}
              onChange={(e) => {
                setProfileMessage(null);
                setProfileDraft({
                  displayName: e.target.value,
                  dateOfBirth: dateOfBirthValue,
                });
              }}
              placeholder="Your name"
              className="w-full h-11 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-dob"
              className="block text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]"
            >
              Date of Birth (optional)
            </label>
            <input
              id="settings-dob"
              type="date"
              max={maxBirthDate}
              value={dateOfBirthValue}
              onChange={(e) => {
                setProfileMessage(null);
                setProfileDraft({
                  displayName: displayNameValue,
                  dateOfBirth: e.target.value,
                });
              }}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!isProfileDirty}
              className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#1C1B19] dark:bg-[#F3EFE6] text-white dark:text-[#1C1B19] text-xs font-medium disabled:opacity-40 transition-opacity"
            >
              Save Profile
            </button>
            {profileMessage && (
              <span
                role={profileMessage.type === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium ${
                  profileMessage.type === 'error'
                    ? 'text-[#C83E3B] dark:text-[#F06B68]'
                    : 'text-[#2E7D5B] dark:text-[#57B389]'
                }`}
              >
                {profileMessage.text}
              </span>
            )}
          </div>
        </form>
      </section>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-xl font-bold">
          Study Goal &amp; Daily Target
        </h2>

        <div className="space-y-2">
          <label
            htmlFor="goal-select"
            className="block text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]"
          >
            Active Study Goal
          </label>
          <select
            id="goal-select"
            value={settings.goalType}
            onChange={(e) => {
              void updateSettings({ goalType: e.target.value as GoalType });
            }}
            className="w-full sm:w-72 h-11 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] text-sm"
          >
            {SETTINGS_GOAL_CHOICES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5E5A52] dark:text-[#A39E93]">
              Daily Kanji Review Target
            </span>
            <span className="font-mono tabular-nums font-medium">
              {settings.dailyReviewTarget} / day
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {DAILY_PRESETS.map((val) => {
              const active = settings.dailyReviewTarget === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    void updateSettings({ dailyReviewTarget: val });
                  }}
                  aria-pressed={active}
                  className={`h-10 px-4 rounded-lg border font-mono text-sm tabular-nums transition-colors ${
                    active
                      ? 'border-[#1C1B19] bg-[#1C1B19] text-white dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#1C1B19]'
                      : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
            <input
              type="number"
              min={1}
              max={50}
              aria-label="Custom daily review target"
              value={settings.dailyReviewTarget}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) {
                  void updateSettings({ dailyReviewTarget: parsed });
                }
              }}
              className="w-24 h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] font-mono text-sm tabular-nums"
            />
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 space-y-5">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold">Theme</h2>
          <div className="grid grid-cols-2 gap-3 max-w-sm">
            <button
              type="button"
              onClick={() => {
                void updateSettings({ theme: 'light' });
              }}
              aria-pressed={settings.theme === 'light'}
              className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-xs font-medium transition-colors ${
                settings.theme === 'light'
                  ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25]'
              }`}
            >
              <Sun className="w-4 h-4" aria-hidden="true" />
              <span>Washi Light</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void updateSettings({ theme: 'dark' });
              }}
              aria-pressed={settings.theme === 'dark'}
              className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-xs font-medium transition-colors ${
                settings.theme === 'dark'
                  ? 'border-[#C83E3B] bg-[#C83E3B]/20 text-[#F06B68]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25]'
              }`}
            >
              <Moon className="w-4 h-4" aria-hidden="true" />
              <span>Sumi Dark</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] space-y-3">
          <h3 className="font-display text-lg font-bold">Quiz Sound Effects</h3>
          <div className="grid grid-cols-2 gap-3 max-w-sm">
            <button
              type="button"
              onClick={() => {
                void updateSettings({ soundEnabled: true });
              }}
              aria-pressed={(settings.soundEnabled ?? true) === true}
              className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-xs font-medium transition-colors ${
                (settings.soundEnabled ?? true)
                  ? 'border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#2E7D5B] dark:text-[#57B389]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25]'
              }`}
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Sound On</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void updateSettings({ soundEnabled: false });
              }}
              aria-pressed={(settings.soundEnabled ?? true) === false}
              className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-xs font-medium transition-colors ${
                !(settings.soundEnabled ?? true)
                  ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25]'
              }`}
            >
              <VolumeX className="w-4 h-4" aria-hidden="true" />
              <span>Muted</span>
            </button>
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold">
            Backup &amp; Restore
          </h2>
          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Export your IndexedDB progress to a validated JSON file or restore from a saved backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-lg bg-[#1C1B19] dark:bg-[#F3EFE6] text-white dark:text-[#1C1B19] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void handleImportFile(e);
            }}
            className="hidden"
            aria-label="Import backup JSON"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import JSON Backup</span>
          </button>
        </div>

        {backupMessage && (
          <div
            role={backupMessage.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 text-xs font-medium ${
              backupMessage.type === 'error'
                ? 'text-[#C83E3B] dark:text-[#F06B68]'
                : 'text-[#2E7D5B] dark:text-[#57B389]'
            }`}
          >
            {backupMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{backupMessage.text}</span>
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold">
            Credits &amp; Attributions
          </h2>
          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Review open-source libraries, Google Fonts typefaces, and KanjiVG stroke data licenses used in Kanji Go.
          </p>
        </div>

        <Link
          to="/credits"
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
        >
          <span>View Attributions</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </Link>
      </section>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#C83E3B]/35 rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#C83E3B] dark:text-[#F06B68]">
            Reset Progress
          </h2>
          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Permanently clears your profile, settings, kanji statuses, and review history from this device.
          </p>
        </div>

        {confirmingReset ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                void handleResetConfirm();
              }}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#C83E3B] text-xs font-semibold text-white hover:bg-[#AE322F] transition-colors"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Confirm Permanent Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="h-11 px-4 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-[#C83E3B]/50 text-xs font-medium text-[#C83E3B] dark:text-[#F06B68] hover:bg-[#C83E3B]/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Reset All Data</span>
          </button>
        )}
      </section>
    </div>
  );
}
