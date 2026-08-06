# Development Guide

This guide covers setting up, developing, and deploying the RAMQ Power Pages React SPA.

## Prerequisites

- **Node.js** 18+ (LTS recommended)
- **npm** 9+
- **VS Code** (recommended) with extensions:
  - ESLint
  - Tailwind CSS IntelliSense
  - TypeScript Vue Plugin (Volar)
- **Access** to Power Pages environment for deployment

## Quick Start

```bash
# Clone the repository
git clone <repository-url>
cd ramq

# Install dependencies
npm install

# Start development server
npm run dev
```

The development server runs on **http://localhost:8080**.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server on port 8080 |
| `npm run build` | Production build + copy to Power Pages |
| `npm run build:dev` | Development build + copy to Power Pages |
| `npm run lint` | Run ESLint validation |
| `npm run preview` | Preview production build locally |
| `npm run copy-to-powerpages` | Copy dist files to `.powerpages-site/web-files` |

## Project Configuration

### vite.config.ts

Key settings:
- **Port:** 8080 (development server)
- **Path alias:** `@` resolves to `./src`
- **Base:** Relative paths (`./`) for Power Pages compatibility
- **Asset hashing:** All output files include hash for cache busting

### tsconfig.json

- Strict TypeScript configuration
- Path alias: `@/*` maps to `src/*`
- ES2020 target with React JSX

### tailwind.config.ts

- Extended theme with Quebec government branding
- CSS variables integration for theming
- Custom animations via `tailwindcss-animate`

### components.json

- shadcn/ui component configuration
- Default style: "default"
- Components location: `src/components/ui`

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

## Development Tips

### Hash-Based Routing

Power Pages requires hash-based routing. All routes use the `#` prefix:

```
https://portal.example.com/#/dashboard
https://portal.example.com/#/coverage-request
```

This is configured in `main.tsx`:

```typescript
import { HashRouter } from 'react-router-dom';

<HashRouter>
  <App />
</HashRouter>
```

### Logger Utility

Use the centralized logger instead of `console.log`:

```typescript
import { logger } from '@/lib/logger';

logger.debug('Debug info');     // Dev only (when ENABLE_DEBUG_LOGS=true)
logger.info('General info');    // Dev only
logger.warn('Warning');         // Always shown
logger.error('Error', error);   // Always shown
logger.flow('Flow operation');  // Always shown (for production debugging)
```

Toggle debug logs in `src/lib/logger.ts`:
```typescript
const ENABLE_DEBUG_LOGS = false; // Set to true for development
```

### Anti-Forgery Tokens

All Power Automate flow calls require an anti-forgery token:

```typescript
import { getToken } from '@/services/contactService';

const token = await getToken();
const formData = new URLSearchParams();
formData.append('__RequestVerificationToken', token);
formData.append('eventData', JSON.stringify(payload));
```

### Bilingual Content Pattern

All user-facing text uses a bilingual pattern:

```typescript
const { language } = useLanguage();

const content = {
  fr: { title: "Tableau de bord", submit: "Soumettre" },
  en: { title: "Dashboard", submit: "Submit" }
};

const t = content[language];
return <h1>{t.title}</h1>;
```

## Deployment to Power Pages

### Build Process

1. **Build the application:**
   ```bash
   npm run build
   ```

2. **Output location:** `dist/` directory contains:
   - `index.html`
   - Hashed JS bundles (`index-[hash].js`)
   - Hashed CSS (`index-[hash].css`)
   - Assets with hashes

### Automatic Copy Script

The `copy-to-powerpages` script copies built files to `.powerpages-site/web-files`:

```bash
npm run copy-to-powerpages
```

This assumes you have a local Power Pages project clone.

### Manual Upload

For manual deployment:

1. Build the application: `npm run build`
2. Open Power Pages Portal Management
3. Navigate to **Web Files**
4. Upload files from `dist/`:
   - `index.html` → root or designated folder
   - JS/CSS bundles → same location

### Environment-Specific Configuration

The application detects environments via hostname:

| Environment | Detection |
|-------------|-----------|
| Development | `localhost`, `127.0.0.1`, or hostname contains `ramq--prototype` |
| QA | Hostname contains `ramq-qa-prototype` |
| Production | All other hostnames |

Configuration files that use environment detection:
- `src/config/omnichannelConfig.ts` - Omnichannel chat widget settings

## Troubleshooting

### Common Issues

**Build fails with TypeScript errors:**
```bash
npm run lint
```
Fix any ESLint/TypeScript errors before building.

**Assets not loading on Power Pages:**
- Ensure `base: './'` is set in `vite.config.ts`
- Verify all asset paths are relative

**Flow calls returning 403:**
- Check anti-forgery token is included
- Verify user is authenticated
- Check flow permissions in Power Pages

**Console errors about missing window.Microsoft:**
- Normal during local development
- Authentication context only available on Power Pages

### Development vs Production

| Feature | Development | Production |
|---------|-------------|------------|
| Debug logs | Configurable | Disabled |
| Auth context | Unavailable | Power Pages SSO |
| Flow calls | May fail locally | Full functionality |
| Hot reload | Yes | N/A |

## Related Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture overview
- [COMPONENTS.md](./COMPONENTS.md) - Component library documentation
- [CUSTOMIZATION.md](./CUSTOMIZATION.md) - How to extend the application
- [POWER_PAGES_INTEGRATION.md](./POWER_PAGES_INTEGRATION.md) - Power Pages and Flow integration
