import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createAppServices } from '@/composition';
import { App } from '@/presentation/App';
import { AppServicesProvider } from '@/presentation/context/AppServicesContext';
import '@/presentation/theme/theme.css';

const services = createAppServices();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppServicesProvider services={services}>
      <App />
    </AppServicesProvider>
  </StrictMode>
);
