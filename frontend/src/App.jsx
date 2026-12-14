import { useEffect, useMemo, useRef, useState } from "react";
import AuthScreen from "./AuthScreen.jsx";
import { apiUrl } from "./api.js";
import "./App.css";

const materialesBase = [
  {
    id: 1,
    nombre: "Ladrillos cerámicos",
    categoria: "Ladrillos",
    cantidad: "180 unidades · lote completo",
    localidad: "Escobar",
    distancia: "8 km",
    precio: 12000,
    estado: "Muy buen estado",
    dibujo: "ladrillos",
    descripcion:
      "Ladrillos cerámicos sobrantes de una obra, apilados y listos para retirar.",
    activa: true,
  },
  {
    id: 2,
    nombre: "Pintura látex interior",
    categoria: "Pintura",
    cantidad: "20 litros · envase cerrado",
    localidad: "Tigre",
    distancia: "12 km",
    precio: 28000,
    estado: "Sin uso",
    dibujo: "pintura",
    descripcion:
      "Pintura látex para interior. El envase está cerrado y se conserva en un lugar seco.",
    activa: true,
  },
  {
    id: 3,
    nombre: "Perfiles metálicos C",
    categoria: "Metal",
    cantidad: "12 unidades · 6 metros",
    localidad: "Pilar",
    distancia: "18 km",
    precio: 45000,
    estado: "Buen estado",
    dibujo: "metal",
    descripcion:
      "Perfiles metálicos recuperados de una obra. Se venden juntos como un solo lote.",
    activa: true,
  },
];
const categorias = ["Todos", "Ladrillos", "Pintura", "Metal"];
const localidades = ["Todas las localidades", "Tigre", "Escobar", "Pilar"];
const pesos = (valor) => "$" + Number(valor).toLocaleString("es-AR");

