# Component Library

This document describes all UI components available in the RAMQ application.

## Overview

The application uses:
- **49 shadcn/ui components** - Pre-built, accessible UI primitives
- **35+ custom components** - Application-specific components

All components support:
- Bilingual content (FR/EN)
- Responsive design
- Accessible interactions
- Quebec government branding

## shadcn/ui Components

Located in `src/components/ui/`, these are pre-built components from [shadcn/ui](https://ui.shadcn.com/).

### Layout & Structure

| Component | Description | File |
|-----------|-------------|------|
| Card | Container with header, content, footer | `card.tsx` |
| Accordion | Expandable content sections | `accordion.tsx` |
| Collapsible | Single expandable section | `collapsible.tsx` |
| Tabs | Tab-based navigation | `tabs.tsx` |
| Separator | Visual divider | `separator.tsx` |
| Aspect Ratio | Maintain aspect ratio | `aspect-ratio.tsx` |
| Resizable | Resizable panels | `resizable.tsx` |
| Scroll Area | Custom scrollable area | `scroll-area.tsx` |
| Sidebar | Navigation sidebar | `sidebar.tsx` |

### Form Controls

| Component | Description | File |
|-----------|-------------|------|
| Button | Primary button component | `button.tsx` |
| Input | Text input field | `input.tsx` |
| Textarea | Multi-line text input | `textarea.tsx` |
| Checkbox | Boolean checkbox | `checkbox.tsx` |
| Radio Group | Radio button group | `radio-group.tsx` |
| Select | Dropdown select | `select.tsx` |
| Switch | Toggle switch | `switch.tsx` |
| Slider | Range slider | `slider.tsx` |
| Label | Form label | `label.tsx` |
| Form | Form with validation | `form.tsx` |
| Input OTP | OTP code input | `input-otp.tsx` |
| Calendar | Date picker calendar | `calendar.tsx` |

### Feedback & Overlays

| Component | Description | File |
|-----------|-------------|------|
| Alert | Alert messages | `alert.tsx` |
| Alert Dialog | Confirmation dialogs | `alert-dialog.tsx` |
| Dialog | Modal dialogs | `dialog.tsx` |
| Sheet | Slide-out panel | `sheet.tsx` |
| Drawer | Bottom drawer (mobile) | `drawer.tsx` |
| Toast | Toast notifications | `toast.tsx` |
| Toaster | Toast container | `toaster.tsx` |
| Sonner | Alternative toast system | `sonner.tsx` |
| Progress | Progress bar | `progress.tsx` |
| Skeleton | Loading placeholder | `skeleton.tsx` |
| Tooltip | Hover tooltip | `tooltip.tsx` |
| Hover Card | Rich hover content | `hover-card.tsx` |
| Popover | Floating popover | `popover.tsx` |

### Navigation

| Component | Description | File |
|-----------|-------------|------|
| Navigation Menu | Top navigation | `navigation-menu.tsx` |
| Dropdown Menu | Dropdown menu | `dropdown-menu.tsx` |
| Context Menu | Right-click menu | `context-menu.tsx` |
| Menubar | Application menubar | `menubar.tsx` |
| Breadcrumb | Breadcrumb navigation | `breadcrumb.tsx` |
| Pagination | Page navigation | `pagination.tsx` |
| Command | Command palette | `command.tsx` |

### Data Display

| Component | Description | File |
|-----------|-------------|------|
| Table | Data table | `table.tsx` |
| Avatar | User avatar | `avatar.tsx` |
| Badge | Status badge | `badge.tsx` |
| Chart | Data visualization | `chart.tsx` |
| Carousel | Image/content carousel | `carousel.tsx` |

### Other

| Component | Description | File |
|-----------|-------------|------|
| Toggle | Toggle button | `toggle.tsx` |
| Toggle Group | Group of toggles | `toggle-group.tsx` |
| Stepper | Multi-step wizard | `stepper.tsx` |

---

## Custom Application Components

### Layout Components

#### Header (`src/components/Header.tsx`)
Main application header with:
- Logo and title
- Language toggle (FR/EN)
- User menu (when authenticated)
- Mobile-responsive navigation

```typescript
import { Header } from "@/components/Header";

<Header
  customTitle={{ fr: "Mon Titre", en: "My Title" }}
/>
```

#### Footer (`src/components/Footer.tsx`)
Application footer with:
- Copyright information
- Quebec government branding
- Links to policies

```typescript
import { Footer } from "@/components/Footer";

<Footer />
```

### Form Components

#### DocumentUpload (`src/components/DocumentUpload.tsx`)
Drag-and-drop file upload with:
- File format validation
- Size validation
- Progress tracking
- Multiple file support
- Bilingual labels

```typescript
import { DocumentUpload } from "@/components/DocumentUpload";

<DocumentUpload
  onFileSelect={(files) => handleFiles(files)}
  acceptedFormats={[".pdf", ".jpg", ".png"]}
  maxSizeMB={10}
  maxFiles={5}
  language={language}
/>
```

#### PhoneInput (`src/components/PhoneInput.tsx`)
International phone input with:
- 36+ country support with flags
- Phone number formatting
- Real-time validation (libphonenumber-js)
- Country auto-detection

```typescript
import PhoneInput from "@/components/PhoneInput";

<PhoneInput
  value={phone}
  onChange={setPhone}
  defaultCountry="CA"
  language={language}
/>
```

#### OTPInput (`src/components/OTPInput.tsx`)
One-time password input:
- 6-digit code entry
- Auto-focus navigation
- Paste support

```typescript
import { OTPInput } from "@/components/OTPInput";

<OTPInput
  value={code}
  onChange={setCode}
  length={6}
/>
```

#### PasswordStrength (`src/components/PasswordStrength.tsx`)
Password strength indicator:
- Visual strength meter
- Requirement checklist
- Real-time validation

```typescript
import { PasswordStrength } from "@/components/PasswordStrength";

<PasswordStrength password={password} />
```

### Data Tables

#### AddressTable (`src/components/AddressTable.tsx`)
Editable address management:
- Primary/secondary addresses
- Inline editing
- Quebec postal code validation

#### PhoneTable (`src/components/PhoneTable.tsx`)
Phone number management:
- Multiple phone types
- International format
- Primary phone selection

#### FamilyMemberTable (`src/components/FamilyMemberTable.tsx`)
Family member CRUD:
- Add/edit/delete members
- Role selection
- Date of birth picker

### Profile Components

Located in `src/components/profile/`:

| Component | Description |
|-----------|-------------|
| ProfileStatusBanner | Coverage status display |
| ProfileTimeline | Activity timeline |
| HealthCardDialog | Health card display modal |
| CommunicationPreferencesDialog | Communication settings |
| DevModePanel | Developer debug panel |
| ProfileDocumentUploadModal | Document upload for profile |

### Profile Tabs

Located in `src/components/profile/tabs/`:

| Tab Component | Purpose |
|---------------|---------|
| ProfileSummaryTab | Overview with editable sections |
| ProfileCoverageTab | Health coverage details |
| ProfileAppointmentsTab | Upcoming appointments |
| ProfileMessagingTab | Portal messages/comments |
| ProfileFamilyTab | Family member management |
| ProfileDocumentsTab | Document management |
| ProfileHistoriqueTab | Activity history |
| ProfileRequestsTab | Pending requests |

### Service Provider Components

Located in `src/components/service-provider/`:

| Component | Description |
|-----------|-------------|
| TenantSelector | Environment/tenant selection |
| LookupResults | Search results display |
| CardScanner | OCR-based card scanning (tesseract.js) |
| QRScanner | QR code scanning (html5-qrcode) |

### Integration Components

#### ChatBubble (`src/components/ChatBubble.tsx`)
Omnichannel live chat bubble:
- Floating chat button
- Environment-aware configuration
- Minimizable widget

#### CopilotChat (`src/components/CopilotChat.tsx`)
Microsoft Copilot Studio integration:
- DirectLine connection
- User context passing
- Minimizable chat window

### Consent & Privacy

#### ConsentDialog (`src/components/ConsentDialog.tsx`)
Privacy consent workflow:
- Multi-family consent
- Access level selection
- Two-step consent process

#### ConsentSettings (`src/components/ConsentSettings.tsx`)
Consent management interface:
- View current consents
- Modify consent levels
- Revoke access

### Utility Components

#### LoadingScreen (`src/components/LoadingScreen.tsx`)
Full-page loading state:
```typescript
import { LoadingScreen } from "@/components/LoadingScreen";

if (isLoading) return <LoadingScreen />;
```

#### ProgressiveLoadingScreen (`src/components/ProgressiveLoadingScreen.tsx`)
Loading with progress indicator:
```typescript
import { ProgressiveLoadingScreen } from "@/components/ProgressiveLoadingScreen";

<ProgressiveLoadingScreen progress={50} message="Loading data..." />
```

#### SimpleTooltip (`src/components/SimpleTooltip.tsx`)
Simplified tooltip wrapper:
```typescript
import { SimpleTooltip } from "@/components/SimpleTooltip";

<SimpleTooltip content="Help text">
  <Button>Hover me</Button>
</SimpleTooltip>
```

### Dashboard Components

#### DashboardNotifications (`src/components/dashboard/DashboardNotifications.tsx`)
Notification center:
- Unread notifications count
- Notification list
- Mark as read functionality

---

## Theming

### CSS Variables

Theme colors are defined in `src/App.css` using CSS variables:

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 210 100% 35%;        /* Quebec blue #095797 */
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96.1%;
  --accent: 210 40% 96.1%;
  --muted: 210 40% 96.1%;
  --destructive: 0 84.2% 60.2%;
  --border: 214.3 31.8% 91.4%;
  --ring: 210 100% 35%;
}
```

### Brand Colors

| Color | Hex | Usage |
|-------|-----|-------|
| Quebec Blue | `#095797` | Primary actions, links |
| Success | `#22c55e` | Success states |
| Warning | `#f59e0b` | Warning alerts |
| Destructive | `#ef4444` | Error states, delete actions |

