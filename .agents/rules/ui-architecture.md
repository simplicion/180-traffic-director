# UI Architecture & Component Guidelines

**Status:** Enforced  
**Applies to:** All frontend applications (`apps/*`) and shared packages (`packages/ui`).

---

## 1. Zero Hardcoded CSS & Centralized Styling Rule (Strict)
- **Zero Inline Styles**: Never write inline CSS `style={{ ... }}` for colors, fonts, margins, paddings, or borders.
- **Centralized Design Tokens**: All brand colors, surfaces, borders, and shadows must derive from the centralized variables in `globals.css` and the theme extensions in `tailwind.config.js`.
- **Reusable Utility Classes**: Repeated compound utility strings (e.g. `display-h1`, `section-h2`, `btn-primary`, `btn-secondary`, `glass-card`) MUST be declared in `@layer components` in `globals.css` so changes cascade globally without editing dozens of files.

---

## 2. Component Structure & Architecture

```
apps/frontend/
├── app/
│   ├── (platform)/                     # Authenticated platform app routes
│   │   ├── layout.tsx                  # Standard platform shell (Sidebar + TopNav + Content)
│   │   └── traffic-director/
│   │       ├── links/                  # Links directory & management
│   │       │   └── [linkId]/           # Rule canvas & link detail
│   │       ├── subscription/           # Billing & plan upgrades
│   │       └── profile/                # Account settings
│   ├── page.tsx                        # Public marketing homepage
│   └── globals.css                     # Global centralized CSS & token definitions
├── components/
│   ├── layout/                         # Core layout organisms (Navbar, Footer, Sidebar, TopNav)
│   │   ├── MarketingNavbar.tsx         # Keitaro-style corporate navbar
│   │   ├── MarketingFooter.tsx         # Keitaro-style 6-column corporate footer with watermark
│   │   ├── TrafficDirectorSidebar.tsx  # Platform sidebar
│   │   └── TrafficDirectorTopNav.tsx   # Platform top navigation
│   ├── shared/                         # Reusable domain molecules (Modals, Banners)
│   └── ui/                             # Specialized primitives & interactive motion
└── lib/
    ├── api.ts                          # Centralized Axios client & auth token helpers
    └── domains.ts                      # Edge domain routing helpers
```

---

## 3. Atomic Design & Component Reusability
1. **Atoms** (`packages/ui/src/components`):
   - `Button.tsx`, `Input.tsx`, `Card.tsx`, `LogoLoader.tsx`, `Skeleton.tsx`.
   - Must use `class-variance-authority` (cva) for variants (`primary`, `secondary`, `outline`, `ghost`).
2. **Molecules** (`apps/frontend/components/shared` & `packages/ui`):
   - `DomainManagerModal.tsx`, `ConfirmModal.tsx`, `BulkActionBar.tsx`, `TrialBanner.tsx`.
3. **Organisms** (`apps/frontend/components/layout`):
   - `MarketingNavbar.tsx`, `MarketingFooter.tsx`, `TrafficDirectorSidebar.tsx`, `TrafficDirectorTopNav.tsx`.
4. **Pages / Templates** (`app/**/page.tsx`):
   - Page files should ONLY assemble organisms and molecules.
   - Page files must NOT redefine buttons, navbars, or repetitive card styles.

---

## 4. Universal Skeleton Loading & CLS Prevention
- Never show raw text spinners (`Loading...`) on page transitions.
- Use `<UniversalSkeleton type="table" | "detail" | "metrics" />` or `<SkeletonBoundary />` from `@workspace/ui` to preserve layout geometry during data fetches.
