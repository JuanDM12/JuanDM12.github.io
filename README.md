# Prueba Proyecto — Finanzas Personales

App web (Next.js + Prisma) para gestión de finanzas personales multiusuario.

## Estructura
- pps/web: aplicación Next.js (App Router)

## Desarrollo local
`ash
cd apps/web
npm install
cp .env.example .env   # configurar DATABASE_URL y secretos JWT
npx prisma migrate dev
npm run dev
`

## Deploy (Vercel) — recomendado para esta app
Esta app usa API routes/server y base de datos, por lo que **no es compatible con GitHub Pages** (solo estático). Para desplegar:

1. Sube el repo a GitHub.
2. En Vercel importa el repo y selecciona la rama deploy/vercel (o master).
3. Configura **Root Directory** = pps/web (recomendado).  
   - Alternativa: usa el ercel.json de la raíz (incluido en deploy/vercel).
4. Variables de entorno (en Vercel):
   - DATABASE_URL (usa PostgreSQL gestionado; SQLite no es adecuado para serverless)
   - JWT_SECRET
   - JWT_REFRESH_SECRET
5. Build command: prisma generate && next build (ya configurado en pps/web/package.json).
6. Ejecuta migraciones contra la BD de producción (prisma migrate deploy).

> Nota: para producción se recomienda PostgreSQL (Neon/Supabase/Railway/etc.). El esquema Prisma actual está en SQLite para dev local.
