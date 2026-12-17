import { useContext } from 'react';
import {
  AppServicesContext,
  type AppServicesContextValue,
} from '@/presentation/context/AppServicesContext';

export function useAppServices(): AppServicesContextValue {
  const ctx = useContext(AppServicesContext);
  if (!ctx) {
    throw new Error('useAppServices must be used inside AppServicesProvider');
  }
  return ctx;
}
