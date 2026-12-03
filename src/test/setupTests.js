import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { resetAuthMock } from '@/mocks/auth/authMock';
import { handlers } from '@/mocks/handlers';
import { createMockMatcher } from '@/mocks/mockMatcher';
import { server } from '@/mocks/server';
import apiClient from '@/services/apiClient';
import { mockDomainSession } from '@/services/mockDomainSession';

// jsdom gaps used by layout/charts.
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (!window.IntersectionObserver) {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}

// jsdom has no canvas: return null (as a browser without WebGL would) instead of logging
// "not implemented" for every WebGL effect.
HTMLCanvasElement.prototype.getContext = () => null;

window.scrollTo = vi.fn();

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'warn' });
  apiClient.setMockMatcher(createMockMatcher(handlers));
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetAuthMock();
  apiClient.reset();
  mockDomainSession.clear();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterAll(() => server.close());
