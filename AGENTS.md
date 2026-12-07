<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

## Reglas agregadas tras despliegue en Vercel
- Mantener `cacheComponents: false`, `partialPrefetching: false` y la regla `turbopack` en `next.config.ts`.
- Conservar `@import "tailwindcss";` y las clases base en `src/app/globals.css`.
- Usar las funciones RPC de `marketplace_fase2.sql` (`checkout`, `advance_order`, `assign_driver`, `available_drivers`, `my_deliveries`, `set_driver_availability`, `confirm_refund`, `open_ticket`, `review_ticket`, `reply_ticket_customer`, `set_user_role`) para cualquier operación de pedidos o reclamos.

<!-- END:nextjs-agent-rules -->
