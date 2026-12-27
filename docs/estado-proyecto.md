# Estado del proyecto — Gestión de finanzas personales

**Fecha:** 2026-12-27  
**Ubicación de la app:** pps/web  
**Stack actual:** Next.js 15 (App Router) + React + TypeScript + Prisma + PostgreSQL (Neon vía Vercel Marketplace) + Zod + Vitest

## Resumen
Se implementó un MVP funcional de una web responsive (mobile-first) para gestión de finanzas personales multiusuario, con aislamiento de datos por usuario. Cada movimiento confirmado actualiza saldos e indicadores del periodo.

---

## 1. Implementado

### 1.1 Base técnica
- [x] App web en pps/web (Next.js 15, App Router, TypeScript, CSS global responsive).
- [x] Modo de apariencia **Sistema / Claro / Oscuro** con persistencia (toggle en la barra) y estilos dark/light por variables CSS.
- [x] ORM y BD: Prisma + SQLite local (pps/web/prisma/dev.db) con migraciones aplicadas.
- [x] Esquema de datos (Prisma): User, RefreshToken, Account, Category, Budget, Transaction, RecurringRule, Debt, DebtPayment, CreditCard, CardMovement, AuditLog.
- [x] Validación de entrada con Zod (src/lib/validators.ts).
- [x] Manejo de errores API uniforme (src/lib/api.ts).
- [x] Utilidades de dinero decimal (decimal.js, sin floats) y fechas por zona horaria (src/lib/money.ts, src/lib/dates.ts).
- [x] Pruebas unitarias de dominio (Vitest) para periodos y amortización: 11 pruebas pasando (src/domain/finance.test.ts).
- [x] Build de producción verificado (
pm run build).

### 1.2 Seguridad y acceso (base)
- [x] Registro, inicio de sesión y cierre de sesión (/api/auth/register, /api/auth/login, /api/auth/logout).
- [x] Contraseñas con hash (cryptjs, coste 12).
- [x] Sesión con access token (JWT corto) + refresh token en cookie HttpOnly (SameSite=Lax) con rotación/revocación.
- [x] Protección de rutas de app (redirección a login si no hay sesión).
- [x] Aislamiento multiusuario: consultas/mutaciones filtradas por userId de la sesión; verificación de pertenencia de recursos.
- [x] .env.example incluido; .env ignorado por git.

### 1.3 Configuración de usuario / periodo
- [x] Perfil con moneda, zona horaria y nombre.
- [x] Frecuencia de ingreso configurable: semanal / quincenal / mensual.
- [x] Anclas de periodo: día mensual, día semanal, quincena por calendario (dos días) o quincena cada 14 días (fecha ancla).
- [x] Motor de periodos (src/domain/period.ts) que calcula inicio/fin del periodo actual y periodo anterior.
- [x] Regla mensual: el filtrado mensual usa **mes calendario actual** ([YYYY-MM-01, mes siguiente)) y no incluye días del mes siguiente.
- [x] UI de ajustes (/settings) + API (/api/me/income-settings, /api/auth/me).
- [x] "Ingreso base" tratado como referencia/plan (no crea movimiento real por sí solo); para impactar saldos/indicadores se registra como movimiento.

### 1.4 Cuentas, categorías y presupuestos
- [x] Cuentas: crear y listar (banco/efectivo/billetera/otro), saldo inicial y saldo actual (/accounts, /api/accounts).
- [x] Categorías: crear y listar (ingreso/gasto, fija/variable) (/api/categories).
- [x] Presupuestos por categoría y frecuencia de periodo: crear/upsert y listar (/api/budgets).
- [x] UI de cuentas/categorías/presupuestos (/accounts).

### 1.5 Movimientos (núcleo transaccional)
- [x] Registro de ingresos y gastos (afecta saldo de cuenta y se refleja en indicadores/presupuesto).
- [x] Transferencias entre cuentas (2 movimientos atómicos, no cuentan como gasto).
- [x] Pago de deuda desde cuenta (descuenta cuenta y reduce saldo de deuda; registra DebtPayment).
- [x] Pago de tarjeta desde cuenta (descuenta cuenta y reduce saldo de tarjeta; registra CardMovement).
- [x] Anulación de movimiento (/api/transactions/[id]/void) con reversión del efecto en saldo (y reversión básica de deuda/tarjeta cuando aplica).
- [x] Operaciones financieras en transacciones DB (consistencia de saldo).
- [x] Movimientos con fecha futura se registran como **pendientes** (no afectan saldos/indicadores hasta su fecha) y se separan de los recientes.
- [x] Historial/listado de movimientos con filtros básicos (API) y vista en UI (/transactions), separado en "futuros/pendientes" y "recientes (hasta hoy)".

