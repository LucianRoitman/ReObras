# PostgreSQL con Neon

El esquema está en `schema.sql`. Incluye usuarios, materiales, ofertas, chats, participantes y mensajes, con claves primarias, foráneas y restricciones. `control_datos` coordina las escrituras concurrentes.

## Configuración

1. Creá una base gratuita en Neon o conectá una base de Neon al proyecto de Vercel mediante Marketplace. Revisá el plan antes de aceptar.
2. En Vercel, abrí Settings → Environment Variables del proyecto reobras. Verificá que exista `DATABASE_URL` para Production y que `JWT_SECRET` siga configurada.
3. Volvé a desplegar. Al conectarse por primera vez, el backend ejecuta `schema.sql` con permisos para crear tablas.
4. Abrí la consola SQL de Neon y ejecutá `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';` para ver las tablas.
5. Para desarrollo local, agregá `DATABASE_URL` al archivo backend/.env y ejecutá el backend normalmente. Sin esa variable se conserva el modo JSON local.

La conexión se usa directamente con el cliente PostgreSQL `pg`. No publiques la URL de conexión. Los datos anteriores de JSON o Redis no se importan automáticamente. Registrá cuentas nuevas en Neon o prepará una importación de los datos existentes antes de cambiar el servicio.

Las escrituras usan una transacción y actualizan registros concretos. La eliminación de una publicación borra sus ofertas mediante la referencia en cascada. Este adaptador mantiene la interfaz anterior del backend y carga las colecciones completas, por lo que conviene sustituirlo por consultas específicas si el volumen aumenta.
