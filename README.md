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

La aplicación se publica como dos proyectos conectados al mismo repositorio de GitHub.

Antes de importar el repositorio, subí el código actual a GitHub desde una terminal abierta en la carpeta `ReObras`:

```powershell
git add .
git commit -m "Prepare ReObras for Vercel"
git push origin main
```

### 1. API

1. En Vercel, importá el repositorio `LucianRoitman/ReObras` y elegí `backend` como **Root Directory**. Vercel detecta el servidor Express desde `src/server.js`.
2. En **Storage**, conectá **Upstash for Redis** desde Marketplace al proyecto de la API. La integración agrega `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
3. En **Settings → Environment Variables**, agregá:
   - `JWT_SECRET`: generá una clave privada con `node -p "require('node:crypto').randomBytes(48).toString('hex')"` y pegala en Vercel. No la guardes en GitHub ni en una variable `VITE_*`.
4. Desplegá la API y anotá su dominio de producción.

### 2. Frontend

1. Creá otro proyecto en Vercel desde el mismo repositorio y elegí `frontend` como **Root Directory**.
2. Agregá la variable `VITE_API_BASE_URL` con el dominio de la API, sin barra final, por ejemplo `https://reobras-api.vercel.app`.
3. Desplegá el frontend. Copiá su dominio de producción, agregalo como `FRONTEND_ORIGIN` en las variables del proyecto de la API y redeployá la API.

Después de desplegar, abrí el dominio del frontend desde el teléfono. Las cuentas locales no se migran: registrá una cuenta nueva en la versión publicada. No guardes secretos en el repositorio ni en variables `VITE_*`.
