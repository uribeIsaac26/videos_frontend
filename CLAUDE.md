# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server with HMR
npm run build     # TypeScript compilation + Vite production build
npm run lint      # ESLint (flat config, TypeScript-aware)
npm run preview   # Serve the production build locally
```

No test runner is configured.

## Environment

Requires a `VITE_API_URL` environment variable pointing to the backend. All API calls use `credentials: "include"` for cookie-based auth — the backend must set an HTTP-only session cookie on login.

## Architecture

**Stack:** React 19 + TypeScript (strict) + React Router v7 + Vite. No state management library, no CSS framework, no HTTP client — only native `fetch` and custom CSS.

### Layer structure

```
src/
├── api/          # Raw fetch wrappers, one file per resource
├── services/     # Business logic (only AuthService.ts today)
├── types/        # Shared TypeScript interfaces
├── pages/        # Route-level components (one per route)
└── components/   # Reusable UI pieces
```

### Routing & auth

`main.tsx` wraps the app in `BrowserRouter`. Routes are defined in `App.tsx`. All routes except `/login` are guarded by `PrivateRoute`, which calls `checkAuth()` on mount and redirects to `/login` on 401.

### State management conventions

- **No global store.** State lives in components via `useState`/`useEffect`.
- **URL as state:** Pagination, active tag filters, and sort order are stored in search params (`useSearchParams`) for deep-link and back-button support.
- **Route state for navigation:** `VideoListPage` passes the full video array + current index via React Router `navigate()` location state to `VideoPlayerPage`, enabling prev/next without a refetch.

### API layer

Each file in `src/api/` exports typed functions that call `fetch`. No abstraction layer — errors are handled inline, 401s redirect to `/login`. Video upload uses `XMLHttpRequest` (not `fetch`) specifically to support upload progress callbacks; video uploads are chunked to max 200 concurrent requests, image uploads to max 500.

### Key non-obvious behaviors

- **Thumbnail memory management:** `VideoCard` fetches thumbnails as blob URLs on mount and calls `URL.revokeObjectURL` in the `useEffect` cleanup.
- **Long-press multi-select:** `TagListPage` implements a custom 600ms long-press to enter multi-select mode with `navigator.vibrate` haptic feedback.
- **AI suggestions bridge:** `PredictionCard` receives AI-suggested tag names and must resolve them to real tag IDs by calling `getTagsByNames()` before the tags can be applied.
- **AI predictions:** `/tags/sugess` (`SugerenciasIAPage`) lists pending suggestions in `video-grid`, `IA_PAGE_SIZE` (10) per page with `?page=` and the same pagination controls as the video list. `PredictionCard` opens the player with `state: { videos, index, fromIA: true }` built by `buildIaPlayerVideos()` (suggested names → real tags, plus `temporalId`). In the player, from IA, "Siguiente" on the last video loads the next pending ones with `beforeId = temporalId` of the last seen (not page + 1, because confirmed suggestions leave the queue and shift pages); it never crosses backwards.
- **Image albums:** `/gallery/albums` (`AlbumListPage`: tabs `?estado=PENDIENTE|CONFIRMADO`, `?tag=` filter, `?page=`) and `/gallery/albums/:id` (`AlbumDetailPage`), backed by `api/ImageAlbumApi.ts` → `/api/image-albums`. Albums are created by the clasificador (`generar_albumes.py`); the UI only reviews them: confirm/reject album, edit title (null → "Álbum #id" via `tituloAlbum()`), set cover, accept/remove/move members (move dialog: grid of small cards with the cover thumbnail, title and `#tagName · N imágenes`, only `CONFIRMADO` albums of any tag, newest first, paginated server-side with `ALBUM_PAGE_SIZE` and Anterior/Siguiente, current album excluded; moving to another tag makes the backend swap the image tag origin → destination), and reorder with **native HTML5 drag and drop** on a local copy of the order (other actions are disabled until "Guardar orden"/"Descartar"). Members `PENDIENTE` inside a `CONFIRMADO` album are new images proposed by the script. Thumbnails use `AuthImage` (fetch + blob with the session cookie). "Ver álbum" opens `ImageViewerPage` with `state: { images, index, from, album: true }`; in album mode the viewer shows a ▶/⏸ autoplay button (3 s per image). Album routes are declared before `/gallery/:id`.
- **Modal dismissal:** Tag-management overlays use `onMouseDown` on the backdrop element (checking `e.target === e.currentTarget`) rather than a separate overlay div.