### 1.6 Panel / indicadores
- [x] Dashboard del periodo actual (/dashboard, /api/dashboard/summary).
- [x] Indicadores: saldo líquido total, ingresos del periodo, salidas (gastos + pagos deuda/tarjeta), ahorro neto, tasa de ahorro.
- [x] Promedios/proyección: promedio diario de salida, proyección de gasto al cierre, días transcurridos/restantes, runway (días de margen).
- [x] Gasto por categoría del periodo.
- [x] Uso de presupuesto por categoría (% consumido).
- [x] Resumen de tarjetas (cupo/usado/disponible/utilización).
- [x] Movimientos recientes (hasta hoy) y movimientos futuros/pendientes separados.
- [x] Ingreso planificado (próxima fecha/monto configurado) visible en el panel; no afecta saldos hasta registrarse como movimiento.
- [x] Deudas próximas.
- [x] Comparación base con periodo anterior (ingresos/salidas/ahorro neto).

### 1.7 Deudas a largo plazo
- [x] Crear y listar deudas (saldo inicial/actual, cuota, frecuencia, fecha inicio/próximo pago, tasa opcional).
- [x] Tasa opcional con tipo (EA/MV/Nominal anual/Periódica) y normalización para cálculo.
- [x] Tabla de amortización proyectada (cuota, interés, capital, saldo, totales) (/api/debts/[id]/schedule).
- [x] Registro de pagos de deuda: desde cuenta (con movimiento) o registro directo (/api/debts/[id]/payments).
- [x] UI de deudas (/debts).

### 1.8 Tarjetas de crédito
- [x] Crear y listar tarjetas (cupo, saldo usado, corte, pago, tasa, tipo/valor de pago mínimo).
- [x] Cálculo de disponible y % de utilización.
- [x] Registro de movimientos: compra, pago, comisión, interés, ajuste (/api/credit-cards/[id]/movements).
- [x] Pago de tarjeta desde cuenta (actualiza cuenta + saldo tarjeta).
- [x] Proyección "si pagas solo el mínimo" (meses, interés total estimado, total pagado, alertas) (/api/credit-cards/[id]/projection).
- [x] UI de tarjetas (/cards).

### 1.9 UX / páginas
- [x] Páginas: /login, /register, /dashboard, /transactions, /accounts, /debts, /cards, /settings.
- [x] Navegación principal y layout responsive (mobile-first básico).
- [x] Mensajes de estado/errores básicos en formularios.

---

## 2. Pendiente / faltante

### 2.1 Prioridad alta (antes de producción)
- [x] Migración a PostgreSQL gestionado (Neon vía Vercel Marketplace) + configuración de `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `JWT_SECRET` y `JWT_REFRESH_SECRET` en Vercel.
- [ ] Docker Compose opcional para entorno Postgres 100% offline.
- [ ] Hardening de auth: rate limiting en /api/auth/*, bloqueo progresivo por intentos fallidos, política de contraseñas reforzada.
- [ ] Cambiar hash a Argon2id (recomendado; hoy es bcryptjs por compatibilidad local).
- [ ] Recuperación de contraseña / verificación de correo / cambio de contraseña.
- [ ] Revisión de seguridad OWASP: CSRF (según estrategia), CORS estricto, headers de seguridad (CSP/HSTS/X-Frame-Options/etc.), validación de payloads en todos los endpoints.
- [ ] Gestión segura de secretos/variables de entorno (validación al iniciar, rotación).
- [ ] Backups automáticos y probados (BD) + procedimiento de restauración.
- [ ] Observabilidad segura: logs estructurados sin PII/sensible, monitoreo de errores.

### 2.2 Funcionalidad de producto
- [ ] CRUD completo en UI/API: editar/eliminar cuentas, categorías, presupuestos, deudas, tarjetas.
- [ ] Edición de transacciones (hoy: crear/anular); anulación segura de transferencias (ambas piernas) desde UI.
- [ ] Reglas recurrentes: API + UI + ejecución automática (cron/job) para ingresos/gastos fijos.
- [ ] Alertas/notificaciones: presupuesto al 80/100%, saldo bajo, gasto inusual, próximos pagos de deuda/tarjeta.
- [ ] Metas de ahorro / fondo de emergencia.
- [ ] Exportación de datos (CSV/PDF) y reportes avanzados.
- [ ] Gráficos de tendencia/distribución más completos (Recharts) y comparación histórica por periodos.
- [ ] Flujo de transacciones "pendiente/confirmada" en UI.
- [ ] Deudas: simulador de abono extra en UI (la lógica base existe en dominio) y avance automático de "próximo pago".
- [ ] Tarjetas: cálculo por ciclo de corte/pago más detallado, intereses por saldo promedio diario (modelo realista opcional), reglas locales de pago mínimo.
- [ ] Multi-moneda (diferida por alcance).
- [ ] Integraciones bancarias (diferida; requiere cumplimiento reforzado).

### 2.3 Calidad, UX y operación
- [ ] Pruebas de integración API/BD y E2E (Playwright) para flujos críticos (registro/login, crear gasto, transferencia, pago deuda/tarjeta, aislamiento entre usuarios).
- [ ] Pruebas de control de acceso (intentos cross-user) automatizadas.
- [ ] CI/CD (GitHub Actions): lint, typecheck, tests, SAST/dependency scan, build, migraciones.
- [ ] Paginación/ordenamiento completo en listados; búsqueda/filtrado avanzado en UI.
- [ ] Mejorar accesibilidad (labels/roles/foco/contraste) y pulido visual.
- [ ] Auditoría funcional completa (AuditLog existe, pero falta registrar de forma consistente en todas las operaciones).
- [ ] Manejo de idempotencia para crear pagos/movimientos (evitar duplicados por reintento).
- [ ] Revisión de 
pm audit y actualización de dependencias.
- [ ] PWA/offline (fase posterior).

### 2.4 Decisiones / pendientes técnicos conocidos
- [x] Migrado de SQLite a PostgreSQL gestionado (Neon en Vercel Marketplace).
- [ ] El hash actual es bcryptjs; objetivo recomendado: Argon2id.
- [ ] Compras con tarjeta: se registran como movimiento de tarjeta (y afectan cupo/presupuesto según implementación actual); validar la regla final de "gasto contado al comprar vs. al pagar" y unificar reportes.
- [ ] RecurringRule está en el esquema pero sin funcionalidad de ejecución (el ingreso base se muestra como planificado; el registro real es manual).
- [ ] Movimientos futuros: hoy se crean como PENDING y no impactan saldos; falta job/flujo para confirmarlos automáticamente en su fecha.
- [ ] Verificar textos/encoding en UI en navegador (hubo correcciones durante la generación).

---

## 3. Estructura relevante

- pps/web/prisma/schema.prisma — modelo de datos
- pps/web/prisma/migrations/ — migraciones
- pps/web/src/domain/period.ts — cálculo de periodos
- pps/web/src/domain/debt.ts — amortización/simulación
- pps/web/src/domain/finance.test.ts — pruebas de dominio
- pps/web/src/lib/auth.ts — auth/sesión
- pps/web/src/lib/finance-service.ts — lógica transaccional de movimientos/saldos
- pps/web/src/lib/dashboard.ts — agregación de indicadores
- pps/web/src/app/api/* — endpoints
- pps/web/src/app/(auth)/* — login/registro
- pps/web/src/app/(app)/* — páginas de la app

## 4. Cómo ejecutarlo (estado actual)

1. cd apps/web
2. 
pm install
3. Configurar pps/web/.env (ver pps/web/.env.example)
4. 
px prisma migrate dev (si hace falta)
5. 
pm run dev
6. Abrir http://localhost:3000

## 5. Siguiente paso recomendado
1. Migrar a PostgreSQL + Docker Compose y cerrar hardening de auth/seguridad.
2. Completar CRUD/edición y recurrentes/alertas.
3. Agregar pruebas E2E y CI/CD.

## 7. Deploy
- **No compatible con GitHub Pages**: la app tiene API routes, auth y DB (requiere runtime server).
- **Recomendado: Vercel**.
  - Configurar **Root Directory** = pps/web en Vercel.
  - **No** usar comandos con --prefix apps/web cuando Root Directory ya es pps/web (duplica la ruta y causa ENOENT .../apps/web/apps/web/package.json, exit 254).
  - Dejar install/build/output por defecto; pps/web/package.json ejecuta prisma generate en postinstall y uild.
  - Variables de entorno: DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET.
  - Para producción usar PostgreSQL gestionado y ejecutar prisma migrate deploy (SQLite no es apto para serverless).
- Ver README.md en la raíz.
## 6. Cambios recientes (2026-12-27)

- **Base de datos en producción (Neon PostgreSQL + Vercel Marketplace):** se migró `apps/web/prisma/schema.prisma` y las migraciones de Prisma de SQLite a PostgreSQL (`20261227194500_init_postgres`), usando `DATABASE_URL` (pooled) y `DATABASE_URL_UNPOOLED` (directa) provistas por Neon en Vercel. Se configuraron `JWT_SECRET` y `JWT_REFRESH_SECRET` en Vercel (Production, Preview y Development) y se aplicó `prisma migrate deploy` sobre Neon.

- **Periodo mensual corregido:** el periodo "mensual" ahora corresponde estrictamente al **mes calendario actual** ([día 1 del mes, día 1 del mes siguiente)), sin incluir días del mes siguiente. Esto evita que movimientos se filtren en un periodo equivocado.
- **Movimientos futuros separados de recientes:** en Dashboard y Movimientos se muestran en secciones distintas.
  - *Recientes (hasta hoy):* solo movimientos con fecha <= hoy.
  - *Futuros/pendientes:* movimientos con fecha > hoy; se registran como PENDING y **no afectan saldos/indicadores** hasta su fecha.
- **Salario mensual (ingreso base) aclarado:** el valor configurado en Ajustes se muestra como **ingreso planificado** (próxima fecha/monto). No genera movimiento automático; para que impacte saldos/indicadores el usuario debe registrarlo como movimiento (puede ser con fecha futura y quedará pendiente).
- **Modo oscuro / apariencia adaptable:** se agregó selector de tema **Sistema / Claro / Oscuro** en la barra superior (persistencia en localStorage, respeta preferencia del sistema) y estilos dark/light por variables CSS.
- **Verificación:** itest (dominio, 11/11) y 
ext build en verde tras los cambios.