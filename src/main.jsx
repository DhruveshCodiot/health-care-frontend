import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/app/App';
import AppProviders from '@/app/providers/AppProviders';
import { store } from '@/app/store';
import { syncAppearanceToDocument } from '@/app/theme';
import { setupAuthSync } from '@/app/authSync';
import { ENV } from '@/config/env';
import '@/styles/globals.css';

setupAuthSync(store);
syncAppearanceToDocument(store);

const enableMocking = async () => {
  // Checked against the raw (statically replaced) variable so production builds drop the mock chunk.
  const mockDomain = import.meta.env.VITE_ENABLE_MOCK_API === 'true';
  const mockAuth = import.meta.env.VITE_MOCK_AUTH === 'true';
  if ((!mockDomain && !mockAuth) || ENV.isProduction) return;
  const { startMockApi } = await import('@/mocks/browser');
  await startMockApi();
};

enableMocking().then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <AppProviders store={store}>
        <App />
      </AppProviders>
    </StrictMode>,
  );
});
