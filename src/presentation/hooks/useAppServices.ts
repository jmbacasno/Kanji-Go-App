import { useContext } from 'react';
import type { AppServices } from '@/composition';
import { AppServicesContext } from '@/presentation/context/AppServicesContext';

export function useAppServices(): AppServices {
  const ctx = useContext(AppServicesContext);
  if (!ctx) {
    throw new Error('useAppServices must be used inside AppServicesProvider');
  }
  return ctx;
}
