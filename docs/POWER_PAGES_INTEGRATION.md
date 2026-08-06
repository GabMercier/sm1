# Power Pages Integration Guide

This guide covers the integration between the React SPA and Microsoft Power Pages, including authentication, routing, and Power Automate flow calls.

## Overview

The application runs as a React SPA hosted within Power Pages:

```
┌─────────────────────────────────────────────────────┐
│                    Power Pages                       │
│  ┌─────────────────────────────────────────────┐   │
│  │              React SPA (Vite)                │   │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐     │   │
│  │  │  Pages  │  │Services │  │  Hooks  │     │   │
│  │  └────┬────┘  └────┬────┘  └────┬────┘     │   │
│  │       │            │            │          │   │
│  │       └────────────┼────────────┘          │   │
│  │                    ▼                       │   │
│  │         Power Automate Flows               │   │
│  └─────────────────────────────────────────────┘   │
│                       │                             │
│                       ▼                             │
│              Dynamics 365 / Dataverse               │
└─────────────────────────────────────────────────────┘
```

## Hash-Based Routing

Power Pages requires hash-based routing for SPAs. All routes use the `#` prefix:

| URL Pattern | Route |
|-------------|-------|
| `https://portal.example.com/#/` | Home |
| `https://portal.example.com/#/dashboard` | Dashboard |
| `https://portal.example.com/#/profile` | Profile |
| `https://portal.example.com/#/ramq-application` | Application Form |

### Configuration

In `main.tsx`:
```typescript
import { HashRouter } from 'react-router-dom';

<HashRouter>
  <App />
</HashRouter>
```

In `vite.config.ts`:
```typescript
base: './',  // Relative paths for Power Pages
```

---

## Authentication

### Power Pages SSO

Authentication is handled by Power Pages. The user context is available via:

```typescript
window.Microsoft.Dynamic365.Portal.User
```

### useAuth Hook

The `useAuth` hook (`src/hooks/use-auth.tsx`) provides access to authentication state:

```typescript
import { useAuth } from '@/hooks/use-auth';

const MyComponent = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  return <div>Welcome, {user.firstName}!</div>;
};
```

### User Object Properties

| Property | Type | Description |
|----------|------|-------------|
| `userName` | string | Login email/username |
| `firstName` | string | First name |
| `lastName` | string | Last name |
| `contactId` | string | Dynamics Contact GUID |
| `emailAddress1` | string | Primary email |

### Login/Logout Functions

```typescript
import { login, logout } from '@/hooks/use-auth';

// Redirect to Power Pages login
<Button onClick={() => login('/dashboard')}>Login</Button>

// Redirect to Power Pages logout
<Button onClick={() => logout('/')}>Logout</Button>
```

---

## Calling Power Automate Flows

### CRITICAL: Use TITLES, Not Property Names

When calling Power Automate flows from Power Pages, you must use the **TITLE** of each input field, NOT the schema property name.

#### Flow Schema Example

```json
{
  "properties": {
    "text": {                    // <-- Property name (DO NOT USE)
      "title": "ContactID",      // <-- Title (USE THIS!)
      "type": "string"
    },
    "number": {                  // <-- Property name (DO NOT USE)
      "title": "FileType",       // <-- Title (USE THIS!)
      "type": "number"
    }
  }
}
```

#### Correct Code

```typescript
formData.append('eventData', JSON.stringify({
  ContactID: contactId,       // Use "ContactID" (title)
  FileType: documentTypeCode, // Use "FileType" (title)
}));
```

#### Wrong Code

```typescript
formData.append('eventData', JSON.stringify({
  text: contactId,   // WRONG! This uses property name
  number: fileType,  // WRONG! This uses property name
}));
```

### Standard Flow Call Pattern

```typescript
import { logger } from '@/lib/logger';

// Flow URL
const FLOW_URL = '/_api/cloudflow/v1.0/trigger/{FLOW_GUID}';

// 1. Get anti-forgery token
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

// 2. Call the flow
async function callFlow(data: object) {
  try {
    const token = await getToken();

    // Build form data with eventData
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      // Use TITLES from the flow trigger schema
      ContactId: data.contactId,
      RequestType: data.requestType,
    }));

    // POST to flow endpoint
    const response = await fetch(FLOW_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      throw new Error(`Flow failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    logger.error('Flow call failed:', error);
    throw error;
  }
}
```

### File Upload Format

For file uploads, use this structure:

```typescript
// Convert file to base64
const base64Content = await fileToBase64(file);

formData.append('eventData', JSON.stringify({
  ContactId: contactId,
  File: {
    name: file.name,           // Filename
    contentBytes: base64Content // Base64-encoded content
  }
}));

