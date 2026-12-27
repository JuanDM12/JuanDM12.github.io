# Prueba Proyecto — Finanzas Personales

App web (Next.js + Prisma) para gestión de finanzas personales multiusuario.

## Estructura
- `apps/web`: aplicación Next.js (App Router)

## Desarrollo local
```bash
cd apps/web
npm install
# Opción 1 (recomendada): traer variables de Vercel + Neon
# vercel env pull .env --environment development
# Opción 2: copiar .env.example a .env y configurar PostgreSQL + secretos JWT
cp .env.example .env
npx prisma migrate deploy
npm run dev
```

## Deploy (Vercel + Neon PostgreSQL) — configurado

> **No compatible con GitHub Pages** (la app tiene API routes, auth y DB; GitHub Pages solo sirve estático).

1. Proyecto conectado en Vercel (`juan-dm-12-github-io`) con **Root Directory = `apps/web`** y rama `master`.
   - **No** configures comandos con `--prefix apps/web` (si el Root Directory ya es `apps/web`, eso duplica la ruta y falla con `ENOENT /vercel/build/apps/web/apps/web/package.json`).
   - Deja Install/Build/Output por defecto (o vacíos) para que Vercel detecte Next.js; `apps/web/package.json` ya ejecuta `prisma generate` en `postinstall` y `build`.
2. Base de datos: **Neon (PostgreSQL)** instalada desde el **Vercel Marketplace**, inyectando automáticamente `DATABASE_URL` (pooled) y `DATABASE_URL_UNPOOLED` (directa para migraciones).
3. Variables de entorno (en Vercel — Production, Preview y Development):
   - `DATABASE_URL` y `DATABASE_URL_UNPOOLED` (gestionadas por Neon en Vercel Marketplace)
   - `JWT_SECRET`
   - `JWT_REFRESH_SECRET`
4. Migraciones de esquema (cuando cambies `apps/web/prisma/schema.prisma`):
   - `cd apps/web && npx prisma migrate deploy` (o `npm run prisma:deploy`).
