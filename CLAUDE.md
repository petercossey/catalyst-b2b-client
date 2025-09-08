# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a BigCommerce Catalyst storefront - a composable, fully customizable headless commerce framework built with Next.js 15, React 19, and TypeScript. This specific branch (`integrations/makeswift`) includes Makeswift integration for visual editing capabilities.

## Essential Commands

### Development
```bash
# Install dependencies (use pnpm only)
pnpm install --frozen-lockfile

# Run development server
pnpm run dev

# Build the project
pnpm run build

# Run linting
pnpm run lint

# Run type checking
pnpm run typecheck

# Run tests
pnpm run test
```

### Package-specific commands (in /core directory)
```bash
# Generate GraphQL types
npm run generate

# Analyze bundle size
npm run build:analyze
```

### Testing
- **CLI tests**: Located in `packages/cli/tests/`, uses Vitest
- **Create-catalyst tests**: Located in `packages/create-catalyst/`, uses Jest
- Run specific test: `pnpm run test -- path/to/test`

## Architecture Overview

### Monorepo Structure
- **Turbo**: Manages monorepo build orchestration
- **pnpm workspaces**: Package management
- **Main packages**:
  - `/core`: Main Next.js application with Makeswift integration
  - `/packages/cli`: Catalyst CLI tool
  - `/packages/client`: BigCommerce client library
  - `/packages/create-catalyst`: Project scaffolding tool
  - `/packages/eslint-config-catalyst`: Shared ESLint configuration

### Core Application (`/core`)
- **Next.js 15 App Router**: Located in `/core/app`
  - Internationalized routing: `/app/[locale]/(default)`
  - API routes: `/app/api`
  - Admin routes: `/app/admin`
- **Components**: `/core/components` - Reusable UI components
- **Data transformers**: `/core/data-transformers` - API response transformations
- **Auth**: `/core/auth` - NextAuth.js authentication setup
- **Client**: `/core/client` - BigCommerce GraphQL client
- **Middleware**: `/core/middlewares` - Express-style middleware functions
- **Vibes**: `/core/vibes` - Design system integration

### Key Technologies
- **GraphQL**: BigCommerce Storefront API with gql.tada for type generation
- **Makeswift**: Visual page builder integration (this branch)
- **NextAuth.js**: Authentication (v5 beta)
- **Tailwind CSS**: Styling with Radix UI components
- **next-intl**: Internationalization
- **Zod**: Schema validation
- **SWR**: Data fetching and caching

### Environment Configuration
Required environment variables (set in `.env.local`):
- `BIGCOMMERCE_STORE_HASH`: Store identifier
- `BIGCOMMERCE_STOREFRONT_TOKEN`: API authentication
- `BIGCOMMERCE_CHANNEL_ID`: Channel identifier
- `MAKESWIFT_SITE_API_KEY`: Makeswift integration key (this branch)
- `AUTH_SECRET`: NextAuth.js secret

### GraphQL Development
- Schema types auto-generated to `bigcommerce-graphql.d.ts`
- GraphQL operations use gql.tada for type safety
- Run `npm run generate` after GraphQL query changes

### Makeswift Integration
This branch includes Makeswift visual editor integration:
- Middleware: `/core/middlewares/with-makeswift.ts`
- Runtime: `/core/lib/makeswift/runtime.ts`
- Provider: `/core/lib/makeswift/provider.tsx`
- Page component: `/core/lib/makeswift/page.tsx`

### CI/CD
GitHub Actions workflows in `.github/workflows/`:
- `basic.yml`: Linting, type checking, and GraphQL validation
- `changesets-release.yml`: Automated releases
- `regression-tests.yml`: E2E testing

### Important Notes
- Always use `pnpm` (not npm or yarn)
- Node.js version 20 or 22 required (see `.nvmrc`)
- Turbo cache enabled for faster builds
- ESLint and Prettier configured for code quality
- TypeScript strict mode enabled