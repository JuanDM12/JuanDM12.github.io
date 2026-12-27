# Prueba Proyecto — Finanzas Personales

App web (Next.js + Prisma) para gestión de finanzas personales multiusuario.

## Estructura
- `apps/web`: aplicación Next.js (App Router)

## Desarrollo local
```bash
cd apps/web
npm install
cp .env.example .env   # configurar DATABASE_URL y secretos JWT
npx prisma migrate dev
npm run dev
```

## Deploy (Vercel) — recomendado

> **No compatible con GitHub Pages** (la app tiene API routes, auth y DB; GitHub Pages solo sirve estático).

1. Sube el repo a GitHub.
2. En Vercel importa el repo y selecciona la rama `master`.
3. Configura **Root Directory = `apps/web`**.
   - **No** configures comandos con `--prefix apps/web` (si el Root Directory ya es `apps/web`, eso duplica la ruta y falla con `ENOENT /vercel/build/apps/web/apps/web/package.json`).
   - Deja Install/Build/Output por defecto (o vacíos) para que Vercel detecte Next.js; `apps/web/package.json` ya ejecuta `prisma generate` en `postinstall` y `build`.
4. Variables de entorno (en Vercel):
   - `DATABASE_URL` (usa PostgreSQL gestionado; **SQLite no es adecuado para serverless/Vercel**)
   - `JWT_SECRET`
   - `JWT_REFRESH_SECRET`
5. Ejecuta migraciones contra la BD de producción: `npx prisma migrate deploy`.

### Nota importante (producción)
El esquema Prisma actual usa SQLite para desarrollo local. Para producción en Vercel debes migrar el `provider`/`datasource` a PostgreSQL y usar una BD gestionada (Neon/Supabase/Railway/etc.).
