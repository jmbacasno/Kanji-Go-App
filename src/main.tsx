import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createAppServices } from '@/composition';
import { App } from '@/presentation/App';
import { AppServicesProvider } from '@/presentation/context/AppServicesContext';
import '@/presentation/styles/global.css';

const services = createAppServices();
const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppServicesProvider services={services}>
        <App />
      </AppServicesProvider>
    </QueryClientProvider>
  </StrictMode>
);
