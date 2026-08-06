# Architecture Overview

This document describes the architecture of the RAMQ Power Pages + React SPA application.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript |
| Build | Vite |
| Styling | Tailwind CSS + shadcn/ui |
| State Management | TanStack React Query |
| Routing | React Router (hash-based for Power Pages) |
| Backend | Power Pages + Power Automate Flows |
| Data | Dynamics 365 / Dataverse |
| Authentication | Power Pages SSO + Entra external ID |
| Live Chat | Dynamics Omnichannel |

## Project Structure

```
src/
├── components/           # React components
│   ├── ui/              # shadcn/ui base components (50+)
│   ├── profile/         # Profile-related components
│   │   └── tabs/        # Profile tab components
│   ├── dashboard/       # Dashboard components
│   └── service-provider/ # Service provider components
├── pages/               # Route page components
├── hooks/               # Custom React hooks
├── services/            # API/Flow service layer
├── types/               # TypeScript type definitions
├── config/              # Configuration files
├── constants/           # Constant values (Dynamics choice sets)
├── lib/                 # Utilities (cn, logger)
└── utils/               # Helper functions
```

## Key Architectural Patterns

### 1. Data Fetching with React Query

All data fetching uses TanStack React Query for caching, deduplication, and state management:

```typescript
// hooks/use-contact-data.tsx
export function useContactData(contactId: string | undefined) {
  return useQuery({
    queryKey: ['contactData', contactId],
    queryFn: () => contactService.getContactData(contactId),
    enabled: !!contactId,
    staleTime: 60 * 1000,      // Fresh for 60 seconds
    gcTime: 30 * 60 * 1000,    // Cache for 30 minutes
    refetchOnWindowFocus: false,
  });
}
```

**Key hooks:**
- `useAuth` - Authentication state and user info
- `useContactData` - Current user's contact data
- `useFamilyMembers` - Family member data
- `useLanguage` - FR/EN language toggle

### 2. Power Automate Flow Integration

All Dynamics data operations go through Power Automate flows, called via the Power Pages cloud flow API:

```typescript
// services/contactService.ts
const flowUrl = '/_api/cloudflow/v1.0/trigger/FLOW_GUID';

// Anti-forgery token required for all POST requests
const token = await getToken();

const response = await fetch(flowUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    '__RequestVerificationToken': token,
    'text': JSON.stringify(payload)
  })
});
```

**Service layer:**
- `contactService` - Contact CRUD operations
- `demandeService` - Demande/incident management
- `familleService` - Family/membre famille operations
- `documentService` - Document upload/management
- `consentService` - Privacy consent management

### 3. Authentication via Power Pages

Authentication is handled by Power Pages SSO. The app reads user context from `window.Microsoft.Dynamic365.Portal.User`:

```typescript
// hooks/use-auth.tsx
const user = window.Microsoft?.Dynamic365?.Portal?.User;
const isAuthenticated = !!user?.contactId;
```

### 4. Hash-Based Routing

For Power Pages compatibility, the app uses hash-based routing:

```typescript
// main.tsx
import { HashRouter } from 'react-router-dom';

<HashRouter>
  <App />
</HashRouter>
```

URLs look like: `https://portal.com/#/dashboard`, `https://portal.com/#/coverage-request`

### 5. Component Library (shadcn/ui)

50+ pre-built UI components from shadcn/ui, customized with Tailwind:

- All components in `src/components/ui/`
- Configured via `components.json`
- Styled with CSS variables in `src/App.css`

### 6. Bilingual Support (FR/EN)

Language is managed via `useLanguage` hook with localStorage persistence:

```typescript
const { language, setLanguage } = useLanguage();

const content = {
  fr: { title: "Tableau de bord" },
  en: { title: "Dashboard" }
};

return <h1>{content[language].title}</h1>;
```

### 7. Environment-Aware Logging

Centralized logging via `src/lib/logger.ts`:

```typescript
import { logger } from '@/lib/logger';

logger.debug('Debug info');     // Dev only
logger.info('General info');    // Dev only
logger.warn('Warning');         // Always
logger.error('Error', error);   // Always
logger.flow('Flow operation');  // Always (for production debugging)
```

## Data Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   React     │────▶│   Service   │────▶│   Power     │────▶│  Dynamics   │
│  Component  │     │   Layer     │     │  Automate   │     │  Dataverse  │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
       │                   │
       │                   │
       ▼                   ▼
┌─────────────┐     ┌─────────────┐
│   React     │     │   Anti-     │
│   Query     │     │  Forgery    │
│   Cache     │     │   Token     │
└─────────────┘     └─────────────┘
```

## Key Configuration Files

| File | Purpose |
|------|---------|
| `vite.config.ts` | Vite build configuration |
| `tailwind.config.ts` | Tailwind CSS customization |
| `components.json` | shadcn/ui component settings |
| `src/config/omnichannelConfig.ts` | Omnichannel chat settings |

## Deployment

The app builds to `dist/` with Vite:

```bash
npm run build
```

Output files are copied to Power Pages via the `scripts/copy-to-powerpages.js` script or manually to the portal's web files.

## Template Markers

Files marked with `[TEMPLATE]` comments contain placeholder values that need to be configured per deployment:

- `omnichannelConfig.ts` - Omnichannel widget IDs
- `CreateAccount.tsx` - Power Pages portal URLs
- `familleService.ts` - Power Automate flow GUIDs

Search for `[TEMPLATE]` to find all configurable placeholders.

## Related Documentation

- [DEVELOPMENT.md](./DEVELOPMENT.md) - Setup, build, and deployment guide
- [COMPONENTS.md](./COMPONENTS.md) - UI component library (50+ shadcn + 35+ custom)
- [CUSTOMIZATION.md](./CUSTOMIZATION.md) - How to extend the application
- [POWER_PAGES_INTEGRATION.md](./POWER_PAGES_INTEGRATION.md) - Flow calls, authentication, debugging
- [FAMILY_MEMBER_SCHEMA.md](./FAMILY_MEMBER_SCHEMA.md) - Family member data model
