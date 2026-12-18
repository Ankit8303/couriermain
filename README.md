# RelayAPI

Postman-style API testing client built with React 19, TypeScript, Tailwind CSS v4, and a Node/Vercel `/api/proxy` endpoint for composing, organizing, testing, and debugging HTTP requests in the browser.

---

## Features

### 1. Proxy & Direct Request Modes (`/api/proxy`)
- **Shared Node Proxy Core**: `api/proxy.ts` (Vercel serverless function) and `vite.config.ts` (`relayApiProxyPlugin` dev middleware) share [`server/proxyCore.ts`](server/proxyCore.ts).
- **SSRF Protection in Production**: `api/proxy.ts` enforces `allowPrivateNetwork: false` — blocking `localhost`, `.local`, `.internal`, private/reserved IPv4 & IPv6 ranges, and hostnames resolving to private IPs via DNS lookup. In Vite local development, `allowPrivateNetwork: true` permits testing against local APIs.
- **Per-Tab Transport Control**: Switch between **Proxy** (bypasses browser CORS restrictions via `/api/proxy`) and **Direct** (`fetch`) modes per tab, with a 30s timeout, hop-by-hop header sanitization, and `AbortController` request cancellation.

### 2. Collections, Folders, History & Multi-Request Tabs
- **Collapsible Sidebar**: Browse **Collections** (with 1-level folders, search filtering, rename/duplicate/delete, and JSON export/import as `relayapi-collections.json`) alongside **History**.
- **Persistent Multi-Request Tabs**: Work across multiple tabs with a dirty-state dot indicator and **Save / Save As** flows storing complete request state (URL, method, enabled/disabled Params & Headers, Body, Auth, and Test script) in `localStorage`.

### 3. Environments, Globals & `{{variable}}` Engine + 2-Way Query Params Sync
- **Variable Management**: Create and switch Environments and manage Globals from the header modal.
- **Template Interpolation**: Resolve `{{variable}}` placeholders across URL, Params, Headers, Auth, and Body with non-blocking warnings for unresolved variables.
- **2-Way Query Params Sync**: Live bidirectional sync between the URL bar and the **Params** key-value editor without percent-encoding `{{var}}` placeholders, plus enable/disable checkboxes on individual Params and Headers.

### 4. Authentication Helpers
- Supports `None`, `Basic Auth`, `Bearer Token`, and `OAuth 2.0` (Client Credentials token fetch automatically routed through `/api/proxy` when Proxy mode is enabled).

### 5. cURL Import & Code Snippet Generation
- **cURL Import**: Paste multiline `cURL` commands to populate a request tab with method, URL, headers, query params, and body.
- **Code Snippets**: Generate ready-to-run **cURL**, **JavaScript `fetch`**, and **Python `requests`** snippets from the active request.

### 6. Rich Response Inspector
- **Body Views**: **Pretty** (syntax-highlighted via `highlight.js` with auto-formatted JSON), **Raw**, and **Preview** (sandboxed HTML `iframe` or inline image preview).
- **Diagnostics & Actions**: **Headers** table, **Test Results** tab, HTTP status + `statusText` badge, elapsed duration, formatted byte size, Copy, Download, and a responsive mobile `BottomSheet`.

### 7. Test Assertions (`pm.test` / `pm.expect`)
- Write JavaScript test scripts using `pm.test`, `pm.expect`, `pm.response`, `pm.environment.get/set`, and `pm.globals.get/set`, with quick-insert assertion snippets.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript 5.7, Tailwind CSS v4 (`@tailwindcss/vite`) |
| Build & Dev Server | Vite 6 + custom `relayApiProxyPlugin` dev middleware |
| Syntax Highlighting & IDs | `highlight.js`, `uuid` |
| Backend Proxy | Node HTTP (`server/proxyCore.ts`), Vercel Serverless Functions (`api/proxy.ts`) |
| Analytics | `@vercel/analytics` |
| Testing & Linting | Vitest 5, ESLint 9 (`typescript-eslint`, React Hooks & Refresh plugins) |

---

## Project Structure

