# MediCare HMS — Hospital Management Dashboard

A production-grade hospital management dashboard built with **React 18, Redux Toolkit, React Router 6, Formik + Yup, Axios and Recharts**. It covers patients, appointments, doctors, departments, admissions, beds, pharmacy, laboratory, billing, staff, reports and settings, with role-based access, a mock API for frontend-only development, and separate development, staging and production configurations.

The visual hierarchy is inspired by the [DashboardPack hospital dashboard](https://demo.dashboardpack.com/hospital-react-dashboard/), but every component here is implemented independently.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Quick start](#quick-start)
4. [Folder structure](#folder-structure)
5. [Environment setup](#environment-setup)
6. [Mock API](#mock-api)
7. [API integration](#api-integration)
8. [Authentication](#authentication)
9. [Redux architecture](#redux-architecture)
10. [Routing & permissions](#routing--permissions)
11. [Forms & validation](#forms--validation)
12. [UI system](#ui-system)
13. [Testing](#testing)
14. [Build & deployment](#build--deployment)
15. [Coding standards](#coding-standards)
16. [Troubleshooting](#troubleshooting)

---

## Features

| Area              | What's included                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**          | Login (with Remember me), signup with password-strength meter, forgot/reset password, session restore, token refresh, cross-tab logout, session-expiry handling                                                        |
| **Layout**        | Collapsible sidebar with nested menus and an active-route indicator, a mobile drawer, a header with global search, notifications and user menu, breadcrumbs, a footer, and dark mode                                   |
| **Dashboard**     | KPI cards, admissions and discharges chart (7d/30d/90d/1y), bed occupancy, upcoming appointments (view/edit/cancel), recent activity, billing summary                                                                  |
| **Clinical**      | Patients (list, add/edit, details with history, appointments, billing and documents), appointments (list and calendar), doctors (grid/table, schedule), departments (stats, beds, doctors)                             |
| **Inpatient**     | Admissions, discharges and transfers, plus a visual bed map with status management                                                                                                                                     |
| **Services**      | Pharmacy (inventory, stock, prescriptions, suppliers, expiry) and laboratory (orders, results, critical flags)                                                                                                         |
| **Finance**       | Billing overview, invoices with line items and payment recording, payments, insurance claims, refunds                                                                                                                  |
| **Admin**         | Staff management, reports with CSV export, and settings (general, profile, security, notifications)                                                                                                                    |
| **Customize**     | Light/Dark/System theme, colour presets + custom brand colour (auto contrast-adjusted), density, Sidebar/Top Nav layout, fluid/boxed container, LTR/RTL — from the header palette button or Settings                   |
| **Cross-cutting** | Permission-based navigation and route guards, a Ctrl/⌘ + K command palette, toasts, confirm dialogs, loading/empty/error states, error boundaries, responsive tables that switch to cards on mobile, and accessibility |

## Tech stack

- **React 18** (hooks, `lazy` + `Suspense` route splitting) on **Vite 5**
- **Redux Toolkit** and React Redux for global state
- **React Router 6** using `createBrowserRouter`
- **Axios** behind a single `apiClient` with interceptors
- **Formik** and **Yup** for forms and validation
- **Recharts** for charts; **lucide-react** for icons
- **CSS Modules** plus CSS custom properties for design tokens and dark mode
- **MSW 2** for the mock API, in the browser and in tests
- **Vitest** and **React Testing Library**
- **ESLint 9** (flat config, react, hooks, jsx-a11y) and **Prettier 3**

## Quick start

```bash
npm install
npm run dev          # http://localhost:5178 — uses the mock API by default
```

Sign-in uses the **FlowEHR API** (see [Authentication](#authentication)). Put the API URL in `.env.development.local`:

```env
FLOWEHR_PROXY_TARGET=https://<your-api-host>     # e.g. the dev tunnel
FLOWEHR_PROXY_ORIGIN=http://localhost:5173       # an origin the API's CORS_ORIGINS allows
```

All FlowEHR demo accounts use the password `Riverstone-Lantern-2026`. On first sign-in each account sets up an authenticator app.

| Account                    | Lands on                               |
| -------------------------- | -------------------------------------- |
| `superadmin@flowehr.test`  | Overview (super admin, no practice)    |
| `owner@riverbend.test`     | Overview (owner → admin)               |
| `frontdesk@riverbend.test` | Front Desk dashboard (receptionist)    |
| `pt@riverbend.test`        | Doctor dashboard (clinician)           |
| `floater@example.test`     | Practice picker, then Doctor dashboard |
| `suspended@riverbend.test` | "No access"                            |

To work offline, set `VITE_FLOWEHR_MOCK=true` and `VITE_FLOWEHR_ENCRYPTION=off`. The same accounts then work against the in-browser mock, which accepts the code `123456`.

## Folder structure

```text
frontend/
├── public/                    # favicon, logo, mockServiceWorker.js (generated by MSW)
├── src/
│   ├── app/                   # App, router, store, providers, app-level slices (ui, notifications), CRUD slice factory
│   ├── assets/
│   ├── components/
│   │   ├── common/            # Button, Input, Select, Modal, Drawer, DataTable, Tabs, StatCard, Toast, ErrorBoundary, …
│   │   ├── form/              # Formik-bound FormInput, FormSelect, FormDatePicker, FormPasswordInput, FormFileUpload, …
│   │   ├── layout/            # MainLayout, AuthLayout, Sidebar, Header, Breadcrumb, PageContainer, Footer
│   │   └── charts/            # LineChart, AreaChart, BarChart, DonutChart (+ theme tokens, a11y data tables)
│   ├── config/                # env.js, api.config.js (endpoints), app.config.js
│   ├── constants/             # routes, roles, permissions, statuses, messages
│   ├── features/<feature>/    # pages/, components/, <feature>Service.js, <feature>Slice.js, <feature>Hooks.js, __tests__/
│   ├── hooks/                 # useApi, useAuth, useCrud, useListQuery, usePagination, usePermission, useDebounce, useModal, …
│   ├── mocks/                 # MSW browser/node setup, in-memory db, seeded data, handlers per feature
│   ├── routes/                # ProtectedRoute, PublicRoute, PermissionRoute, routeConfig (lazy pages), navigationConfig
│   ├── services/              # apiClient, authInterceptor, errorHandler, storageService, crudService
│   ├── styles/                # variables (design tokens), reset, globals, responsive
│   ├── test/                  # setupTests, renderWithProviders
│   ├── utils/                 # formatDate, formatCurrency, permissions, error, helpers, storage
│   ├── validations/           # Shared Yup rules + per-domain schemas
│   └── main.jsx
├── .env.development / .env.staging / .env.production / .env.example
├── eslint.config.js, prettier.config.js, vite.config.js
└── .github/workflows/ci.yml
```

## Environment setup

Vite picks the env file from the mode:

| Command                              | Mode        | File               |
| ------------------------------------ | ----------- | ------------------ |
| `npm run dev`                        | development | `.env.development` |
| `npm run build:staging`              | staging     | `.env.staging`     |
| `npm run build` / `build:production` | production  | `.env.production`  |
| `npm test`                           | test        | `.env.test`        |

| Variable               | Purpose                                                                                 |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `VITE_APP_ENV`         | `development` \| `staging` \| `production` (shown as a footer badge outside production) |
| `VITE_APP_NAME`        | Display name                                                                            |
| `VITE_API_BASE_URL`    | Backend base URL, e.g. `https://api.example.com/api/v1`                                 |
| `VITE_API_TIMEOUT`     | Request timeout in ms                                                                   |
| `VITE_ENABLE_MOCK_API` | `true` to serve the API from MSW in the browser                                         |

Notes:

- Read env values **only** through `src/config/env.js` (`ENV`).
- To override settings locally, create `.env.development.local` (git-ignored).
- Every `VITE_*` value ships to the browser. **Never put secrets or private keys in them.**
- Production builds refuse to start the mock API, even if the flag is set.

## Mock API

With `VITE_ENABLE_MOCK_API=true`, `main.jsx` starts an MSW service worker before rendering. Every request to `VITE_API_BASE_URL` is then answered from an in-memory database seeded with realistic, deterministic data: 128 patients, 24 doctors, 10 departments, 276 beds, 220 appointments, 160 invoices, plus pharmacy, lab and staff records.

- **Handlers:** `src/mocks/handlers/<feature>Handlers.js`. Standard REST resources use `createCrudHandlers()` from `src/mocks/crud.js`, which supports search, filters, sorting and pagination.
- **Data:** `src/mocks/db.js` holds the shared collections, and seed generators live in `src/mocks/data/`.
- **Persistence:** changes such as creating a patient last until a page reload.
- **Auth:** endpoints require the bearer token issued by `/auth/login`, so the 401 → refresh → session-expired path can be exercised.
- **Tests:** `src/mocks/server.js` runs the same handlers in Node.

Mock endpoints include `POST /auth/login`, `POST /auth/signup`, `GET /dashboard`, and CRUD for `/patients`, `/appointments`, `/doctors`, `/departments`, `/beds`, `/admissions`, `/pharmacy/*`, `/laboratory/*`, `/billing/*`, `/staff` and `/reports/:type`. There are also `GET /search` and `/notifications`.

To use a real backend in development, set `VITE_ENABLE_MOCK_API=false` and point `VITE_API_BASE_URL` at it.

## API integration

Data always flows in one direction:

```text
Page → Feature component → Feature hook → Redux thunk / service → apiClient → Backend
```

- **`services/apiClient.js`** is the only Axios instance. It attaches `Authorization: Bearer <token>` and unwraps responses to the backend envelope `{ success, message, data, meta }`.
- **`services/authInterceptor.js`** handles a `401` by sending one queued refresh request (`POST /auth/refresh`) and retrying the original call. If the refresh fails, it clears the session, dispatches `sessionExpired` and shows a "Session expired" toast.
- **`services/errorHandler.js`** turns every failure into an `AppError`: `{ status, code, message, fieldErrors }`. Messages are user-friendly. Backend text is shown only for 4xx validation-type responses, never for 5xx. Field errors (`errors: [{ field, message }]`) map directly onto Formik fields via `applyApiErrorsToForm`.
- **`services/crudService.js`**: `createCrudService('/patients')` returns `list`, `getById`, `create`, `update`, `patch` and `remove`. Feature services spread it and add custom calls.

**Switching from the mock API to a real API needs no UI changes.** Point the env at your backend and make sure it follows the response format below.

```json
{ "success": true, "message": "Patients fetched successfully", "data": [], "meta": { "page": 1, "limit": 10, "total": 100, "totalPages": 10 } }
{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "Email is invalid" }] }
```

List endpoints accept `page`, `limit`, `search`, `sortBy`, `sortOrder` and feature filters (for example `status`, `departmentId`, `from`, `to`).

## Authentication

Sign-in goes to the **FlowEHR API**, which uses a cookie session with CSRF protection and encrypted payloads. Hospital data (patients, beds, billing and so on) is still served by the mock API.

**Connection**

- The browser only talks to its own origin. In development, the Vite proxy (`vite.config.js`) forwards `/api` to `FLOWEHR_PROXY_TARGET` and sets the tunnel's skip-warning header.
- The proxy also sends `FLOWEHR_PROXY_ORIGIN` as the request origin, because the API only allows origins listed in its `CORS_ORIGINS`. That is how the app runs on port 5178.
- The session cookie `__Host-flowehr_sid` is HttpOnly, Secure and `SameSite=Strict`. Because the app and API share an origin, the browser always sends it.
- In staging and production, serve the API on the same site (a reverse proxy for `/api`).
- Use Chrome or Edge on `http://localhost`. Safari refuses Secure cookies over plain HTTP.

**Payload encryption** (`VITE_FLOWEHR_ENCRYPTION=required`; `src/services/flowehr/secureChannel.js`)

- `POST /secure-channel` performs an ECDH P-256 key exchange. HKDF-SHA256 (info `flowehr-payload-v1`) derives an AES-256-GCM key, which is never extractable and lives in memory only.
- Each request body becomes `{ iv, ct }`, encrypting `{ ts, nonce, body }` with the additional data `req|keyId|METHOD|path`. Every request sends `X-Encryption-Key-Id`.
- Responses marked `X-Encrypted: 1` are decrypted with `res|keyId|METHOD|path|status`.
- The channel is reopened when it nears expiry, and once on a channel error.

**Client** (`src/services/flowehr/flowehrClient.js`)

- Every request sends cookies.
- The CSRF token is kept **in memory only**, replaced whenever a response carries a new one, and sent as `X-CSRF-Token` on POST/PATCH/PUT/DELETE.
- Errors keep FlowEHR's `{ error: { code, message, details, correlationId } }` shape.
- `401 session_expired` or `unauthenticated` signs the user out centrally.
- `csrf_failed` fetches `GET /auth/session` and retries once.
- `mfa_required` and `mfa_enrollment_required` reload the session so the app routes to the right step.
- **Nothing auth-related is written to localStorage or sessionStorage.**

**Flow.** The app routes on the session `state`, never on the current screen (`src/features/auth/authFlow.js`):

| State                                    | Screen                                                                                                        | API                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| (none)                                   | Login `/login`                                                                                                | `POST /auth/login`                                      |
| `mfa_enrollment`                         | Set up authenticator `/login/setup-mfa`: QR code drawn locally with `qrcode`, plus a manual key               | `POST /auth/mfa/enrollment`, then `/enrollment/confirm` |
| (after confirm)                          | Recovery codes `/login/recovery-codes`: shown once, with copy, download, print and an "I saved them" checkbox | n/a                                                     |
| `mfa_pending`                            | Code screen `/login/verify`: authenticator code or recovery code                                              | `POST /auth/mfa/verify`                                 |
| `active`, no practice                    | Practice picker `/select-practice` (a single practice is selected automatically)                              | `POST /auth/session/organization`                       |
| `active`, no membership or unmapped role | No access `/no-access`                                                                                        | n/a                                                     |
| `active`                                 | The app (role home dashboard)                                                                                 | n/a                                                     |

- **Page reload:** `GET /auth/session` restores the state; `401` means show login.
- **Idle timeout:** while the user is active, the app quietly calls `GET /auth/session` to keep the session alive. If the user is away, it warns a minute before the session ends and offers "Stay signed in". There is also a warning before the absolute limit.
- **Sign out:** `POST /auth/logout`. Other open tabs are signed out through a `BroadcastChannel` message.

**Role mapping (phase 1):** `src/features/auth/sessionMapping.js` maps FlowEHR roles to 3 app roles:

- super admin and `owner` become **admin**;
- `front_desk` becomes **receptionist**;
- `pt`, `pta` and clinicians become **doctor**.

Permissions from these roles only hide UI; the API enforces access. Extend `ROLE_RULES` as more FlowEHR roles come online.

## Redux architecture

Redux holds only state that is **app-level or shared across screens**:

| Slice                                            | Contents                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| `auth`                                           | user, token, status                                                  |
| `ui`                                             | theme, sidebar collapsed (persisted), mobile drawer, command palette |
| `notifications`                                  | toast queue                                                          |
| `dashboard`                                      | overview + admissions trend                                          |
| `patients`, `appointments`, `doctors`, `billing` | cached lists/details shared by several screens                       |

Everything else (departments, beds, admissions, pharmacy, lab, staff, reports, settings) is screen-local and uses `useApi`.

- `app/createCrudSlice.js` generates list/details/create/update/delete thunks and reducers for a resource. It guards against stale list responses and stores normalised `AppError`s.
- `hooks/useCrud.js` binds a slice bundle to React. Feature hooks (`usePatients`, `useDoctors`, `useInvoices`, …) rename its fields for their domain.
- `hooks/useApi.js` manages local request state and exposes `{ data, meta, loading, error, execute, reset }`. It ignores out-of-order responses and updates after unmount.
- `hooks/useListQuery.js` holds search (debounced), filters, sort and pagination for list screens, as memoised params ready to send to the API.

## Routing & permissions

- Paths live in `constants/routes.js`. Use `buildPath(ROUTES.PATIENT_DETAILS, { id })` instead of string literals.
- Pages are declared once in `routes/routeConfig.js`, each with a lazy component, a `permission` and a breadcrumb label.
- `ProtectedRoute` redirects signed-out users to `/login` and remembers the original destination.
- `PublicRoute` keeps signed-in users away from `/login` and `/signup`.
- `PermissionRoute` renders a 403 page when the role lacks the permission. **Hiding a menu item is not security**, so every route is guarded as well.
- The sidebar is generated from `routes/navigationConfig.js` and filtered with `hasPermission(user, 'patients.read')`. The `*` and `resource.*` wildcards are supported.
- Frontend permissions are UX only. **The backend must enforce authorization on every endpoint.**

## Forms & validation

- Every form uses Formik, a Yup schema from `src/validations/`, and the `components/form` fields. Each field supports `label`, `required`, `error`, `helperText`, `disabled`, `loading` and `placeholder`, with accessible error wiring.
- Shared rules (`emailRule`, `phoneRule`, `strongPasswordRule`, `confirmPasswordRule`, `nameRule`, `requiredDate`, …) live in `validations/commonValidation.js`. Each rule is defined exactly once.
- On API failure, `applyApiErrorsToForm(error, helpers)` sets field errors and a form-level message, which `<FormAlert>` displays.

## UI system

- **Design tokens** in `styles/variables.css` define colors, typography, spacing, radius, shadows, z-index and transitions. Dark mode overrides them under `[data-theme='dark']`.
- **Chart palette:** a fixed-order categorical palette, validated for color-vision-deficiency separation in both themes. Charts always include a legend or labels and a screen-reader data table.
- **Breakpoints:** the KPI grid uses 4 columns on desktop, 2 on tablet and 1 on mobile. The sidebar becomes a drawer below 1024px, and `DataTable` switches to cards below 768px.
- **Accessibility:** skip link, focus-trapped dialogs that restore focus, labelled controls, `aria-sort` on tables, keyboard-navigable tabs, menus and command palette, `prefers-reduced-motion` support, and status that is never conveyed by color alone.

## Role dashboards

The collapsible **Dashboards** sidebar section lists every dashboard the user may open (one permission each, e.g. `dashboard.finance`).

| Dashboard      | Route                        | Default role           |
| -------------- | ---------------------------- | ---------------------- |
| Overview       | `/dashboard`                 | Admin, pharmacist, lab |
| Clinical       | `/dashboards/clinical`       | —                      |
| Emergency      | `/dashboards/emergency`      | —                      |
| Doctor         | `/dashboards/doctor`         | Doctor                 |
| Patient Portal | `/dashboards/patient-portal` | —                      |
| Nurse Station  | `/dashboards/nurse-station`  | Nurse                  |
| Front Desk     | `/dashboards/front-desk`     | Receptionist           |
| Bed Management | `/dashboards/bed-management` | —                      |
| Finance        | `/dashboards/finance`        | Accountant             |

Each role dashboard loads `GET /dashboards/:type` through `useRoleDashboard()` and refreshes in the background. Live boards (Emergency, Front Desk, Bed Management) refresh every 30 seconds; the others every 60 seconds. Pages are composed from the shared `DashboardShell`, `DashboardGrid`/`GridItem`, `KpiGrid` and `ListRows` components in `src/features/dashboards/components`. Mock payloads are built from the shared mock database in `src/mocks/data/dashboards/`.

## Testing

```bash
npm test               # watch mode
npm run test:run       # single run (CI)
npm run test:coverage  # coverage report in ./coverage
```

Tests use Vitest, React Testing Library and MSW in Node, so they run against the same mock handlers as the browser.

- `renderWithProviders(ui, { route, path, role })` (in `src/test/testUtils.jsx`) renders inside a real store and router with a signed-in user of any role.
- **Components:** Button, Input, Modal/ConfirmDialog, DataTable, StatCard.
- **Auth:** login success and failure, friendly 5xx messages, signup validation, duplicate-email field mapping, protected/public/permission routes, logout.
- **Hooks:** `useApi`, `useDebounce`, `usePermission`, `useAuth`.
- **Features:** dashboard, patients, appointments, doctors, departments, staff, admissions, beds, pharmacy, laboratory, billing, reports and settings, in their `__tests__/` folders.

## Build & deployment

```bash
npm run build:staging      # dist/ for staging
npm run build:production   # dist/ for production
npm run preview            # serve dist/ locally
```

- The output is a static SPA. Configure your host to **fall back to `index.html`** for client routes (e.g. Nginx `try_files $uri /index.html;`).
- Vendor code is split into `react`, `redux`, `forms` and `charts` chunks, and each page is lazy-loaded.
- Serve over **HTTPS** in staging and production, and add security headers (CSP, HSTS, `X-Content-Type-Options`).
- **CI** (`.github/workflows/ci.yml`) runs install → lint → format check → unit tests → staging build → deploy staging → smoke test → production approval (GitHub environment reviewers) → deploy production. The deploy steps are placeholders for your hosting provider.

## Coding standards

- Use a feature-first structure. Pages compose feature components; components never call Axios.
- Keep business logic out of JSX. Derive values in hooks, selectors or helpers (e.g. `dashboardSelectors.js`).
- Avoid magic strings. Use `ROUTES`, `PERMISSIONS`, the status constants and `MESSAGES`.
- Don't duplicate formatting (`formatDate`, `formatCurrency`) or validation (`commonValidation`).
- Use `useEffect` only for side effects. Memoise only when it is measurably useful.
- Every API screen needs skeleton, refreshing, empty (with a call to action) and error (with retry) states.
- Don't use `console.log`. Never log tokens or patient data.
- Run `npm run lint` and `npm run format` before committing.

## Troubleshooting

| Problem                                            | Fix                                                                                             |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Blank page / `[MSW] Failed to register`            | Run `npx msw init public --save` to regenerate `public/mockServiceWorker.js`, then hard-reload. |
| Requests hit `localhost:5000` and fail             | The mock API is off. Set `VITE_ENABLE_MOCK_API=true` or start your backend.                     |
| Mock data reset                                    | Expected: the mock database is in-memory and resets on reload.                                  |
| Redirected to `/login` repeatedly                  | Clear site storage. A stale token from a different backend fails `/auth/me`.                    |
| CORS errors against a real API                     | Allow the dev origin (`http://localhost:5178`) on the backend, or add a Vite `server.proxy`.    |
| 404 on refresh after deploying                     | Configure the host's SPA fallback to `index.html`.                                              |
| `npm install` warns about esbuild scripts (npm 11) | The platform binary still installs. If the build fails, run `npm approve-scripts esbuild`.      |
