# Soft Pink Kitchen

Mobile-first foundation for a cooking web app, built with React, TypeScript, Vite, and Tailwind CSS v4.

## Commands

- `npm install` — install dependencies
- `npm run dev` — start the local development server
- `npm run build` — type-check and create a production build
- `npm run preview` — preview the production build locally

## Structure

- `src/components/` — reusable UI primitives
- `src/styles/` — design tokens, global styles, and component styles
- `src/App.tsx` — minimal design-system preview (not an application page)

Theme values live in `src/styles/tokens.css`; component primitives are intentionally small and dependency-free.
