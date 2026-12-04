# frontend-v2

Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Ant Design 6 setup for CMMS-TPT.

## Run

```bash
npm install
npm run dev
```

Dev server runs on port `3002`.

## Build

```bash
npm run build
npm run start
```

Production server runs on port `3002` by default via `npm run start`.

## Environment

Copy `.env.example` to `.env.local` and set:

- `CMMS_BACKEND_URL` (PHP backend base URL, default `http://localhost:8081`)

## Notes

- Ant Design 6.7+ supports React 19 by default; no React 19 compatibility patch is required.
- Ant Design styles are wrapped in `@layer antd` via `StyleProvider layer`, with Tailwind v4 layer order declared in `src/app/globals.css`.
- API client is in `src/lib/api.ts`; session handling is in `src/lib/session.ts`.