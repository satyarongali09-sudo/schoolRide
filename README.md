# SchoolRide — Monorepo

SchoolRide is a unified **School Transportation Management and Intelligence Platform (STMIP)** engineered for the Indian school ecosystem.

## Workspace Layout

```text
├── apps/
│   ├── mobile/         # Driver, Attendant & Parent React Native / Expo application
│   └── web/            # School Administrator TOCC & Super-Admin Next.js 15 dashboard
├── packages/
│   ├── config/         # Shared TypeScript, ESLint & Prettier configurations
│   ├── types/          # Canonical TypeScript domain types & API contracts
│   └── validators/     # Shared Zod validation schemas across web & mobile
└── docs/
    └── architecture/   # 9-document comprehensive technical architecture suite
```

## Quick Start

### Prerequisites
* **Node.js:** v20.0.0 or higher (Active LTS / Current)
* **Package Manager:** npm (v10+) or pnpm (v9+)

### Installation & Setup

```bash
# Install all monorepo dependencies
npm install

# Run type check across all workspaces
npm run typecheck

# Run development servers concurrently
npm run dev

# Build all applications for production
npm run build
```

## Key Commands

| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs Next.js web dashboard (`:3000`) and Expo mobile bundler (`:8081`) concurrently via Turbo. |
| `npm run build` | Builds `@schoolride/types`, `@schoolride/validators`, and production Next.js assets. |
| `npm run typecheck` | Executes `tsc --noEmit` across all apps and packages. |
| `npm run lint` | Lints all packages and applications. |
