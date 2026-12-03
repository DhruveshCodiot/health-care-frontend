import { setupWorker } from 'msw/browser';
import apiClient from '@/services/apiClient';
import { handlers } from './handlers';
import { createMockMatcher } from './mockMatcher';

export const worker = setupWorker(...handlers);

/**
 * Start the service worker. Requests without a mock handler (the real backend endpoints)
 * pass through to the network untouched.
 */
export const startMockApi = async () => {
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });
  apiClient.setMockMatcher(createMockMatcher(handlers));
};
