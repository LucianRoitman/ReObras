import { useState } from "react";
import { apiUrl } from "./api.js";

export default function AuthScreen({ initialMode = "login", onVolver, onAuthenticated }) {
  const [modo, setModo] = useState(initialMode);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [aviso, setAviso] = useState("");
  const [esError, setEsError] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const registrando = modo === "register";

  function cambiarModo(nuevoModo) {
    setAviso("");
    setEsError(false);
    setMostrarContrasena(false);
    setModo(nuevoModo);
  }

  async function enviarFormulario(event) {
    event.preventDefault();
    setAviso("");
    setEsError(false);
    setEnviando(true);

    const datosFormulario = new FormData(event.currentTarget);
    const cuerpo = {
      email: datosFormulario.get("email"),
      password: datosFormulario.get("password"),
      ...(registrando && {
        nombre: datosFormulario.get("nombre"),
        localidad: "Sin especificar",
      }),
    };

    try {
      const respuesta = await fetch(
        apiUrl(`/api/auth/${registrando ? "register" : "login"}`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cuerpo),
        },
      );
      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        setEsError(true);
        setAviso(resultado.error || "No se pudo completar la solicitud.");
        return;
      }
      onAuthenticated(resultado.usuario, resultado.token);
    } catch {
      setEsError(true);
      setAviso("No pudimos conectar con el servidor. Revisá que el backend esté abierto.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="auth-screen">
      <div className="auth-welcome">
        <h1>Bienvenido a ReObras</h1>
      </div>

      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-card-content">
          <p className="auth-greeting">Hola!!</p>
          <h2 id="auth-title">
            {registrando ? "Regístrate" : "Inicia sesión en tu cuenta"}
          </h2>

          <form className="auth-form" onSubmit={enviarFormulario}>
            {registrando && (
              <label className="auth-input-wrap">
                <span aria-hidden="true">♙</span>
                <input
                  type="text"
                  name="nombre"
                  placeholder="Nombre de usuario"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>
            )}

            <label className="auth-input-wrap">
              <span aria-hidden="true">{registrando ? "✉" : "♙"}</span>
              <input
                type="email"
                name="email"
                placeholder="G-mail"
                autoComplete="email"
                required
              />
            </label>

            <label className="auth-input-wrap">
              <span aria-hidden="true">▣</span>
              <input
                type={mostrarContrasena ? "text" : "password"}
                name="password"
                placeholder="Contraseña"
                autoComplete={registrando ? "new-password" : "current-password"}
                minLength={registrando ? 8 : undefined}
                required
              />
              <button
                className="auth-password-toggle"
                type="button"
                aria-label={mostrarContrasena ? "Ocultar contraseña" : "Ver contraseña"}
                onClick={() => setMostrarContrasena(!mostrarContrasena)}
              >
                {mostrarContrasena ? "◉" : "◎"}
              </button>
            </label>

            <div className="auth-actions">
              {registrando && (
                <button
                  className="auth-back"
                  type="button"
                  aria-label="Volver al inicio de sesión"
                  onClick={() => cambiarModo("login")}
                >
                  ‹
                </button>
              )}
              <button className="auth-submit" type="submit" disabled={enviando}>
                {enviando
                  ? "Un momento..."
                  : registrando
                    ? "Crear cuenta"
                    : "Iniciar sesión"}
              </button>
            </div>
          </form>

          {aviso && (
            <p className={esError ? "auth-notice error" : "auth-notice"} role="status">
              {aviso}
            </p>
          )}

          <p className="auth-switch">
            {registrando ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?"}{" "}
            <button
              type="button"
              onClick={() => cambiarModo(registrando ? "login" : "register")}
            >
              {registrando ? "Inicia sesión" : "Crear"}
            </button>
          </p>

          <button className="auth-cancel" type="button" onClick={onVolver}>
            Volver a ReObras
          </button>
        </div>
      </section>
    </section>
  );
}
