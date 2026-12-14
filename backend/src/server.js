require("dotenv").config();
const crypto = require("node:crypto");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { readDatabase, writeDatabase } = require("./database");

const app = express();
const port = Number(process.env.PORT) || 3001;
if (process.env.VERCEL && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error("Configurá JWT_SECRET con al menos 32 caracteres en Vercel.");
}
const jwtSecret = process.env.JWT_SECRET || "solo-desarrollo-reobras-cambiar-antes-de-publicar";

const frontendOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || frontendOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
}));
app.use(express.json({ limit: "700kb" }));

function crearToken(usuario) {
  return jwt.sign({ sub: usuario.id, email: usuario.email }, jwtSecret, { expiresIn: "7d" });
}

async function autenticar(req, res, next) {
  const encabezado = req.headers.authorization || "";
  const token = encabezado.startsWith("Bearer ") ? encabezado.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Iniciá sesión para continuar." });
  let contenido;
  try {
    contenido = jwt.verify(token, jwtSecret);
  } catch {
    return res.status(401).json({ error: "La sesión venció. Volvé a iniciar sesión." });
  }
  const db = await readDatabase();
  const usuario = db.users.find((item) => item.id === contenido.sub);
  if (!usuario) return res.status(401).json({ error: "La cuenta ya no existe." });
  req.usuario = usuario;
  next();
}

function datosPublicos(usuario) {
  return { id: usuario.id, nombre: usuario.nombre, email: usuario.email, localidad: usuario.localidad };
}

app.get("/api/health", (_req, res) => res.json({ estado: "ok", servicio: "ReObras API" }));

app.post("/api/auth/register", async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const localidad = String(req.body?.localidad || "Sin especificar").trim() || "Sin especificar";
  if (nombre.length < 2 || nombre.length > 80) return res.status(400).json({ error: "Ingresá un nombre de entre 2 y 80 caracteres." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Ingresá un correo válido." });
  if (password.length < 8) return res.status(400).json({ error: "La contraseña debe tener al menos 8 caracteres." });

  const db = await readDatabase();
  if (db.users.some((usuario) => usuario.email === email)) return res.status(409).json({ error: "Ya existe una cuenta con ese correo." });
  const usuario = { id: crypto.randomUUID(), nombre, email, localidad, passwordHash: await bcrypt.hash(password, 10), creadoEn: new Date().toISOString() };
  db.users.push(usuario);
  await writeDatabase(db);
  return res.status(201).json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
});

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const db = await readDatabase();
  const usuario = db.users.find((item) => item.email === email);
  if (!usuario || !(await bcrypt.compare(password, usuario.passwordHash))) return res.status(401).json({ error: "El correo o la contraseña no coinciden." });
  return res.json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
});

app.get("/api/auth/me", autenticar, (req, res) => res.json({ usuario: datosPublicos(req.usuario) }));

app.get("/api/materiales", async (_req, res) => {
  const db = await readDatabase();
  const materiales = (db.materiales || [])
    .filter((material) => material.activa !== false)
    .map((material) => {
      const usuario = db.users.find((item) => item.id === material.vendedorId);
      return {
        ...material,
        vendedor: usuario ? { id: usuario.id, nombre: usuario.nombre, localidad: usuario.localidad } : null,
      };
    });
  res.json({ materiales });
});

app.post("/api/materiales", autenticar, async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  const categoria = String(req.body?.categoria || "").trim();
  const cantidad = String(req.body?.cantidad || "").trim();
  const localidad = String(req.body?.localidad || "").trim();
  const estado = String(req.body?.estado || "").trim();
  const descripcion = String(req.body?.descripcion || "").trim();
  const precio = Number(req.body?.precio);
  const foto = String(req.body?.foto || "");
  if (nombre.length < 3 || nombre.length > 100) return res.status(400).json({ error: "El nombre debe tener entre 3 y 100 caracteres." });
  if (!["Ladrillos", "Pintura", "Metal"].includes(categoria)) return res.status(400).json({ error: "Elegí una categoría válida." });
  if (!cantidad || cantidad.length > 100) return res.status(400).json({ error: "Ingresá una cantidad de hasta 100 caracteres." });
  if (!["Tigre", "Escobar", "Pilar"].includes(localidad)) return res.status(400).json({ error: "Elegí Tigre, Escobar o Pilar como localidad." });
  if (!["Sin uso", "Muy buen estado", "Buen estado"].includes(estado)) return res.status(400).json({ error: "Elegí un estado válido." });
  if (!Number.isFinite(precio) || precio <= 0 || precio > 1000000000000) return res.status(400).json({ error: "Ingresá un precio válido mayor a cero." });
  if (descripcion.length > 1000) return res.status(400).json({ error: "La descripción no puede superar los 1000 caracteres." });
  if (foto && (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(foto) || foto.length > 560000)) return res.status(400).json({ error: "La foto debe ser JPG, PNG o WebP y pesar menos de 400 KB." });

  const material = {
    id: crypto.randomUUID(),
    vendedorId: req.usuario.id,
    nombre,
    categoria,
    cantidad,
    localidad,
    distancia: "0 km",
    precio,
    estado,
    dibujo: categoria === "Pintura" ? "pintura" : categoria === "Ladrillos" ? "ladrillos" : "metal",
    descripcion: descripcion || "Material sobrante publicado en ReObras.",
    foto,
    activa: true,
    creadoEn: new Date().toISOString(),
  };
  const db = await readDatabase();
  db.materiales ||= [];
  db.materiales.unshift(material);
  await writeDatabase(db);
  res.status(201).json({ material });
});

app.get("/api/mis-publicaciones", autenticar, async (req, res) => {
  const db = await readDatabase();
  const materiales = (db.materiales || []).filter((material) => material.vendedorId === req.usuario.id);
  res.json({ materiales });
});

app.patch("/api/materiales/:materialId", autenticar, async (req, res) => {
  const db = await readDatabase();
  const material = (db.materiales || []).find((item) => item.id === req.params.materialId && item.vendedorId === req.usuario.id);
  if (!material) return res.status(404).json({ error: "No encontramos esa publicación en tu cuenta." });
  if (typeof req.body?.activa !== "boolean") return res.status(400).json({ error: "Indicá si la publicación queda activa o pausada." });
  if (material.vendida && req.body.activa) return res.status(409).json({ error: "Una publicación vendida no se puede volver a activar." });
  material.activa = req.body.activa;
  await writeDatabase(db);
  res.json({ material });
});

app.delete("/api/materiales/:materialId", autenticar, async (req, res) => {
  const db = await readDatabase();
  const indice = (db.materiales || []).findIndex((item) => item.id === req.params.materialId && item.vendedorId === req.usuario.id);
  if (indice < 0) return res.status(404).json({ error: "No encontramos esa publicación en tu cuenta." });
  db.materiales.splice(indice, 1);
  db.ofertas = (db.ofertas || []).filter((oferta) => oferta.materialId !== req.params.materialId);
  await writeDatabase(db);
  res.json({ eliminado: true, materialId: req.params.materialId });
});

app.post("/api/materiales/:materialId/ofertas", autenticar, async (req, res) => {
  const monto = Number(req.body?.monto);
  if (!Number.isFinite(monto) || monto <= 0 || monto > 1000000000000) return res.status(400).json({ error: "Ingresá un monto válido para tu oferta." });
  const db = await readDatabase();
  const material = (db.materiales || []).find((item) => item.id === req.params.materialId && item.activa !== false);
  if (!material) return res.status(404).json({ error: "Este lote es ilustrativo o ya no está disponible. Solo se puede ofertar por publicaciones activas de una cuenta." });
  if (material.vendedorId === req.usuario.id) return res.status(400).json({ error: "No podés ofertar por tu propia publicación." });
  db.ofertas ||= [];
  const oferta = {
    id: crypto.randomUUID(),
    materialId: material.id,
    materialNombre: material.nombre,
    vendedorId: material.vendedorId,
    compradorId: req.usuario.id,
    comprador: req.usuario.nombre,
    monto,
    estado: "Pendiente",
    creadoEn: new Date().toISOString(),
  };
  db.ofertas.unshift(oferta);
  await writeDatabase(db);
  res.status(201).json({ oferta });
});

app.get("/api/ofertas-recibidas", autenticar, async (req, res) => {
  const db = await readDatabase();
  const ofertas = (db.ofertas || []).filter((oferta) => oferta.vendedorId === req.usuario.id);
  res.json({ ofertas });
});

app.patch("/api/ofertas/:ofertaId", autenticar, async (req, res) => {
  const estado = String(req.body?.estado || "");
  if (!["Aceptada", "Rechazada"].includes(estado)) return res.status(400).json({ error: "Elegí aceptar o rechazar la oferta." });
  const db = await readDatabase();
  const oferta = (db.ofertas || []).find((item) => item.id === req.params.ofertaId && item.vendedorId === req.usuario.id);
  if (!oferta) return res.status(404).json({ error: "No encontramos esa oferta para tus publicaciones." });
  if (oferta.estado !== "Pendiente") return res.status(409).json({ error: "Esta oferta ya tiene una respuesta." });
  const material = (db.materiales || []).find((item) => item.id === oferta.materialId && item.vendedorId === req.usuario.id);
  if (!material || (estado === "Aceptada" && (material.vendida || material.activa === false))) return res.status(409).json({ error: "Este lote ya no está disponible." });
  oferta.estado = estado;
  if (estado === "Aceptada") {
    material.activa = false;
    material.vendida = true;
    material.vendidaEn = new Date().toISOString();
    db.ofertas = db.ofertas.map((otra) =>
      otra.materialId === material.id && otra.id !== oferta.id && otra.estado === "Pendiente"
        ? { ...otra, estado: "Rechazada" }
        : otra,
    );
  }
  await writeDatabase(db);
  res.json({ oferta, material });
});

app.get("/api/chats", autenticar, async (req, res) => {
  const db = await readDatabase();
  const chats = db.chats
    .filter((chat) => chat.participantes.includes(req.usuario.id))
    .map((chat) => {
      const otroId = chat.participantes.find((id) => id !== req.usuario.id);
      const otro = db.users.find((usuario) => usuario.id === otroId);
      const ultimoMensaje = chat.mensajes.at(-1) || null;
      return { id: chat.id, materialId: chat.materialId, materialNombre: chat.materialNombre, participante: otro ? datosPublicos(otro) : null, ultimoMensaje };
    });
  res.json({ chats });
});

app.post("/api/chats", autenticar, async (req, res) => {
  const destinatarioId = String(req.body?.destinatarioId || "").trim();
  const destinatarioEmail = String(req.body?.destinatarioEmail || "").trim().toLowerCase();
  const materialNombre = String(req.body?.materialNombre || "").trim();
  const db = await readDatabase();

  if (!materialNombre || materialNombre.length > 100) {
    return res.status(400).json({ error: "Ingresá el nombre del material o tema (hasta 100 caracteres)." });
  }

  const destinatario = destinatarioEmail
    ? db.users.find((usuario) => usuario.email === destinatarioEmail)
    : db.users.find((usuario) => usuario.id === destinatarioId);
  if (!destinatario) return res.status(404).json({ error: "No encontramos una cuenta con ese correo." });
  if (destinatario.id === req.usuario.id) {
    return res.status(400).json({ error: `El correo ingresado coincide con la cuenta activa (${req.usuario.email}). Revisá el correo con el que iniciaste sesión.` });
  }

  const materialId = String(req.body?.materialId || `consulta:${materialNombre.toLowerCase()}`);
  let chat = db.chats.find((item) =>
    item.materialId === materialId &&
    item.participantes.includes(req.usuario.id) &&
    item.participantes.includes(destinatario.id),
  );
  if (!chat) {
    chat = {
      id: crypto.randomUUID(),
      participantes: [req.usuario.id, destinatario.id],
      materialId,
      materialNombre,
      creadoEn: new Date().toISOString(),
      mensajes: [],
    };
    db.chats.push(chat);
    await writeDatabase(db);
  }
  res.status(201).json({
    chat: { id: chat.id, materialId: chat.materialId, materialNombre: chat.materialNombre },
  });
});
app.get("/api/chats/:chatId/messages", autenticar, async (req, res) => {
  const db = await readDatabase();
  const chat = db.chats.find((item) => item.id === req.params.chatId && item.participantes.includes(req.usuario.id));
  if (!chat) return res.status(404).json({ error: "No encontramos esa conversación." });
  res.json({ mensajes: chat.mensajes });
});

app.post("/api/chats/:chatId/messages", autenticar, async (req, res) => {
  const texto = String(req.body?.texto || "").trim();
  if (!texto || texto.length > 2000) return res.status(400).json({ error: "El mensaje debe tener entre 1 y 2000 caracteres." });
  const db = await readDatabase();
  const chat = db.chats.find((item) => item.id === req.params.chatId && item.participantes.includes(req.usuario.id));
  if (!chat) return res.status(404).json({ error: "No encontramos esa conversación." });
  const mensaje = { id: crypto.randomUUID(), autorId: req.usuario.id, texto, creadoEn: new Date().toISOString() };
  chat.mensajes.push(mensaje);
  await writeDatabase(db);
  res.status(201).json({ mensaje });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : "Ocurrió un error en el servidor." });
});

if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`ReObras API escuchando en http://localhost:${port}`));
}

module.exports = app;
