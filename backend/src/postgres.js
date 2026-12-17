const { Pool } = require('pg');
const fs = require('node:fs');
const path = require('node:path');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
let initialized;
function initialize() {
  if (!initialized) initialized = pool.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8')).catch(error => { initialized = undefined; throw error; });
  return initialized;
}
const iso = value => value ? new Date(value).toISOString() : undefined;
async function readDatabase() {
  await initialize();
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const query = async sql => (await client.query(sql)).rows;
    const revision = (await query('SELECT revision FROM control_datos WHERE id=1'))[0].revision;
    const users = (await query('SELECT * FROM usuarios')).map(u => ({id:u.id,nombre:u.nombre,email:u.email,passwordHash:u.password_hash,localidad:u.localidad,creadoEn:iso(u.creado_en)}));
    const materiales = (await query('SELECT * FROM materiales ORDER BY creado_en DESC')).map(m => ({id:m.id,vendedorId:m.vendedor_id,nombre:m.nombre,categoria:m.categoria,cantidad:m.cantidad,localidad:m.localidad,distancia:m.distancia,precio:Number(m.precio),estado:m.estado,dibujo:m.dibujo,descripcion:m.descripcion,foto:m.foto,activa:m.activa,vendida:m.vendida,creadoEn:iso(m.creado_en),vendidaEn:iso(m.vendida_en)}));
    const ofertas = (await query('SELECT o.*, m.nombre AS material_nombre, u.nombre AS comprador FROM ofertas o JOIN materiales m ON m.id=o.material_id JOIN usuarios u ON u.id=o.comprador_id ORDER BY o.creado_en DESC')).map(o => ({id:o.id,materialId:o.material_id,materialNombre:o.material_nombre,vendedorId:o.vendedor_id,compradorId:o.comprador_id,comprador:o.comprador,monto:Number(o.monto),estado:o.estado,creadoEn:iso(o.creado_en)}));
    const chats = (await query('SELECT * FROM chats')).map(c => ({id:c.id,materialId:c.referencia,materialNombre:c.material_nombre,creadoEn:iso(c.creado_en),participantes:[],mensajes:[]}));
    const byId = new Map(chats.map(c => [c.id,c]));
    for (const p of await query('SELECT * FROM participantes')) byId.get(p.chat_id).participantes.push(p.usuario_id);
    for (const m of await query('SELECT * FROM mensajes ORDER BY creado_en, id')) byId.get(m.chat_id).mensajes.push({id:m.id,autorId:m.autor_id,texto:m.texto,creadoEn:iso(m.creado_en)});
    await client.query('COMMIT');
    const data = {users,materiales,ofertas,chats};
    Object.defineProperty(data,'_dbRevision',{value:revision});
    Object.defineProperty(data,'_original',{value:JSON.parse(JSON.stringify(data))});
    return data;
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
async function writeDatabase(data) {
  await initialize();
  if (!data._original) throw new Error('Falta la revisión original.');
  const original = data._original;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('UPDATE control_datos SET revision=revision+1 WHERE id=1 AND revision=$1 RETURNING revision',[data._dbRevision]);
    if (!result.rowCount) { const error = new Error('Los datos cambiaron al mismo tiempo. Volvé a intentar la acción.'); error.statusCode=409; throw error; }
    const changed = (key, item) => JSON.stringify(original[key].find(old => old.id === item.id)) !== JSON.stringify(item);
    for (const u of data.users.filter(u => changed('users',u))) {
      await client.query('INSERT INTO usuarios (id,nombre,email,password_hash,localidad,creado_en) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET nombre=EXCLUDED.nombre,email=EXCLUDED.email,password_hash=EXCLUDED.password_hash,localidad=EXCLUDED.localidad',[u.id,u.nombre,u.email,u.passwordHash,u.localidad,u.creadoEn]);
    }
    for (const m of data.materiales.filter(m => changed('materiales',m))) {
      await client.query('INSERT INTO materiales (id,vendedor_id,nombre,categoria,cantidad,localidad,distancia,precio,estado,dibujo,descripcion,foto,activa,vendida,creado_en,vendida_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) ON CONFLICT (id) DO UPDATE SET activa=EXCLUDED.activa,vendida=EXCLUDED.vendida,vendida_en=EXCLUDED.vendida_en,nombre=EXCLUDED.nombre,categoria=EXCLUDED.categoria,cantidad=EXCLUDED.cantidad,localidad=EXCLUDED.localidad,precio=EXCLUDED.precio,estado=EXCLUDED.estado,descripcion=EXCLUDED.descripcion,foto=EXCLUDED.foto',[m.id,m.vendedorId,m.nombre,m.categoria,m.cantidad,m.localidad,m.distancia,m.precio,m.estado,m.dibujo,m.descripcion,m.foto||'',m.activa!==false,!!m.vendida,m.creadoEn,m.vendidaEn||null]);
    }
    for (const o of data.ofertas.filter(o => changed('ofertas',o))) {
      await client.query('INSERT INTO ofertas (id,material_id,vendedor_id,comprador_id,monto,estado,creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO UPDATE SET estado=EXCLUDED.estado',[o.id,o.materialId,o.vendedorId,o.compradorId,o.monto,o.estado,o.creadoEn]);
    }
    const materialIds = new Set(data.materiales.map(m => m.id));
    for (const c of data.chats.filter(c => changed('chats',c))) {
      await client.query('INSERT INTO chats (id,material_id,referencia,material_nombre,creado_en) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',[c.id,materialIds.has(c.materialId)?c.materialId:null,c.materialId,c.materialNombre,c.creadoEn]);
      for (const id of c.participantes) await client.query('INSERT INTO participantes VALUES ($1,$2) ON CONFLICT DO NOTHING',[c.id,id]);
      for (const m of c.mensajes) await client.query('INSERT INTO mensajes VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',[m.id,c.id,m.autorId,m.texto,m.creadoEn]);
    }
    // Only remove material IDs explicitly removed by the application.
    for (const m of original.materiales) if (!materialIds.has(m.id)) {
      await client.query('DELETE FROM materiales WHERE id=$1 AND vendedor_id=$2',[m.id,m.vendedorId]);
    }
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
module.exports = {readDatabase,writeDatabase};
