# Agent Development Guide - BigCommerce Catalyst

This guide provides essential information for AI agents working with the BigCommerce Catalyst codebase.

## Project Overview

BigCommerce Catalyst is a composable, fully customizable headless commerce framework built with:

- **Next.js 15** (App Router)
- **React 19**
- **TypeScript** (strict mode enabled)
- **GraphQL** (BigCommerce Storefront API with gql.tada)
- **Tailwind CSS** with Radix UI components
- **Makeswift** integration (visual page builder)
- **NextAuth.js** v5 (authentication)
- **Monorepo** structure using Turbo and pnpm workspaces

## Essential Commands

### Development

```bash
# Install dependencies (use pnpm only - npm/yarn not supported)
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

### Core-Specific Commands (in `/core` directory)

```bash
# Generate GraphQL types (required after GraphQL query changes)
npm run generate

# Analyze bundle size
npm run build:analyze
```

### Testing Commands

#### Running Single Tests

```bash
# Playwright E2E - specific test file
pnpm playwright test auth/logout.spec.ts

# Playwright - specific test by name
pnpm playwright test auth/logout.spec.ts -g "Logout works as expected"

# Vitest (CLI package) - specific test file
cd packages/cli && pnpm test path/to/test.spec.ts

# Jest (create-catalyst) - specific test
cd packages/create-catalyst && pnpm test -- test-file-name.test.ts

# Root level test runner
pnpm run test -- path/to/test.spec.ts
```

#### Test Runners

```bash
# Playwright E2E Tests (in `/core`)
pnpm playwright test              # All tests
pnpm playwright test --ui         # Interactive UI
pnpm playwright test --headed     # Visible browser

# Package Tests
cd packages/cli && pnpm test      # Vitest
cd packages/create-catalyst && pnpm test  # Jest
cd packages/cli && pnpm test:watch        # Watch mode
```

## Code Style Guidelines

### Import Conventions

- **Path aliases**: `~/` for root imports, `@/vibes/` for design system
- **Restricted imports**: Use `~/components/Link` (not `next/link`), `~/i18n/routing` (not `next/router`)
- **No relative imports**: Above 2 levels (`../../`)
- **Local imports**: Always use `.js` extension (even in TypeScript)

### Naming Conventions

- **Components**: PascalCase (`ProductCard.tsx`)
- **Utilities**: camelCase (`formatPrice.ts`)
- **Folders**: kebab-case (`product-card/`)
- **Test files**: `.spec.ts` or `.test.ts` suffix
- **GraphQL operations**: PascalCase with operation type (`GetProductQuery.ts`)
- **Constants**: UPPER_SNAKE_CASE

### TypeScript Configuration

- **Strict mode**: Enabled with `noUncheckedIndexedAccess`
- **Module resolution**: Bundler
- **Target**: ESNext
- **Prefer interfaces** over type aliases for object shapes
- **Use `satisfies`** for literal types
- **Avoid `any`**: Use `unknown` when necessary

### Code Formatting (Prettier)

- **Print width**: 100 characters
- **Single quotes**: Enabled
- **Trailing commas**: All
- **Tailwind plugin**: Enabled with `cn` function support

### Component Patterns

- **Function declarations**: `export function ComponentName()`
- **Props interfaces**: `ComponentNameProps`
- **Default exports**: At bottom of file
- **Use `clsx`**: For conditional classes
- **Server components**: Default, use `'use client'` only when needed
- **Radix UI**: For accessible components
- **Tailwind**: Utility-first approach

### Error Handling

- **GraphQL errors**: Handle in data transformers
- **Form validation**: Use Conform with Zod schemas
- **API errors**: Return `{ data, error }` tuples
- **Client errors**: Use error boundaries
- **Async operations**: Use `try/catch`
- **Type safety**: Use Zod for runtime validation

## Testing Guidelines

### Test Structure

- **E2E tests**: `/core/tests/ui/e2e/` - Playwright tests
- **Visual regression**: `/core/tests/visual-regression/` - Component screenshots
- **Fixtures**: `/core/tests/fixtures/` - Test data and utilities
- **Unit tests**: Package-specific in each `/packages/` directory

### Test Environment

- **Environment files**: `.env.test.local` overrides `.env.local`
- **Base URL**: Set `PLAYWRIGHT_TEST_BASE_URL` for live deployments
- **Read-only mode**: Set `TESTS_READ_ONLY` for safety
- **Single worker**: No parallel execution (configured in playwright.config.ts)

### Running Tests

```bash
# Single test examples
pnpm playwright test auth/logout.spec.ts -g "test name"
cd packages/cli && pnpm test specific-test.spec.ts
pnpm run test -- path/to/test.spec.ts