function IconoBuscar() {
  return (
    <svg
      className="search-icon"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  );
}
function IlustracionMaterial({ tipo }) {
  if (tipo === "ladrillos")
    return (
      <div className="material-illustration bricks-illustration">
        <div className="brick-row">
          <span />
          <span />
          <span />
        </div>
        <div className="brick-row">
          <span />
          <span />
          <span />
        </div>
        <div className="brick-row brick-row-short">
          <span />
          <span />
        </div>
      </div>
    );
  if (tipo === "pintura")
    return (
      <div className="material-illustration paint-illustration">
        <div className="paint-can">
          <span>LÁTEX</span>
        </div>
      </div>
    );
  return (
    <div className="material-illustration metal-illustration">
      <div className="metal-bars">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function VisualMaterial({ tipo, foto }) {
  if (foto) {
    return (
      <div className="material-illustration material-photo">
        <img src={foto} alt="Foto del material" />
      </div>
    );
  }
  return <IlustracionMaterial tipo={tipo} />;
}

function leerFotoComoDataUrl(archivo) {
  return new Promise((resolve) => {
    if (!archivo) return resolve("");
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => resolve("");
    lector.readAsDataURL(archivo);
  });
}

function ChatScreen({ onVolver, userId, onRequiereAcceso }) {
  const token = localStorage.getItem("reobras-token");
  const [chatActivo, setChatActivo] = useState(null);
  const [busquedaChat, setBusquedaChat] = useState("");
  const [borrador, setBorrador] = useState("");
  const [conversaciones, setConversaciones] = useState([]);
  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [correoSesion, setCorreoSesion] = useState("");
  const [nuevoChatAbierto, setNuevoChatAbierto] = useState(false);
  const [correoDestinatario, setCorreoDestinatario] = useState("");
  const [materialNombre, setMaterialNombre] = useState("");
  const [creandoChat, setCreandoChat] = useState(false);
  const mensajesRef = useRef(null);

  async function pedirApi(ruta, opciones = {}) {
    const respuesta = await fetch(apiUrl(ruta), {
      ...opciones,
      headers: {
        ...(opciones.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    let resultado = {};
    try {
      resultado = await respuesta.json();
    } catch {}
    if (respuesta.status === 401) {
      onRequiereAcceso();
      throw new Error("Tu sesión venció. Iniciá sesión otra vez.");
    }
    if (!respuesta.ok) {
      throw new Error(resultado.error || "No se pudo completar la solicitud.");
    }
    return resultado;
  }

  async function cargarConversaciones(idPreferido) {
    const resultado = await pedirApi("/api/chats");
    setConversaciones(resultado.chats || []);
    const idSiguiente = idPreferido || chatActivo;
    if (idSiguiente && resultado.chats.some((chat) => chat.id === idSiguiente)) {
      setChatActivo(idSiguiente);
    } else if (resultado.chats.length) {
      setChatActivo(resultado.chats[0].id);
    } else {
      setChatActivo(null);
    }
  }

  useEffect(() => {
    let vigente = true;
    if (!token) {
      onRequiereAcceso();
      return () => {
        vigente = false;
      };
    }
    async function iniciar() {
      try {
        const sesion = await pedirApi("/api/auth/me");
        if (vigente) setCorreoSesion(sesion.usuario?.email || "");
        await cargarConversaciones();
      } catch (errorApi) {
        if (vigente) setError(errorApi.message);
      } finally {
        if (vigente) setCargando(false);
      }
    }
    iniciar();
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!chatActivo) {
      setMensajes([]);
      return undefined;
    }
    let vigente = true;
    async function actualizarMensajes() {
      try {
        const resultado = await pedirApi(`/api/chats/${chatActivo}/messages`);
        if (vigente) {
          setMensajes(resultado.mensajes || []);
          setError("");
        }
      } catch (errorApi) {
        if (vigente) setError(errorApi.message);
      }
    }
    actualizarMensajes();
    const intervalo = window.setInterval(actualizarMensajes, 4000);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
    };
  }, [chatActivo]);

  useEffect(() => {
    let vigente = true;
    const intervalo = window.setInterval(async () => {
      try {
        const resultado = await pedirApi("/api/chats");
        if (!vigente) return;
        const lista = resultado.chats || [];
        setConversaciones(lista);
        if (!chatActivo && lista.length) setChatActivo(lista[0].id);
      } catch (errorApi) {
        if (vigente) setError(errorApi.message);
      }
    }, 8000);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
    };
  }, [chatActivo]);
  useEffect(() => {
    if (mensajesRef.current) {
      mensajesRef.current.scrollTop = mensajesRef.current.scrollHeight;
    }
  }, [mensajes]);

  const chatsFiltrados = conversaciones.filter((chat) => {
    const texto = busquedaChat.trim().toLowerCase();
    return (
      (chat.participante?.nombre || "").toLowerCase().includes(texto) ||
      (chat.participante?.email || "").toLowerCase().includes(texto) ||
      (chat.materialNombre || "").toLowerCase().includes(texto)
    );
  });
  const chatSeleccionado = conversaciones.find((chat) => chat.id === chatActivo);

  function iniciales(nombre) {
    return (nombre || "R")
      .split(" ")
      .map((parte) => parte[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function horaMensaje(fecha) {
    if (!fecha) return "";
    return new Date(fecha).toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function crearConversacion(event) {
    event.preventDefault();
    setError("");
    setCreandoChat(true);
    try {
      const resultado = await pedirApi("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinatarioEmail: correoDestinatario,
          materialNombre,
        }),
      });
      setCorreoDestinatario("");
      setMaterialNombre("");
      setNuevoChatAbierto(false);
      await cargarConversaciones(resultado.chat.id);
    } catch (errorApi) {
      setError(errorApi.message);
    } finally {
      setCreandoChat(false);
    }
  }

  async function enviarMensaje(event) {
    event.preventDefault();
    const texto = borrador.trim();
    if (!texto || !chatActivo) return;
    setEnviando(true);
    setError("");
    try {
      const resultado = await pedirApi(`/api/chats/${chatActivo}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto }),
      });
      setBorrador("");
      setMensajes((actuales) => [...actuales, resultado.mensaje]);
      await cargarConversaciones(chatActivo);
    } catch (errorApi) {
      setError(errorApi.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="chat-screen">
      <div className="chat-page-heading">
        <div>
          <p className="eyebrow">Conversaciones de ReObras</p>
          <h1>Chats</h1>
          <p>Coordiná dudas y retiros directamente con la otra persona.</p>
        </div>
      </div>
      {error && <p className="chat-error" role="alert">{error}</p>}
      <div className="chat-window">
        <aside className="chat-sidebar">
          <div className="chat-sidebar-heading">
            <h2>Mensajes</h2>
            <span>{conversaciones.length}</span>
            <button
              className="chat-new-button"
              type="button"
              onClick={() => {
                setNuevoChatAbierto(!nuevoChatAbierto);
                setError("");
              }}
            >
              {nuevoChatAbierto ? "Cancelar" : "+ Nuevo"}
            </button>
          </div>
          {nuevoChatAbierto && (
            <form className="chat-new-form" onSubmit={crearConversacion}>
              <label>
                Correo de la otra cuenta
                <input
                  type="email"
                  placeholder="persona@correo.com"
                  value={correoDestinatario}
                  onChange={(event) => setCorreoDestinatario(event.target.value)}
                  required
                />
              </label>
              {correoSesion && (
                <p className="chat-session-email">Sesión activa: {correoSesion}</p>
              )}
              <label>
                Material o tema
                <input
                  type="text"
                  placeholder="Ej.: Ladrillos cerámicos"
                  value={materialNombre}
                  onChange={(event) => setMaterialNombre(event.target.value)}
                  maxLength={100}
                  required
                />
              </label>
              <button type="submit" disabled={creandoChat}>
                {creandoChat ? "Abriendo..." : "Abrir conversación"}
              </button>
            </form>
          )}
          <label className="chat-search">
            <IconoBuscar />
            <input
              type="search"
              placeholder="Buscar conversación"
              value={busquedaChat}
              onChange={(event) => setBusquedaChat(event.target.value)}
            />
          </label>
          <div className="chat-list">
            {cargando ? (
              <p className="chat-list-message">Cargando conversaciones...</p>
            ) : chatsFiltrados.length ? (
              chatsFiltrados.map((chat) => {
                const nombre = chat.participante?.nombre || chat.participante?.email || "Usuario";
                return (
                  <button
                    className={chat.id === chatActivo ? "chat-contact active" : "chat-contact"}
                    key={chat.id}
                    type="button"
                    onClick={() => setChatActivo(chat.id)}
                  >
                    <span className="chat-avatar">{iniciales(nombre)}</span>
                    <span className="chat-contact-copy">
                      <strong>{nombre}</strong>
                      <small>{chat.materialNombre}</small>
                      <span>{chat.ultimoMensaje?.texto || "Conversación nueva"}</span>
                    </span>
                    <time>{horaMensaje(chat.ultimoMensaje?.creadoEn)}</time>
                  </button>
                );
              })
            ) : (
              <p className="chat-list-message">Todavía no tenés conversaciones.</p>
            )}
          </div>
        </aside>

        {chatSeleccionado ? (
          <section className="chat-conversation">
            <header className="chat-conversation-header">
              <span className="chat-avatar">
                {iniciales(chatSeleccionado.participante?.nombre || chatSeleccionado.participante?.email)}
              </span>
              <div>
                <strong>{chatSeleccionado.participante?.nombre || chatSeleccionado.participante?.email}</strong>
                <small>Consulta por: {chatSeleccionado.materialNombre}</small>
              </div>
              <span className="chat-online">En ReObras</span>
            </header>
            <div className="chat-messages" ref={mensajesRef}>
              <p className="chat-date">Mensajes de esta conversación</p>
              {mensajes.map((mensaje) => (
                <div
                  className={mensaje.autorId === userId ? "chat-message mine" : "chat-message"}
                  key={mensaje.id}
                >
                  <p>{mensaje.texto}</p>
                  <time>{horaMensaje(mensaje.creadoEn)}</time>
                </div>
              ))}
              {!mensajes.length && <p className="chat-list-message">Escribí el primer mensaje para iniciar.</p>}
            </div>
            <form className="chat-compose" onSubmit={enviarMensaje}>
              <input
                aria-label="Escribir mensaje"
                placeholder="Escribí un mensaje..."
                value={borrador}
                onChange={(event) => setBorrador(event.target.value)}
                maxLength={2000}
              />
              <button type="submit" disabled={!borrador.trim() || enviando}>
                {enviando ? "Enviando..." : <>Enviar <span aria-hidden="true">➤</span></>}
              </button>
            </form>
          </section>
        ) : (
          <div className="chat-empty">
            {cargando
              ? "Cargando..."
              : "Elegí una conversación o iniciá una nueva para coordinar un lote."}
          </div>
        )}
      </div>
      <p className="chat-demo-note">
        Los mensajes se guardan en ReObras y se actualizan automáticamente cada 4 segundos.
      </p>
    </section>
  );
}
function App() {
  const perfilInicial = {
    nombre: "Luciano Roitman",
    localidad: "Tigre",
    tipo: "Comprador y oferente",
  };
  const [perfil, setPerfil] = useState(() => {
    try {
      const guardado = localStorage.getItem("reobras-perfil");
      return guardado ? JSON.parse(guardado) : perfilInicial;
    } catch {
      return perfilInicial;
    }
  });
  const [perfilForm, setPerfilForm] = useState(perfil);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [perfilEditando, setPerfilEditando] = useState(false);
  const [contrasenaVisible, setContrasenaVisible] = useState(false);

  const [categoriaActiva, setCategoriaActiva] = useState("Todos");
  const [localidad, setLocalidad] = useState("Todas las localidades");
  const [busqueda, setBusqueda] = useState("");
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [oferta, setOferta] = useState("");
  const [publicacionAbierta, setPublicacionAbierta] = useState(false);
  const [panelVendedorAbierto, setPanelVendedorAbierto] = useState(false);
  const [chatAbierto, setChatAbierto] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState(false);
  const [listaMateriales, setListaMateriales] = useState(materialesBase);
  const [misPublicaciones, setMisPublicaciones] = useState([]);
  const [ofertas, setOfertas] = useState([]);
  const [cargandoPanel, setCargandoPanel] = useState(false);
  const [guardandoOferta, setGuardandoOferta] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");
  const [publicacionParaEliminar, setPublicacionParaEliminar] = useState(null);
  useEffect(() => {
    const token = localStorage.getItem("reobras-token");
    if (!token) return;
    fetch(apiUrl("/api/auth/me"), { headers: { Authorization: `Bearer ${token}` } })
      .then(async (respuesta) => {
        if (!respuesta.ok) return;
        const resultado = await respuesta.json();
        setPerfil((actual) => ({ ...actual, ...resultado.usuario }));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    let vigente = true;
    async function cargarMateriales() {
      try {
        const respuesta = await fetch(apiUrl("/api/materiales"));
        if (!respuesta.ok) return;
        const resultado = await respuesta.json();
        if (vigente) setListaMateriales([...(resultado.materiales || []), ...materialesBase]);
      } catch {}
    }
    cargarMateriales();
    const intervalo = window.setInterval(cargarMateriales, 15000);
    return () => { vigente = false; window.clearInterval(intervalo); };
  }, []);
  useEffect(() => {
    if (!panelVendedorAbierto) return undefined;
    const token = localStorage.getItem("reobras-token");
    if (!token) {
      setPanelVendedorAbierto(false);
      setAuthMode("login");
      return undefined;
    }
    let vigente = true;
    async function cargarPanel(mostrarCarga = false) {
      if (mostrarCarga) setCargandoPanel(true);
      try {
        const [respuestaMateriales, respuestaOfertas] = await Promise.all([
          fetch(apiUrl("/api/mis-publicaciones"), { headers: { Authorization: `Bearer ${token}` } }),
          fetch(apiUrl("/api/ofertas-recibidas"), { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        const resultadoMateriales = await respuestaMateriales.json();
        const resultadoOfertas = await respuestaOfertas.json();
        if (!respuestaMateriales.ok) throw new Error(resultadoMateriales.error || "No se pudieron cargar tus publicaciones.");
        if (!respuestaOfertas.ok) throw new Error(resultadoOfertas.error || "No se pudieron cargar tus ofertas.");
        if (vigente) {
          setMisPublicaciones(resultadoMateriales.materiales || []);
          setOfertas(resultadoOfertas.ofertas || []);
        }
      } catch (errorApi) {
        if (vigente) setErrorAccion(errorApi.message || "No se pudo cargar el panel del oferente.");
      } finally {
        if (vigente && mostrarCarga) setCargandoPanel(false);
      }
    }
    cargarPanel(true);
    const intervalo = window.setInterval(() => cargarPanel(), 8000);
    return () => { vigente = false; window.clearInterval(intervalo); };
  }, [panelVendedorAbierto]);
  const materialesFiltrados = useMemo(
    () =>
      listaMateriales.filter((m) => {
        const texto = busqueda.trim().toLowerCase();
        return (
          m.activa !== false &&
          (categoriaActiva === "Todos" || m.categoria === categoriaActiva) &&
          (localidad === "Todas las localidades" ||
            m.localidad === localidad) &&
          (!texto ||
            m.nombre.toLowerCase().includes(texto) ||
            m.categoria.toLowerCase().includes(texto) ||
            m.localidad.toLowerCase().includes(texto))
        );
      }),
    [listaMateriales, categoriaActiva, localidad, busqueda],
  );
  function guardarSesion(usuario, token) {
    localStorage.setItem("reobras-token", token);
    const datosPerfil = {
      ...perfil,
      nombre: usuario.nombre,
      id: usuario.id,
      email: usuario.email,
      localidad: usuario.localidad || "Sin especificar",
      tipo: "Comprador y oferente",
    };
    setPerfil(datosPerfil);
    setPerfilForm(datosPerfil);
    localStorage.setItem("reobras-perfil", JSON.stringify(datosPerfil));
    setAuthMode(null);
  }
  function abrirPerfil() {
    setPanelVendedorAbierto(false);
    setChatAbierto(false);
    setLoteSeleccionado(null);
    setPublicacionAbierta(false);
    setAuthMode(null);
    setPerfilForm(perfil);
    setPerfilAbierto(true);
  }

  function guardarPerfil(event) {
    event.preventDefault();
    setPerfil(perfilForm);
    try {
      localStorage.setItem("reobras-perfil", JSON.stringify(perfilForm));
    } catch {}
    setPerfilAbierto(false);
  }

  function guardarPerfilEnPantalla(event) {
    event.preventDefault();
    setPerfil(perfilForm);
    try {
      localStorage.setItem("reobras-perfil", JSON.stringify(perfilForm));
    } catch {}
    setPerfilEditando(false);
  }

  function volverInicio() {
    setMenuPerfilAbierto(false);
    setPanelVendedorAbierto(false);
    setChatAbierto(false);
    setPerfilAbierto(false);
    setPerfilEditando(false);
    setLoteSeleccionado(null);
    setPublicacionAbierta(false);
    setAuthMode(null);
    setErrorAccion("");
  }
  function abrirPanelVendedor() {
    setMenuPerfilAbierto(false);
    setErrorAccion("");
    setChatAbierto(false);
    setPerfilAbierto(false);
    setPerfilEditando(false);
    setLoteSeleccionado(null);
    setPublicacionAbierta(false);
    setAuthMode(null);
    setPanelVendedorAbierto(true);
  }
  function abrirChats() {
    setMenuPerfilAbierto(false);
    setErrorAccion("");
    setPanelVendedorAbierto(false);
    setPerfilAbierto(false);
    setPerfilEditando(false);
    setLoteSeleccionado(null);
    setPublicacionAbierta(false);
    setAuthMode(null);
    setChatAbierto(true);
  }
  function abrirInicioSesion() {
    setMenuPerfilAbierto(false);
    setChatAbierto(false);
    setPanelVendedorAbierto(false);
    setPerfilAbierto(false);
    setPerfilEditando(false);
    setLoteSeleccionado(null);
    setPublicacionAbierta(false);
    setAuthMode("login");
  }
  function enviarOferta(event) {
    event.preventDefault();
    setErrorAccion("");
    if (!oferta || Number(oferta) <= 0) {
      setErrorAccion("Ingresá un monto válido para tu oferta.");
      return;
    }
    if (!loteSeleccionado?.vendedorId) {
      setErrorAccion("Este lote es ilustrativo. Para ofertar, elegí una publicación real de otro usuario.");
      return;
    }
    const token = localStorage.getItem("reobras-token");
    if (!token) {
      setAuthMode("login");
      return;
    }
    setGuardandoOferta(true);
    fetch(apiUrl(`/api/materiales/${loteSeleccionado.id}/ofertas`), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ monto: Number(oferta) }),
    })
      .then(async (respuesta) => {
        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.error || "No se pudo enviar la oferta.");
        setOferta("");
      })
      .catch((errorApi) => setErrorAccion(errorApi.message))
      .finally(() => setGuardandoOferta(false));
  }
  async function publicarMaterial(event) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const categoria = datos.get("categoria");
    const archivoFoto = datos.get("foto");
    if (archivoFoto?.size > 400 * 1024) {
      setErrorAccion("La foto debe pesar menos de 400 KB. Elegí otra imagen.");
      return;
    }
    const foto = archivoFoto?.size
      ? await leerFotoComoDataUrl(archivoFoto)
      : "";
    const token = localStorage.getItem("reobras-token");
    if (!token) {
      setPublicacionAbierta(false);
      setAuthMode("login");
      return;
    }
    try {
      setErrorAccion("");
      const respuesta = await fetch(apiUrl("/api/materiales"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          nombre: datos.get("nombre"), categoria, cantidad: datos.get("cantidad"),
          localidad: datos.get("localidad"), precio: Number(datos.get("precio")),
          estado: datos.get("estado"), descripcion: datos.get("descripcion"), foto,
        }),
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo publicar el material.");
      setListaMateriales((prev) => [resultado.material, ...prev]);
      setMisPublicaciones((prev) => [resultado.material, ...prev]);
      setPublicacionAbierta(false);
    } catch (errorApi) {
      setErrorAccion(errorApi.message || "No se pudo publicar el material.");
    }
  }
  async function cambiarOferta(id, estado) {
    const token = localStorage.getItem("reobras-token");
    try {
      const respuesta = await fetch(apiUrl(`/api/ofertas/${id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado }),
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo actualizar la oferta.");
      setOfertas((prev) => prev.map((o) => (o.id === id ? resultado.oferta : o)));
      if (estado === "Aceptada") {
        setMisPublicaciones((prev) => prev.map((m) => (m.id === resultado.material.id ? resultado.material : m)));
        setListaMateriales((prev) => prev.filter((m) => m.id !== resultado.material.id));
        setOfertas((prev) => prev.map((o) => o.materialId === resultado.material.id && o.estado === "Pendiente" ? { ...o, estado: "Rechazada" } : o));
      }
    } catch (errorApi) {
      setErrorAccion(errorApi.message || "No se pudo actualizar la oferta.");
    }
  }
  async function cambiarMaterial(material) {
    const token = localStorage.getItem("reobras-token");
    const activa = material.activa === false;
    try {
      const respuesta = await fetch(apiUrl(`/api/materiales/${material.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ activa }),
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo actualizar la publicación.");
      setMisPublicaciones((prev) => prev.map((m) => (m.id === material.id ? resultado.material : m)));
      if (activa) setListaMateriales((prev) => [resultado.material, ...prev.filter((m) => m.id !== material.id)]);
      else setListaMateriales((prev) => prev.filter((m) => m.id !== material.id));
    } catch (errorApi) {
      setErrorAccion(errorApi.message || "No se pudo actualizar la publicación.");
    }
  }
  async function eliminarPublicacion(materialId) {
    const token = localStorage.getItem("reobras-token");
    try {
      const respuesta = await fetch(apiUrl(`/api/materiales/${materialId}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo eliminar la publicación.");
      setMisPublicaciones((prev) => prev.filter((m) => m.id !== materialId));
      setListaMateriales((prev) => prev.filter((m) => m.id !== materialId));
      setOfertas((prev) => prev.filter((o) => o.materialId !== materialId));
      setPublicacionParaEliminar(null);
    } catch (errorApi) {
      setErrorAccion(errorApi.message || "No se pudo eliminar la publicación.");
    }
  }

  return (
    <div className={authMode ? "app auth-app" : "app"}>
      <header className="topbar">
        <div className="topbar-inner">
          <a
            className="brand"
            href="/"
            aria-label="ReObras, inicio"
            onClick={(e) => {
              e.preventDefault();
              volverInicio();
            }}
          >
            <img
              className="brand-logo"
              src="/Logo.svg"
              alt=""
              onError={(e) => {
                e.currentTarget.style.display = "none";
                e.currentTarget.nextElementSibling.style.display = "grid";
              }}
            />
            <span className="brand-fallback" aria-hidden="true">
              R
            </span>
            <span className="brand-name">ReObras</span>
          </a>
          <label className="search-box">
            <IconoBuscar />
            <input
              type="search"
              placeholder="Buscar materiales"
              value={busqueda}
              onFocus={() => {
                if (chatAbierto || panelVendedorAbierto || perfilAbierto || loteSeleccionado || authMode) volverInicio();
              }}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar materiales"
            />
          </label>
          <button
            className="nav-button seller-button"
            type="button"
            onClick={abrirPanelVendedor}
          >
            Panel vendedor
          </button>

          <button
            className="nav-button chat-nav-button"
            type="button"
            onClick={abrirChats}
          >
            Chats
          </button>
          <select
            className="location-select"
            value={localidad}
            onChange={(e) => {
              setLocalidad(e.target.value);
              if (chatAbierto || panelVendedorAbierto || perfilAbierto || loteSeleccionado || authMode) volverInicio();
            }}
            aria-label="Filtrar por localidad"
          >
            {localidades.map((l) => (
              <option key={l} value={l}>
                {l === "Todas las localidades" ? "Tigre · Escobar · Pilar" : l}
              </option>
            ))}
          </select>



          <div className="profile-menu-wrap">
            <button
              className="avatar"
              type="button"
              aria-label="Abrir opciones de cuenta"
              aria-expanded={menuPerfilAbierto}
              onClick={() => setMenuPerfilAbierto(!menuPerfilAbierto)}
            >
              {(perfil?.nombre || "Usuario")
                .split(" ")
                .map((parte) => parte[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </button>
            {menuPerfilAbierto && (
              <div className="profile-menu">
                <button
                  type="button"
                  onClick={() => {
                    setMenuPerfilAbierto(false);
                    abrirPerfil();
                  }}
                >
                  Mi perfil
                </button>
                <button
                  type="button"
                  onClick={() => {
                    abrirInicioSesion();
                  }}
                >
                  Iniciar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className={authMode ? "page-content auth-page-content" : "page-content"}>
        {errorAccion && (
          <p className="action-error" role="alert">
            {errorAccion}
            <button type="button" aria-label="Cerrar mensaje" onClick={() => setErrorAccion("")}>×</button>
          </p>
        )}
        {authMode ? (
          <AuthScreen
            key={authMode}
            initialMode={authMode}
            onVolver={() => setAuthMode(null)}
            onAuthenticated={guardarSesion}
          />
        ) : chatAbierto ? (
          <ChatScreen
            onVolver={volverInicio}
            userId={perfil?.id}
            onRequiereAcceso={() => {
              setChatAbierto(false);
              setAuthMode("login");
            }}
          />
        ) : panelVendedorAbierto ? (
          <section className="seller-dashboard">
            <div className="seller-heading">
              <div>
                <p className="eyebrow">Tu espacio de trabajo</p>
                <h1>Panel del oferente</h1>
                <p>
                  Administrá tus publicaciones y revisá las ofertas recibidas.
                </p>
              </div>
              <button
                className="publish-button"
                type="button"
                onClick={() => setPublicacionAbierta(true)}
              >
                + Publicar material
              </button>
            </div>
            <div className="seller-summary">
              <article>
                <span>Publicaciones</span>
                <strong>{misPublicaciones.length}</strong>
              </article>
              <article>
                <span>Activas</span>
                <strong>
                  {misPublicaciones.filter((m) => m.activa !== false).length}
                </strong>
              </article>
              <article>
                <span>Ofertas pendientes</span>
                <strong>
                  {ofertas.filter((o) => o.estado === "Pendiente").length}
                </strong>
              </article>
            </div>
            <section className="seller-section">
              <div className="section-heading">
                <div>
                  <h2>Ofertas recibidas</h2>
                  <p>
                    Las ofertas enviadas desde el detalle de un lote aparecen
                    acá.
                  </p>
                </div>
              </div>
              {cargandoPanel ? (
                <div className="empty-state"><p>Cargando tus ofertas y publicaciones...</p></div>
              ) : ofertas.length ? (
                <div className="seller-list">
                  {ofertas.map((o) => (
                    <article className="seller-row" key={o.id}>
                      <div>
                        <strong>{o.materialNombre}</strong>
                        <span>
                          {o.comprador} · {pesos(o.monto)}
                        </span>
                      </div>
                      <span
                        className={
                          o.estado === "Pendiente"
                            ? "seller-status pending"
                            : "seller-status"
                        }
                      >
                        {o.estado}
                      </span>
                      <div className="seller-actions">
                        <button
                          disabled={o.estado !== "Pendiente"}
                          onClick={() => cambiarOferta(o.id, "Aceptada")}
                        >
                          Aceptar
                        </button>
                        <button
                          disabled={o.estado !== "Pendiente"}
                          onClick={() => cambiarOferta(o.id, "Rechazada")}
                        >
                          Rechazar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <h3>Todavía no hay ofertas</h3>
                  <p>
                    Cuando alguien oferte por un lote, vas a poder revisarlo
                    acá.
                  </p>
                </div>
              )}
            </section>
            <section className="seller-section">
              <div className="section-heading">
                <div>
                  <h2>Tus publicaciones</h2>
                  <p>Podés pausar o volver a activar cada lote.</p>
                </div>
              </div>
              <div className="seller-list">
                  {misPublicaciones.length ? misPublicaciones.map((m) => (
                  <article className="seller-row" key={m.id}>
                    <div>
                      <strong>{m.nombre}</strong>
                      <span>
                        {m.categoria} · {m.localidad} · {pesos(m.precio)}
                      </span>
                    </div>
                    <span
                      className={
                        m.vendida
                          ? "seller-status sold"
                          : m.activa === false
                          ? "seller-status paused"
                          : "seller-status"
                      }
                    >
                      {m.vendida ? "Vendida" : m.activa === false ? "Pausada" : "Activa"}
                    </span>
                    <div className="publication-actions">
                      <button
                        className="seller-toggle"
                        disabled={m.vendida}
                        onClick={() => cambiarMaterial(m)}
                      >
                        {m.vendida ? "Cerrada" : m.activa === false ? "Activar" : "Pausar"}
                      </button>
                      {publicacionParaEliminar === m.id ? (
                        <div className="delete-confirm-inline">
                          <span>¿Eliminar?</span>
                          <button type="button" onClick={() => eliminarPublicacion(m.id)}>Sí, eliminar</button>
                          <button type="button" onClick={() => setPublicacionParaEliminar(null)}>Cancelar</button>
                        </div>
                      ) : (
                        <button className="seller-delete" type="button" onClick={() => setPublicacionParaEliminar(m.id)}>Eliminar</button>
                      )}
                    </div>
                  </article>
                )) : !cargandoPanel ? (
                  <div className="empty-state">
                    <h3>Todavía no publicaste materiales</h3>
                    <p>Al publicar un lote, vas a poder pausarlo o volver a activarlo desde acá.</p>
                  </div>
                ) : null}
              </div>
            </section>
          </section>
        ) : perfilAbierto ? (
          <section className="profile-screen">
            <div className="profile-summary">
              <div className="profile-avatar">
                {(perfil?.nombre || "Usuario")
                  .split(" ")
                  .map((parte) => parte[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="profile-identity">
                <h1>{perfil?.nombre || "Usuario"}</h1>
              </div>
              <button
                className="publish-button profile-edit-toggle"
                type="button"
                onClick={() => {
                  setPerfilForm(perfil);
                  setPerfilEditando(!perfilEditando);
                }}
              >
                {perfilEditando ? "Cancelar" : "Editar"}
              </button>
            </div>

            <form
              className="profile-details"
              onSubmit={guardarPerfilEnPantalla}
            >
              <div className="profile-detail-row">
                <span className="profile-detail-icon">♙</span>
                <input
                  className="profile-detail-input"
                  aria-label="Nombre de usuario"
                  value={
                    perfilEditando
                      ? perfilForm.nombre
                      : perfil?.nombre || "Usuario"
                  }
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, nombre: e.target.value })
                  }
                  readOnly={!perfilEditando}
                  required
                />
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-icon">✉</span>
                <input
                  className="profile-detail-input"
                  aria-label="G-mail"
                  type="email"
                  value={
                    perfilEditando
                      ? perfilForm.email || "correo@ejemplo.com"
                      : perfil?.email || "correo@ejemplo.com"
                  }
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, email: e.target.value })
                  }
                  readOnly={!perfilEditando}
                />
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-icon">▣</span>
                <input
                  className="profile-detail-input"
                  aria-label="Contraseña"
                  type={contrasenaVisible ? "text" : "password"}
                  value={
                    perfilEditando
                      ? perfilForm.password || "reobras123"
                      : perfil?.password || "reobras123"
                  }
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, password: e.target.value })
                  }
                  readOnly={!perfilEditando}
                />
                <button
                  className="profile-password-eye"
                  type="button"
                  onClick={() => setContrasenaVisible(!contrasenaVisible)}
                  aria-label={
                    contrasenaVisible
                      ? "Ocultar contraseña"
                      : "Mostrar contraseña"
                  }
                >
                  {contrasenaVisible ? "◉" : "◎"}
                </button>
              </div>
              {perfilEditando && (
                <button
                  className="publish-button profile-save-button"
                  type="submit"
                >
                  Guardar cambios
                </button>
              )}
            </form>

            <section className="profile-history">
              <h2>Historial de publicaciones</h2>
              {listaMateriales.filter((m) => m.nombre && m.nombre.length > 2)
                .length ? (
                <div className="profile-history-grid">
                  {listaMateriales
                    .filter((m) => m.nombre && m.nombre.length > 2)
                    .slice(0, 2)
                    .map((m) => (
                      <article className="profile-listing-card" key={m.id}>
                        <VisualMaterial tipo={m.dibujo} foto={m.foto} />
                        <div className="profile-listing-copy">
                          <span className="condition-tag">{m.estado}</span>
                          <h3>{m.nombre}</h3>
                          <p>
                            {m.cantidad} · {m.localidad}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setPerfilAbierto(false);
                              setPerfilEditando(false);
                              setPanelVendedorAbierto(false);
                              setLoteSeleccionado(m);
                            }}
                          >
                            Ver lote
                          </button>
                        </div>
                      </article>
                    ))}
                </div>
              ) : (
                <p className="profile-empty">
                  Todavía no hay publicaciones para mostrar.
                </p>
              )}
            </section>
          </section>
        ) : loteSeleccionado ? (
          <section className="detail-page">
            <div className="detail-layout">
              <div>
                <VisualMaterial
                  tipo={loteSeleccionado.dibujo}
                  foto={loteSeleccionado.foto}
                />
                <p className="detail-photo-note">
                  Imagen ilustrativa del material
                </p>
              </div>
              <div className="detail-info">
                <span className="condition-tag">{loteSeleccionado.estado}</span>
                <p className="detail-category">{loteSeleccionado.categoria}</p>
                <h1>{loteSeleccionado.nombre}</h1>
                <p className="detail-description">
                  {loteSeleccionado.descripcion}
                </p>
                <div className="detail-facts">
                  <div>
                    <span>Cantidad</span>
                    <strong>{loteSeleccionado.cantidad}</strong>
                  </div>
                  <div>
                    <span>Ubicación</span>
                    <strong>
                      {loteSeleccionado.localidad} · a{" "}
                      {loteSeleccionado.distancia}
                    </strong>
                  </div>
                  <div>
                    <span>Precio publicado</span>
                    <strong>{pesos(loteSeleccionado.precio)}</strong>
                  </div>
                </div>
                {loteSeleccionado.vendedorId ? <form className="offer-form" onSubmit={enviarOferta}>
                  <label htmlFor="offer-amount">Tu oferta</label>
                  <div className="offer-row">
                    <span>$</span>
                    <input
                      id="offer-amount"
                      type="number"
                      min="1"
                      value={oferta}
                      onChange={(e) => setOferta(e.target.value)}
                      placeholder="Ingresá un monto"
                      required
                    />
                    <button disabled={guardandoOferta}>{guardandoOferta ? "Enviando..." : "Enviar oferta"}</button>
                  </div>
                  <small>
                    Tu oferta se guarda y el oferente la verá en su panel.
                  </small>
                </form> : (
                  <div className="empty-state">
                    <p>Este lote es ilustrativo. Para ofertar, elegí una publicación real de otro usuario.</p>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          <>
            <section className="hero">
              <div className="hero-copy">
                <p className="eyebrow">Materiales que siguen en obra</p>
                <h1>
                  Un sobrante para vos.
                  <br />
                  Un recurso que vuelve.
                </h1>
                <p className="hero-description">
                  Encontrá materiales de obra cerca y dales una nueva
                  oportunidad.
                </p>
              </div>
              <aside className="hero-note">
                <strong>Menos distancia, menos descarte.</strong>
                <span>Materiales disponibles en Tigre, Escobar y Pilar.</span>
              </aside>
            </section>
            <section className="listings">
              <div className="section-heading">
                <div>
                  <h2>Lotes disponibles</h2>
                  <p>Materiales publicados por obras de la zona</p>
                </div>
                <span className="result-count">
                  {materialesFiltrados.length}{" "}
                  {materialesFiltrados.length === 1 ? "material" : "materiales"}
                </span>
              </div>
              <div className="category-filters" aria-label="Filtrar por tipo">
                {categorias.map((c) => (
                  <button
                    className={
                      categoriaActiva === c
                        ? "category-chip active"
                        : "category-chip"
                    }
                    key={c}
                    onClick={() => setCategoriaActiva(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {materialesFiltrados.length ? (
                <div className="material-grid">
                  {materialesFiltrados.map((m) => (
                    <article className="material-card" key={m.id}>
                      <VisualMaterial tipo={m.dibujo} foto={m.foto} />
                      <div className="card-content">
                        <span className="condition-tag">{m.estado}</span>
                        <h3>{m.nombre}</h3>
                        <p className="quantity">{m.cantidad}</p>
                        <div className="card-meta">
                          <span>
                            {m.localidad} · a {m.distancia}
                          </span>
                          <strong>{pesos(m.precio)}</strong>
                        </div>
                        <button
                          className="view-lot-button"
                          onClick={() => {
                            setPerfilAbierto(false);
                            setPerfilEditando(false);
                            setPanelVendedorAbierto(false);
                            setLoteSeleccionado(m);
                          }}
                        >
                          Ver lote
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <h3>No encontramos materiales con esos filtros</h3>
                  <p>Probá otra localidad, categoría o palabra de búsqueda.</p>
                  <button
                    onClick={() => {
                      setCategoriaActiva("Todos");
                      setLocalidad("Todas las localidades");
                      setBusqueda("");
                    }}
                  >
                    Limpiar filtros
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {false && perfilAbierto && (
        <div className="modal-backdrop" onClick={() => setPerfilAbierto(false)}>
          <section
            className="publish-modal profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              onClick={() => setPerfilAbierto(false)}
              aria-label="Cerrar perfil"
            >
              ×
            </button>
            <p className="detail-category">Cuenta de prueba</p>
            <h2 id="profile-title">Mi perfil</h2>
            <p className="publish-intro">
              Estos datos se guardan en este navegador. El inicio de sesión real
              lo sumamos con el backend.
            </p>
            <form className="publish-form" onSubmit={guardarPerfilEnPantalla}>
              <label>
                Nombre visible
                <input
                  name="nombrePerfil"
                  value={perfilForm.nombre}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, nombre: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Localidad
                <select
                  value={perfilForm.localidad}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, localidad: e.target.value })
                  }
                >
                  <option>Tigre</option>
                  <option>Escobar</option>
                  <option>Pilar</option>
                </select>
              </label>
              <label>
                Tipo de cuenta
                <select
                  value={perfilForm.tipo}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, tipo: e.target.value })
                  }
                >
                  <option>Comprador</option>
                  <option>Oferente</option>
                  <option>Comprador y oferente</option>
                </select>
              </label>
              <div className="publish-actions">
                <button
                  className="cancel-button"
                  type="button"
                  onClick={() => setPerfilAbierto(false)}
                >
                  Cancelar
                </button>
                <button className="publish-button" type="submit">
                  Guardar perfil
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {publicacionAbierta && (
        <div
          className="modal-backdrop"
          onClick={() => setPublicacionAbierta(false)}
        >
          <section
            className="publish-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setPublicacionAbierta(false)}
              aria-label="Cerrar"
            >
              ×
            </button>
            <p className="detail-category">Nuevo lote</p>
            <h2 id="publish-title">Publicar material</h2>
            <p className="publish-intro">
              Cargá los datos del sobrante para que otros puedan encontrarlo.
            </p>
            <form className="publish-form" onSubmit={publicarMaterial}>
              {" "}
              <label>
                Foto del material{" "}
                <input name="foto" type="file" accept="image/*" />{" "}
                <small>Opcional · JPG, PNG o WebP; máximo 400 KB</small>
              </label>
              <label>
                Nombre del material
                <input
                  name="nombre"
                  placeholder="Ej.: Ladrillos cerámicos"
                  required
                />
              </label>
              <div className="publish-form-row">
                <label>
                  Tipo
                  <select name="categoria" defaultValue="" required>
                    <option value="" disabled>
                      Elegí una categoría
                    </option>
                    <option>Ladrillos</option>
                    <option>Pintura</option>
                    <option>Metal</option>
                  </select>
                </label>
                <label>
                  Localidad
                  <select name="localidad" defaultValue="" required>
                    <option value="" disabled>
                      Elegí una localidad
                    </option>
                    <option>Tigre</option>
                    <option>Escobar</option>
                    <option>Pilar</option>
                  </select>
                </label>
              </div>
              <div className="publish-form-row">
                <label>
                  Cantidad
                  <input
                    name="cantidad"
                    placeholder="Ej.: 20 unidades"
                    required
                  />
                </label>
                <label>
                  Estado
                  <select name="estado" defaultValue="" required>
                    <option value="" disabled>
                      Elegí el estado
                    </option>
                    <option>Sin uso</option>
                    <option>Muy buen estado</option>
                    <option>Buen estado</option>
                  </select>
                </label>
              </div>
              <label>
                Precio del lote
                <input
                  name="precio"
                  type="number"
                  min="1"
                  placeholder="$ 0"
                  required
                />
              </label>
              <label>
                Descripción
                <textarea
                  name="descripcion"
                  rows="3"
                  placeholder="Contá algo más sobre el material"
                />
              </label>
              <div className="publish-actions">
                <button
                  className="cancel-button"
                  type="button"
                  onClick={() => setPublicacionAbierta(false)}
                >
                  Cancelar
                </button>
                <button className="publish-button" type="submit">
                  Publicar lote
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
