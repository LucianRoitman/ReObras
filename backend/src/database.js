const fs = require("node:fs");
const path = require("node:path");

const dataDirectory = path.join(__dirname, "..", "data");
const databasePath = path.join(dataDirectory, "reobras.json");
const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redisKey = "reobras:database:v1";
const saveScript = `
local current = redis.call('GET', KEYS[1])
local revision = 0
if current then
  local decoded = cjson.decode(current)
  revision = tonumber(decoded._revision) or 0
end
if revision ~= tonumber(ARGV[1]) then return 0 end
local data = cjson.decode(ARGV[2])
redis.call('SET', KEYS[1], cjson.encode({_revision = revision + 1, _data = data}))
return 1
`;

function attachRevision(data, revision) {
  Object.defineProperty(data, "_dbRevision", { value: revision, writable: true, configurable: true });
  return data;
}

function readLocalDatabase() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  if (!fs.existsSync(databasePath)) {
    fs.writeFileSync(databasePath, JSON.stringify({ users: [], chats: [], materiales: [], ofertas: [] }, null, 2));
  }
  try {
    return JSON.parse(fs.readFileSync(databasePath, "utf8"));
  } catch {
    throw new Error("No se pudo leer backend/data/reobras.json. Revisá que sea JSON válido.");
  }
}

async function redisCommand(...command) {
  const response = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error("No se pudo acceder a la base de datos de ReObras.");
  return result.result;
}

async function readDatabase() {
  if (redisUrl && redisToken) {
    const saved = await redisCommand("GET", redisKey);
    if (!saved) return attachRevision({ users: [], chats: [], materiales: [], ofertas: [] }, 0);
    try {
      const decoded = JSON.parse(saved);
      if (decoded && decoded._data && Number.isInteger(decoded._revision)) {
        return attachRevision(decoded._data, decoded._revision);
      }
      return attachRevision(decoded, 0);
    } catch {
      throw new Error("Los datos guardados en la base de datos no tienen un formato válido.");
    }
  }
  if (process.env.VERCEL) throw new Error("Falta conectar la base de datos persistente de Vercel.");
  return readLocalDatabase();
}

async function writeDatabase(data) {
  if (redisUrl && redisToken) {
    const revision = Number(data._dbRevision || 0);
    const saved = await redisCommand("EVAL", saveScript, "1", redisKey, String(revision), JSON.stringify(data));
    if (Number(saved) !== 1) {
      const error = new Error("Los datos cambiaron al mismo tiempo. Volvé a intentar la acción.");
      error.statusCode = 409;
      throw error;
    }
    return;
  }
  if (process.env.VERCEL) throw new Error("Falta conectar la base de datos persistente de Vercel.");
  fs.mkdirSync(dataDirectory, { recursive: true });
  const temporaryPath = `${databasePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2));
  fs.renameSync(temporaryPath, databasePath);
}

module.exports = process.env.DATABASE_URL
  ? require("./postgres")
  : { readDatabase, writeDatabase };