// Helper function
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
```

### Finding Correct Field Names

1. Open the flow in Power Automate
2. Click on the trigger (Power Pages trigger)
3. Look at the input fields - the **label shown in the UI** is the TITLE
4. Or export the flow and look at the JSON schema - use the `"title"` values

---

## Working Examples

### Fetch Contact Data

```typescript
// contactService.ts
const GET_CONTACT_FLOW = '/_api/cloudflow/v1.0/trigger/abc123...';

export async function fetchContactData(contactId: string) {
  const token = await getToken();

  const formData = new URLSearchParams();
  formData.append('__RequestVerificationToken', token);
  formData.append('eventData', JSON.stringify({
    ContactId: contactId,  // Title: "ContactId"
  }));

  const response = await fetch(GET_CONTACT_FLOW, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString(),
  });

  return response.json();
}
```

### Upload Document

```typescript
// documentService.ts
const UPLOAD_FLOW = '/_api/cloudflow/v1.0/trigger/def456...';

export async function uploadDocument(
  contactId: string,
  file: File,
  documentType: number
) {
  const token = await getToken();
  const base64Content = await fileToBase64(file);

  const formData = new URLSearchParams();
  formData.append('__RequestVerificationToken', token);
  formData.append('eventData', JSON.stringify({
    ContactID: contactId,    // Title: "ContactID"
    FileType: documentType,  // Title: "FileType"
    File: {
      name: file.name,
      contentBytes: base64Content,
    },
  }));

  const response = await fetch(UPLOAD_FLOW, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString(),
  });

  return response.json();
}
```

---

## Common Mistakes

### 1. Using Property Names Instead of Titles

The #1 cause of "missing required properties" errors.

```typescript
// WRONG
{ text: contactId }

// CORRECT
{ ContactId: contactId }  // Use title from flow
```

### 2. Missing Anti-Forgery Token

All POST requests must include the token:

```typescript
formData.append('__RequestVerificationToken', token);
```

### 3. Wrong Content-Type

Must be `application/x-www-form-urlencoded`:

```typescript
headers: {
  'Content-Type': 'application/x-www-form-urlencoded',
}
```

### 4. Unnecessary Wrapping

Send fields directly in eventData unless the flow specifically requires nesting:

```typescript
// Usually correct
{ ContactId: contactId, Name: name }

// Only if flow expects nested structure
{ Data: { ContactId: contactId, Name: name } }
```

---

## Debugging

### Check Flow Run History

1. Open Power Automate
2. Go to **My flows** > Your flow
3. Click **Run history**
4. See what the flow received vs expected

### Logger Utility

Use the logger for debugging:

```typescript
import { logger } from '@/lib/logger';

logger.debug('Calling flow with:', payload);
logger.flow('Flow response:', result);
logger.error('Flow failed:', error);
```

Enable debug logs in `src/lib/logger.ts`:
```typescript
const ENABLE_DEBUG_LOGS = true;
```

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| "Required properties are missing" | Using property names instead of titles | Use titles from flow schema |
| 403 Forbidden | Missing or invalid token | Check getToken() is working |
| 401 Unauthorized | User not authenticated | Redirect to login |
| CORS errors | Development environment | Flow calls only work on Power Pages |

---

## Environment Detection

The application detects the current environment from hostname:

```typescript
// src/config/omnichannelConfig.ts
export function detectEnvironment(): 'dev' | 'qa' | 'prod' {
  const hostname = window.location.hostname.toLowerCase();

  if (hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.includes('ramq--prototype')) {
    return 'dev';
  }

  if (hostname.includes('ramq-qa-prototype')) {
    return 'qa';
  }

  return 'prod';
}
```

Use this for environment-specific configuration (flow URLs, API keys, etc.).

---

## Local Development Limitations

When running locally (`npm run dev`), some features are unavailable:

| Feature | Local | Power Pages |
|---------|-------|-------------|
| Authentication | Not available | Power Pages SSO |
| Flow calls | Will fail (no token) | Full functionality |
| User context | Undefined | Available |
| Chat widget | May not load | Works |

### Workarounds for Local Development

1. **Mock authentication:**
   ```typescript
   const mockUser = {
     contactId: 'test-123',
     firstName: 'Test',
     lastName: 'User',
   };
   ```

2. **Mock flow responses:**
   Use MSW (Mock Service Worker) or conditional logic to return test data.

3. **Test on Power Pages:**
   Deploy to a development environment for full functionality testing.

---

## Related Documentation

- [DEVELOPMENT.md](./DEVELOPMENT.md) - Development setup
- [CUSTOMIZATION.md](./CUSTOMIZATION.md) - Adding services and flows
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture
