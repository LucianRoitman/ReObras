# ReObras

Marketplace de materiales sobrantes para la zona de Tigre, Escobar y Pilar.

## Desarrollo local

Abrí dos terminales desde la raíz del repositorio.

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Backend:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

La API local escucha en `http://localhost:3001`. Si no hay variables de Upstash, el backend usa `backend/data/reobras.json` localmente.

## Publicación en Vercel

El archivo `vercel.json` configura un proyecto Vercel con dos servicios: el frontend Vite y la API Express. Las rutas `/api/*` se dirigen al backend y el resto al frontend.

1. Importá `LucianRoitman/ReObras` en Vercel como un único proyecto y conservá la raíz `./` (no elijas `frontend` ni `backend` como raíz del proyecto).
2. Si Vercel pide un **Application Preset**, elegí **Services**. Al detectar el `vercel.json`, debería mostrar `backend` (Express) y `frontend` (Vite), con las rutas ya preparadas.
3. Agregá una base de datos Redis persistente desde **Storage / Marketplace** (Upstash Redis sirve). La conexión debe definir `KV_REST_API_URL` y `KV_REST_API_TOKEN` en el proyecto. Revisá el plan y cualquier condición de pago antes de aceptar.
4. En las variables de entorno del proyecto, agregá `JWT_SECRET` con un valor aleatorio generado localmente. En PowerShell podés generarlo con `node -p "require('node:crypto').randomBytes(48).toString('hex')"`. Pegalo directamente en Vercel; no lo guardes en GitHub ni en una variable `VITE_*`.
5. Desplegá el proyecto. La API y el frontend comparten el dominio, y el frontend llama a `/api` en ese mismo dominio, así que `VITE_API_BASE_URL` queda vacío.

Las variables de base de datos y `JWT_SECRET` deben estar disponibles para el servicio backend. Si Vercel aplica las variables a todo el proyecto, solo el backend las usa; Vite no incluye variables que no empiezan con `VITE_` en el código público.

Después del despliegue, abrí el dominio de producción desde el teléfono y registrá una cuenta nueva. Las cuentas del entorno local no se migran. La persistencia en producción requiere Redis; el disco local de una función de Vercel no se usa como base de datos.