```text
├── api/
│   └── proxy.ts                  # Vercel serverless handler (allowPrivateNetwork = false)
├── public/
│   └── relayapi-icon.svg         # App icon
├── server/
│   ├── __tests__/
│   │   └── proxyCore.test.ts     # Proxy & SSRF unit/integration tests
│   └── proxyCore.ts              # Shared Node proxy core (SSRF guard, header sanitization, 30s timeout)
├── src/
│   ├── components/
│   │   ├── common/
│   │   │   └── KeyValueEditor.tsx        # Reusable enabled/disabled key-value table
│   │   ├── layout/
│   │   │   ├── BottomSheet.tsx           # Responsive mobile response sheet
│   │   │   ├── HeaderBar.tsx             # App header, environment selector, modals trigger
│   │   │   └── SplashScreen.tsx          # Initial loading screen
│   │   ├── modals/
│   │   │   ├── CodeSnippetModal.tsx      # cURL, JS fetch, Python requests generator modal
│   │   │   ├── CurlImportModal.tsx       # Multiline cURL command importer modal
│   │   │   ├── EnvironmentModal.tsx      # Environments & Globals manager modal
│   │   │   └── SaveRequestModal.tsx      # Save / Save As into collections & folders
│   │   ├── request/
│   │   │   ├── AuthHelper.tsx            # None, Basic Auth, Bearer Token, OAuth 2.0 helper
│   │   │   ├── RequestForm.tsx           # URL bar, method selector, Params/Headers/Body/Auth/Tests tabs
│   │   │   ├── RequestTabs.tsx           # Multi-request tab strip with dirty indicators
│   │   │   └── RequestTestEditor.tsx     # Test script editor with pm.test assertion snippets
│   │   ├── response/
│   │   │   └── ResponseViewer.tsx        # Pretty/Raw/Preview body, Headers, Test Results, metadata
│   │   └── sidebar/
│   │       ├── CollectionsTree.tsx       # Collections, folders, saved requests & import/export
│   │       ├── HistoryPanel.tsx          # Recent request history list & clear action
│   │       └── Sidebar.tsx               # Collapsible Collections & History sidebar
│   ├── hooks/
│   │   └── useRelayWorkspace.ts          # Workspace state, tabs, collections, history & persistence
│   ├── types/
│   │   └── relayapi.ts                   # Core TypeScript interfaces and types
│   ├── utils/
│   │   ├── __tests__/
│   │   │   ├── codeGen.test.ts
│   │   │   ├── collections.test.ts
│   │   │   ├── curlParser.test.ts
│   │   │   ├── queryParams.test.ts
│   │   │   ├── requestExecutor.test.ts
│   │   │   ├── testRunner.test.ts
│   │   │   └── variables.test.ts
│   │   ├── auth.ts                       # Auth header/token resolution helpers
│   │   ├── codeGen.ts                    # cURL, fetch, and Python requests generators
│   │   ├── collections.ts                # Collection/folder/saved-request tree operations
│   │   ├── curlParser.ts                 # Multiline cURL parser
│   │   ├── queryParams.ts                # 2-way URL <-> Params sync preserving {{variables}}
│   │   ├── requestExecutor.ts            # Proxy/Direct request execution & test runner pipeline
│   │   ├── storage.ts                    # localStorage persistence & JSON import/export
│   │   ├── testRunner.ts                 # pm.test / pm.expect sandboxed assertion runner
│   │   └── variables.ts                  # {{variable}} interpolation & unresolved warnings
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- Node.js 18+ and `npm`

### Installation & Development

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser. In development, requests sent in **Proxy** mode are handled locally by `relayApiProxyPlugin` in `vite.config.ts`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server at `http://localhost:5173` with `/api/proxy` middleware |
| `npm test` | Run the Vitest suite (`vitest run` — 8 test files, 58 tests) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint across the repository |
| `npm run build` | Typecheck (`tsc -b`) and build production assets with Vite |
| `npm run preview` | Preview the production Vite build locally |

---

## Deploying to Vercel

RelayAPI is ready for zero-config deployment on Vercel:

1. Push the repository to GitHub/GitLab/Bitbucket or run `vercel` from the project root.
2. Vercel automatically builds the Vite frontend (`npm run build` -> `dist/`) and deploys `api/proxy.ts` as a serverless function at `/api/proxy` with SSRF protection enabled (`allowPrivateNetwork: false`).

---

## License

Licensed under the [MIT License](LICENSE).
