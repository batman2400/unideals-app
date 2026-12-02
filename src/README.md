# src

Application source layers beneath the `@/` path alias, separating shared state providers, Supabase data hooks/utilities, UI primitives, screen views, design tokens, and database types from `app/` route files.

## Contents

| File / dir | Purpose |
| --- | --- |
| `components/` | Reusable UI primitives, cards, form inputs, verification panels, skeletons, and floating tab-bar chrome ([components/README.md](components/README.md)) |
| `context/` | React Context providers for authentication/role/verification state and tab-bar/search motion ([context/README.md](context/README.md)) |
| `lib/` | Supabase client, native auth/storage/crypto adapters, push/update handlers, media uploads, domain hooks, and validation/routing utilities ([lib/README.md](lib/README.md)) |
| `screens/` | Shared screen implementations composed by Expo Router pages ([screens/README.md](screens/README.md)) |
| `theme/` | Material-aligned color palette, emerald gradient, spacing, radius, typography, and layout constants ([theme/README.md](theme/README.md)) |
| `types/` | TypeScript database row types, camel-cased UI models, mappers, and category/option constants ([types/README.md](types/README.md)) |

## Key behaviors / dependencies

- **Dependency direction**: `types/` and `theme/` sit at the base; `lib/` builds the Supabase client, native bridges, and domain hooks on top of `types/` and `theme/`; `context/` wraps `lib/` and `types/` into `AuthProvider` and `TabBarMotionProvider`; `components/` and `screens/` compose all lower layers for `app/` routes.
- **Single auth & role source**: `AuthProvider` (`context/AuthContext.tsx`) owns session bootstrap, role resolution (`student` | `partner` | `admin`), 12-month student verification checks, realtime `user_roles` sync, and student push token registration.
- **Backend boundary**: All table queries, RPC calls, Edge Function invocations (`delete-account`, `send-verification-otp` — both deployed from the companion web repo `../unideals`), Realtime channels, and Storage bucket uploads flow through the singleton `supabase` client in `lib/supabase.ts`.

## Conventions / gotchas

- `src/` contains no Expo Router route definitions; all file-system routes live under `../app/`.
- Many modules in `src/lib/`, `src/theme/`, and `src/types/` are ports from the companion web repository (e.g., `useDeals`, `dealForm`, `eventTiming`) adapted for Hermes (React Native's JS engine), SecureStore, and React Native lifecycle constraints.

## Related

- Parent: [../README.md](../README.md)
- App routes: [../app/README.md](../app/README.md)
- Child: [components/README.md](components/README.md)
- Child: [context/README.md](context/README.md)
- Child: [lib/README.md](lib/README.md)
- Child: [screens/README.md](screens/README.md)
- Child: [theme/README.md](theme/README.md)
- Child: [types/README.md](types/README.md)
