# ReObras

## Frontend

En una terminal:

```powershell
cd frontend
npm install
npm run dev
```

## Backend local

En otra terminal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

La API queda en `http://localhost:3001`. Para comprobar que arrancó, abrí `http://localhost:3001/api/health`.

La primera versión guarda usuarios, publicaciones, ofertas y conversaciones en `backend/data/reobras.json` (ignorado por Git) y protege las contraseñas con hash. Es una base local de desarrollo para probar el flujo completo del MVP; antes de publicar la aplicación habrá que cambiar el secreto de sesión y migrar el almacenamiento a una base de datos administrada.

El catálogo comparte las publicaciones activas entre cuentas. El panel de cada oferente muestra sus propios lotes y las ofertas recibidas. Al aceptar una oferta, el lote sale del catálogo y queda marcado como vendido; también se cierran las otras ofertas pendientes de ese lote.

Desde el panel también se pueden pausar, reactivar o eliminar las propias publicaciones. La eliminación pide confirmación dentro de la pantalla y borra las ofertas asociadas al lote.