### Using Theme

Components automatically use theme colors:

```typescript
// Button uses --primary color
<Button>Primary Action</Button>

// Alert uses contextual colors
<Alert variant="destructive">Error message</Alert>
```

---

## Component Usage Patterns

### Bilingual Content

Always include both languages:

```typescript
const content = {
  fr: {
    title: "Titre",
    description: "Description en francais"
  },
  en: {
    title: "Title",
    description: "Description in English"
  }
};

const { language } = useLanguage();
const t = content[language];
```

### Form with Validation

Using React Hook Form + Zod:

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormField, FormItem, FormLabel, FormControl } from "@/components/ui/form";

const schema = z.object({
  email: z.string().email(),
});

const form = useForm({
  resolver: zodResolver(schema),
});

<Form {...form}>
  <FormField
    control={form.control}
    name="email"
    render={({ field }) => (
      <FormItem>
        <FormLabel>Email</FormLabel>
        <FormControl>
          <Input {...field} />
        </FormControl>
      </FormItem>
    )}
  />
</Form>
```

### Loading States

```typescript
if (isLoading) {
  return <Skeleton className="h-12 w-full" />;
}
```

### Error Handling

```typescript
import { Alert, AlertDescription } from "@/components/ui/alert";

if (error) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  );
}
```

---

## Related Documentation

- [DEVELOPMENT.md](./DEVELOPMENT.md) - Development setup
- [CUSTOMIZATION.md](./CUSTOMIZATION.md) - How to extend components
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture
