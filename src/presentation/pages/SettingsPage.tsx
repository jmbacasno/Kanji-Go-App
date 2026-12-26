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
import { toLocalDateKey } from '@/shared/utils/date';
import type { GoalType } from '@/domain/entities/kanji';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  Select,
  SelectItem,
  SelectListBox,
  SelectPopover,
  SelectTrigger,
  SelectValue,
  buttonVariants,
} from '@/presentation/components/ui/primitives';
import {
  useUpdateUser,
  useUserQuery,
} from '@/presentation/hooks/useAppData';
import { useBackupActions } from '@/presentation/hooks/useStudyMutations';
import { cn } from '@/presentation/utils/cn';
import { SETTINGS_GOAL_CHOICES } from '@/presentation/utils/goalUi';

const DAILY_PRESETS = [5, 10, 15, 20] as const;

export function SettingsPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const {
    exportBackupJson,
    markBackupExported,
    importBackupJson,
    resetAllData,
  } = useBackupActions();

  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState<boolean>(false);

  const displayNameValue = displayNameDraft ?? user.displayName;
  const isProfileDirty =
    displayNameDraft !== null &&
    displayNameDraft.trim() !== user.displayName;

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
    });
    setDisplayNameDraft(null);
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
    <div className="w-full space-y-6">
      <header className="border-b border-border pb-5 space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, daily study target, appearance theme, and portable JSON backups.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-bold">
            Profile
          </CardTitle>
          <CardDescription>
            Update the name shown on your home greeting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4 max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveProfile();
            }}
            noValidate
          >
            <Field data-invalid={profileMessage?.type === 'error' || undefined}>
              <FieldLabel htmlFor="settings-display-name">
                Display Name
              </FieldLabel>
              <Input
                id="settings-display-name"
                type="text"
                autoComplete="given-name"
                maxLength={40}
                value={displayNameValue}
                aria-invalid={profileMessage?.type === 'error' || undefined}
                onChange={(e) => {
                  setProfileMessage(null);
                  setDisplayNameDraft(e.target.value);
                }}
                placeholder="Your name"
                className="h-10"
              />
              {profileMessage?.type === 'error' && (
                <FieldError>{profileMessage.text}</FieldError>
              )}
            </Field>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" isDisabled={!isProfileDirty}>
                Save Profile
              </Button>
              {profileMessage?.type === 'success' && (
                <span
                  role="status"
                  className="text-xs font-medium text-[#2E7D5B] dark:text-[#57B389]"
                >
                  {profileMessage.text}
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-bold">
            Study Goal &amp; Daily Target
          </CardTitle>
          <CardDescription>
            Choose your active JLPT level and daily flashcard review cap.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="gap-6">
            <Field className="max-w-xs">
              <Select
                selectedKey={user.goalType}
                onSelectionChange={(key) => {
                  if (key !== null) {
                    void updateUser({ goalType: String(key) as GoalType });
                  }
                }}
              >
                <FieldLabel>Active Study Goal</FieldLabel>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopover>
                  <SelectListBox>
                    {SETTINGS_GOAL_CHOICES.map((g) => (
                      <SelectItem key={g.id} id={g.id}>
                        {g.label}
                      </SelectItem>
                    ))}
                  </SelectListBox>
                </SelectPopover>
              </Select>
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-2 max-w-md">
                <FieldTitle>Daily Kanji Review Target</FieldTitle>
                <span className="font-mono text-xs tabular-nums font-medium text-muted-foreground">
                  {user.dailyReviewTarget} / day
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {DAILY_PRESETS.map((val) => {
                  const active = user.dailyReviewTarget === val;
                  return (
                    <Button
                      key={val}
                      type="button"
                      variant={active ? 'default' : 'outline'}
                      aria-pressed={active}
                      onPress={() => {
                        void updateUser({ dailyReviewTarget: val });
                      }}
                      className="font-mono tabular-nums min-w-12"
                    >
                      {val}
                    </Button>
                  );
                })}
                <InputGroup className="w-32">
                  <InputGroupInput
                    type="number"
                    min={1}
                    max={50}
                    aria-label="Custom daily review target"
                    value={String(user.dailyReviewTarget)}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (
                        Number.isFinite(parsed) &&
                        parsed >= 1 &&
                        parsed <= 50
                      ) {
                        void updateUser({ dailyReviewTarget: parsed });
                      }
                    }}
                    className="font-mono tabular-nums"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText className="text-xs">/day</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
              </div>
              <FieldDescription>
                Choose a preset or enter a custom limit between 1 and 50.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-bold">
            Appearance &amp; Audio
          </CardTitle>
          <CardDescription>
            Customize display theme and interactive quiz sound effects.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2.5">
            <span className="block text-sm font-medium">Theme</span>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <Button
                type="button"
                variant={user.theme === 'light' ? 'default' : 'outline'}
                aria-pressed={user.theme === 'light'}
                onPress={() => {
                  void updateUser({ theme: 'light' });
                }}
                className="h-10"
              >
                <Sun className="size-4" aria-hidden="true" />
                <span>Light</span>
              </Button>

              <Button
                type="button"
                variant={user.theme === 'dark' ? 'default' : 'outline'}
                aria-pressed={user.theme === 'dark'}
                onPress={() => {
                  void updateUser({ theme: 'dark' });
                }}
                className="h-10"
              >
                <Moon className="size-4" aria-hidden="true" />
                <span>Dark</span>
              </Button>
            </div>
          </div>

          <div className="pt-5 border-t border-border space-y-2.5">
            <span className="block text-sm font-medium">
              Quiz Sound Effects
            </span>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <Button
                type="button"
                variant={(user.soundEnabled ?? true) ? 'default' : 'outline'}
                aria-pressed={(user.soundEnabled ?? true) === true}
                onPress={() => {
                  void updateUser({ soundEnabled: true });
                }}
                className="h-10"
              >
                <Volume2 className="size-4" aria-hidden="true" />
                <span>Sound On</span>
              </Button>

              <Button
                type="button"
                variant={!(user.soundEnabled ?? true) ? 'default' : 'outline'}
                aria-pressed={(user.soundEnabled ?? true) === false}
                onPress={() => {
                  void updateUser({ soundEnabled: false });
                }}
                className="h-10"
              >
                <VolumeX className="size-4" aria-hidden="true" />
                <span>Muted</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-bold">
            Backup &amp; Restore
          </CardTitle>
          <CardDescription>
            Export your IndexedDB progress to a validated JSON file or restore from a saved backup.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onPress={() => {
                void handleExport();
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Export JSON Backup</span>
            </Button>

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
            <Button
              type="button"
              variant="outline"
              onPress={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" aria-hidden="true" />
              <span>Import JSON Backup</span>
            </Button>
          </div>

          {backupMessage && (
            <div
              role={backupMessage.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center gap-2 text-xs font-medium ${
                backupMessage.type === 'error'
                  ? 'text-destructive'
                  : 'text-[#2E7D5B] dark:text-[#57B389]'
              }`}
            >
              {backupMessage.type === 'error' ? (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{backupMessage.text}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold leading-none">
              Credits &amp; Attributions
            </h2>
            <p className="text-sm text-muted-foreground">
              Review open-source libraries, Google Fonts typefaces, and KanjiVG stroke data licenses used in Kanji Go.
            </p>
          </div>

          <Link
            to="/credits"
            className={cn(buttonVariants({ variant: 'outline' }), 'shrink-0')}
          >
            <span>View Attributions</span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="font-display text-xl font-bold text-destructive">
            Reset Progress
          </CardTitle>
          <CardDescription>
            Permanently clears your profile, settings, kanji statuses, and review history from this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {confirmingReset ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="destructive"
                onPress={() => {
                  void handleResetConfirm();
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Confirm Permanent Reset</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onPress={() => setConfirmingReset(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onPress={() => setConfirmingReset(true)}
              className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive data-hovered:bg-destructive/10 data-hovered:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>Reset All Data</span>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