# Test commands summary
pnpm run test                    # All tests
cd core && pnpm run test:e2e     # E2E only
cd packages/cli && pnpm test     # CLI package
cd packages/create-catalyst && pnpm test  # Create-catalyst
```

## GraphQL Development

### Schema Management

- **Auto-generation**: Types generated to `bigcommerce-graphql.d.ts`
- **gql.tada**: Used for type-safe GraphQL operations
- **Schema location**: `./bigcommerce.graphql`
- **Generation command**: `npm run generate` (in `/core`)

### Best Practices

- **Fragment colocation**: Keep fragments with components
- **Type safety**: Use generated types
- **Field usage**: Tracked by GraphQL plugin
- **Client setup**: Use `@bigcommerce/catalyst-client`

## Environment Configuration

### Required Variables

```bash
# BigCommerce API
BIGCOMMERCE_STORE_HASH=your_store_hash
BIGCOMMERCE_STOREFRONT_TOKEN=your_token
BIGCOMMERCE_CHANNEL_ID=your_channel_id

# Makeswift Integration
MAKESWIFT_SITE_API_KEY=your_key

# Authentication
AUTH_SECRET=your_secret

# Development
NEXT_PUBLIC_DEFAULT_LOCALE=en
```

### Environment Files

- **Development**: `.env.local`
- **Testing**: `.env.test.local` (overrides development)
- **Examples**: `.env.example`, `.env.test.example`

## Common Patterns

### Data Fetching

```typescript
// Use SWR with GraphQL
const { data, error, isLoading } = useSWR(["key", variables], ([_, vars]) =>
  fetcher(vars),
);
```

### Form Handling

```typescript
// Use Conform with Zod
const [form, fields] = useForm({
  constraint: getZodConstraint(schema),
  shouldValidate: "onBlur",
  onValidate: ({ formData }) => parseWithZod(formData, { schema }),
});
```

### Internationalization

```typescript
// Use next-intl
const t = useTranslations("Namespace.key");
const format = useFormatter();
```

### Routing

```typescript
// Use typed routing
import { Link, useRouter } from "~/i18n/routing";
```

### Component Structure

```typescript
// Server component (default)
export function ProductCard({ product }: Props) {
  return <div>{product.name}</div>;
}

// Client component (when needed)
"use client";
export function InteractiveButton() {
  return <button onClick={() => {}}>Click</button>;
}
```

## Important Notes

- **Package manager**: Use `pnpm` only (version 10.12.4+)
- **Node version**: 20 or 22 (see `.nvmrc`)
- **Turbo cache**: Enabled for faster builds
- **Git hooks**: Pre-commit hooks run automatically
- **Changesets**: Required for version bumps in packages
- **Branch strategy**: `canary` for development, `integrations/makeswift` for Makeswift

## Troubleshooting

### Common Issues

1. **GraphQL types not updated**: Run `npm run generate` in `/core`
2. **Build failures**: Check Turbo cache with `pnpm turbo run build --force`
3. **Test failures**: Ensure `.env.test.local` is configured
4. **Type errors**: Run `pnpm typecheck` to identify issues
5. **Lint errors**: Run `pnpm lint --fix` for auto-fixes

### Performance Tips

- Use Turbo cache effectively
- Leverage SWR for data caching
- Optimize images with Next.js Image component
- Use dynamic imports for code splitting
- Monitor bundle size with `npm run build:analyze`

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [BigCommerce Storefront API](https://developer.bigcommerce.com/docs/storefront/graphql)
- [Makeswift Documentation](https://www.makeswift.com/docs)
- [Playwright Documentation](https://playwright.dev/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Radix UI Documentation](https://radix-ui.com/docs)
