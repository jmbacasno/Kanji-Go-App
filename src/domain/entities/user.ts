export interface UserRecord {
  displayName: string;
  dateOfBirth: string | null;
  onboardingCompletedAt: string | null;
  lastBackupExportAt: string | null;
}

export const DEFAULT_USER: UserRecord = {
  displayName: '',
  dateOfBirth: null,
  onboardingCompletedAt: null,
  lastBackupExportAt: null,
};
