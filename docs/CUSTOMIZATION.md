# Customization Guide

This guide explains how to extend and customize the RAMQ application.

## Table of Contents

1. [Adding New Pages](#adding-new-pages)
2. [Adding New Services](#adding-new-services)
3. [Creating Power Automate Flows](#creating-power-automate-flows)
4. [Adding Constants](#adding-constants)
5. [Branding Changes](#branding-changes)
6. [Adding Languages](#adding-languages)
7. [Adding New Components](#adding-new-components)

---

## Adding New Pages

### Step 1: Create the Page Component

Create a new file in `src/pages/`:

```typescript
// src/pages/MyNewPage.tsx
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/hooks/use-language";

const MyNewPage = () => {
  const { language } = useLanguage();

  // Bilingual content
  const content = {
    fr: {
      title: "Ma Nouvelle Page",
      description: "Description en francais",
    },
    en: {
      title: "My New Page",
      description: "Description in English",
    },
  };

  const t = content[language];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-4">{t.title}</h1>
        <p className="text-muted-foreground">{t.description}</p>
      </main>
      <Footer />
    </div>
  );
};

export default MyNewPage;
```

### Step 2: Add the Route

Edit `src/App.tsx`:

```typescript
// Import the new page
import MyNewPage from "./pages/MyNewPage";

// Add route inside <Routes> (before the catch-all "*" route)
<Route path="/my-new-page" element={<MyNewPage />} />
```

### Step 3: Link to the Page

Use React Router's `useNavigate` or `Link`:

```typescript
import { useNavigate } from "react-router-dom";

const navigate = useNavigate();

// Programmatic navigation
<Button onClick={() => navigate("/my-new-page")}>Go to Page</Button>

// Or use Link
import { Link } from "react-router-dom";
<Link to="/my-new-page">Go to Page</Link>
```

---

## Adding New Services

Services handle all communication with Power Automate flows.

### Step 1: Create the Service File

Create a new file in `src/services/`:

```typescript
// src/services/myEntityService.ts
import { logger } from '@/lib/logger';

// Flow URL - get from Power Automate
const MY_FLOW_URL = '/_api/cloudflow/v1.0/trigger/YOUR_FLOW_GUID';

/**
 * Get anti-forgery token from Power Pages shell
 */
async function getToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const shell = (window as any).shell;
    if (shell?.getTokenDeferred) {
      shell.getTokenDeferred().then(
        (token: string) => resolve(token),
        (error: any) => reject(error)
      );
    } else {
      reject(new Error('Shell not available'));
    }
  });
}

/**
 * Fetch entity data
 */
export async function fetchMyEntity(entityId: string): Promise<MyEntity> {
  try {
    const token = await getToken();

    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      EntityId: entityId,  // Use TITLES from flow, not property names
    }));

    const response = await fetch(MY_FLOW_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      throw new Error(`Flow returned ${response.status}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    logger.error('Error fetching entity:', error);
    throw error;
  }
}

// Export service object
export const myEntityService = {
  fetchMyEntity,
};
```

### Step 2: Create a React Query Hook

Create a hook in `src/hooks/`:

```typescript
// src/hooks/use-my-entity.tsx
import { useQuery } from '@tanstack/react-query';
import { myEntityService } from '@/services/myEntityService';
import type { MyEntity } from '@/types/myEntity';

export function useMyEntity(entityId: string | undefined) {
  return useQuery<MyEntity, Error>({
    queryKey: ['myEntity', entityId],
    queryFn: () => myEntityService.fetchMyEntity(entityId!),
    enabled: !!entityId,
    staleTime: 5 * 60 * 1000,      // Fresh for 5 minutes
    gcTime: 30 * 60 * 1000,        // Cache for 30 minutes
    refetchOnWindowFocus: false,
  });
}
```

### Step 3: Use in Components

```typescript
import { useMyEntity } from '@/hooks/use-my-entity';

const MyComponent = ({ entityId }) => {
  const { data, isLoading, error } = useMyEntity(entityId);

  if (isLoading) return <Skeleton />;
  if (error) return <Alert variant="destructive">{error.message}</Alert>;

  return <div>{data.name}</div>;
};
```

---

## Creating Power Automate Flows

### Flow Setup

1. Open Power Automate
2. Create new **Instant cloud flow**
3. Select trigger: **When Power Pages calls a flow**

### Input Configuration

Define input parameters with clear **Titles**:

```
Property name: text
Title: ContactId      <- Use THIS in your code
Type: string
```

### Flow Response

Always return JSON:

```json
{
  "success": true,
  "data": { ... },
  "message": "Success"
}
```

### Calling from React

**Important:** Use the **Title** field, not the property name!

```typescript
// Correct - using Title "ContactId"
formData.append('eventData', JSON.stringify({
  ContactId: contactId,
}));

// Wrong - using property name "text"
formData.append('eventData', JSON.stringify({
  text: contactId,  // This will fail!
}));
```

See [POWER_PAGES_INTEGRATION.md](./POWER_PAGES_INTEGRATION.md) for detailed flow integration instructions.

---

## Adding Constants

Constants for Dynamics 365 choice sets are in `src/constants/`.

### Create a Constants File

```typescript
// src/constants/myChoices.ts

export const STATUS_CHOICES = {
  ACTIVE: { value: 951780000, fr: "Actif", en: "Active" },
  INACTIVE: { value: 951780001, fr: "Inactif", en: "Inactive" },
  PENDING: { value: 951780002, fr: "En attente", en: "Pending" },
} as const;

// Helper to get label by value
export function getStatusLabel(
  value: number,
  language: 'fr' | 'en'
): string {
  const choice = Object.values(STATUS_CHOICES).find(c => c.value === value);
  return choice ? choice[language] : '';
}

// Helper to get options for select
export function getStatusOptions(language: 'fr' | 'en') {
  return Object.values(STATUS_CHOICES).map(choice => ({
    value: choice.value.toString(),
    label: choice[language],
  }));
}
```

### Usage

```typescript
import { STATUS_CHOICES, getStatusLabel } from '@/constants/myChoices';

// Check value
if (status === STATUS_CHOICES.ACTIVE.value) { ... }

// Display label
<Badge>{getStatusLabel(status, language)}</Badge>

// In select
<Select>
  {getStatusOptions(language).map(opt => (
    <SelectItem key={opt.value} value={opt.value}>
      {opt.label}
    </SelectItem>
  ))}
</Select>
```

---

## Branding Changes

### Theme Colors

Edit CSS variables in `src/App.css`:

```css
:root {
  /* Primary brand color */
  --primary: 210 100% 35%;  /* Quebec blue #095797 */
  --primary-foreground: 210 40% 98%;

  /* Accent color */
  --accent: 210 40% 96.1%;
  --accent-foreground: 222.2 47.4% 11.2%;

  /* Backgrounds */
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;

  /* Component-specific */
  --card: 0 0% 100%;
  --card-foreground: 222.2 84% 4.9%;
  --border: 214.3 31.8% 91.4%;
}
```

### Logo

1. Add logo file to `public/` or `src/assets/`
2. Update `Header.tsx`:

```typescript
<img src="/my-logo.png" alt="Logo" className="h-8" />
```

### Header/Footer

Edit `src/components/Header.tsx` and `src/components/Footer.tsx` directly.

### Fonts

Add to `index.html`:
```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
```

Update `tailwind.config.ts`:
```typescript
fontFamily: {
  sans: ['Inter', 'sans-serif'],
}
```

---

## Adding Languages

Currently supports French (FR) and English (EN).

### Content Pattern

All user-facing text uses this pattern:

```typescript
const content = {
  fr: {
    title: "Titre en francais",
    submit: "Soumettre",
  },
  en: {
    title: "Title in English",
    submit: "Submit",
  },
};

const { language } = useLanguage();
const t = content[language];
```

### Adding a Third Language

1. **Update type definitions** in `src/hooks/use-language.tsx`:

```typescript
export type Language = 'fr' | 'en' | 'es';
```

2. **Update all content objects** to include the new language:

```typescript
const content = {
  fr: { title: "Titre" },
  en: { title: "Title" },
  es: { title: "Titulo" },  // Add Spanish
};
```

3. **Update language toggle** in Header to show third option.

### Date Formatting

Use `date-fns` with locale:

```typescript
import { format } from "date-fns";
import { fr, enCA, es } from "date-fns/locale";

const locales = { fr, en: enCA, es };

format(date, "PPP", { locale: locales[language] });
```

---

## Adding New Components

### Custom Component Template

```typescript
// src/components/MyComponent.tsx
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";

interface MyComponentProps {
  title?: string;
  className?: string;
  children: React.ReactNode;
}

const content = {
  fr: { defaultTitle: "Titre par defaut" },
  en: { defaultTitle: "Default Title" },
};

export const MyComponent = ({
  title,
  className,
  children,
}: MyComponentProps) => {
  const { language } = useLanguage();
  const t = content[language];

  return (
    <div className={cn("p-4 border rounded-lg", className)}>
      <h3 className="text-lg font-semibold">
        {title || t.defaultTitle}
      </h3>
      {children}
    </div>
  );
};
```

### Adding shadcn/ui Components

Use the shadcn CLI:

```bash
npx shadcn@latest add [component-name]
```

Example:
```bash
npx shadcn@latest add calendar
npx shadcn@latest add data-table
```

---

## File Markers

Look for `[TEMPLATE]` comments in files that need per-deployment configuration:

```bash
# Search for template markers
grep -r "\[TEMPLATE\]" src/
```

Common files with template markers:
- `src/config/omnichannelConfig.ts` - Chat widget IDs
- `src/pages/CreateAccount.tsx` - Portal URLs
- `src/services/*.ts` - Flow GUIDs

---

## Related Documentation

- [DEVELOPMENT.md](./DEVELOPMENT.md) - Development setup
- [COMPONENTS.md](./COMPONENTS.md) - Component library
- [POWER_PAGES_INTEGRATION.md](./POWER_PAGES_INTEGRATION.md) - Flow integration
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture
