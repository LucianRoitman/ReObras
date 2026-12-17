CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  localidad TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS materiales (
  id UUID PRIMARY KEY,
  vendedor_id UUID NOT NULL REFERENCES usuarios(id),
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL,
  cantidad TEXT NOT NULL,
  localidad TEXT NOT NULL,
  distancia TEXT NOT NULL,
  precio NUMERIC(16,2) NOT NULL CHECK (precio > 0),
  estado TEXT NOT NULL,
  dibujo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  foto TEXT NOT NULL DEFAULT '',
  activa BOOLEAN NOT NULL DEFAULT true,
  vendida BOOLEAN NOT NULL DEFAULT false,
  creado_en TIMESTAMPTZ NOT NULL,
  vendida_en TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS ofertas (
  id UUID PRIMARY KEY,
  material_id UUID NOT NULL REFERENCES materiales(id) ON DELETE CASCADE,
  vendedor_id UUID NOT NULL REFERENCES usuarios(id),
  comprador_id UUID NOT NULL REFERENCES usuarios(id),
  monto NUMERIC(16,2) NOT NULL CHECK (monto > 0),
  estado TEXT NOT NULL CHECK (estado IN ('Pendiente','Aceptada','Rechazada')),
  creado_en TIMESTAMPTZ NOT NULL,
  CHECK (comprador_id <> vendedor_id)
);
CREATE TABLE IF NOT EXISTS chats (
  id UUID PRIMARY KEY,
  material_id UUID REFERENCES materiales(id) ON DELETE SET NULL,
  referencia TEXT NOT NULL,
  material_nombre TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS participantes (
  chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id),
  PRIMARY KEY (chat_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS mensajes (
  id UUID PRIMARY KEY,
  chat_id UUID NOT NULL,
  autor_id UUID NOT NULL,
  texto TEXT NOT NULL CHECK (length(texto) BETWEEN 1 AND 2000),
  creado_en TIMESTAMPTZ NOT NULL,
  FOREIGN KEY (chat_id, autor_id) REFERENCES participantes(chat_id, usuario_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS materiales_vendedor_idx ON materiales(vendedor_id);
CREATE INDEX IF NOT EXISTS ofertas_material_idx ON ofertas(material_id);
CREATE INDEX IF NOT EXISTS mensajes_chat_idx ON mensajes(chat_id, creado_en);
CREATE TABLE IF NOT EXISTS control_datos (
  id INTEGER PRIMARY KEY CHECK (id = 1), revision BIGINT NOT NULL DEFAULT 0
);
INSERT INTO control_datos(id) VALUES (1) ON CONFLICT DO NOTHING;
