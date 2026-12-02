import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { autenticar, perfil, renovar } from "../services/AutoPartsService";

const TOKEN = "ap_token";
const EXPIRA = "ap_expira";
const EMITIDO = "ap_emitido";
// El token se renueva 5 minutos antes de vencer (nunca antes de 10 segundos).
const MARGEN_RENOVACION_MS = 5 * 60 * 1000;
const ESPERA_MINIMA_MS = 10 * 1000;

const AuthContext = createContext(null);

/** Guarda el token y su vencimiento en sessionStorage (se mantiene al recargar la pestaña). */
function guardarSesion({ accessToken, expiresAt }) {
  sessionStorage.setItem(TOKEN, accessToken);
  sessionStorage.setItem(EMITIDO, new Date().toISOString());
  if (expiresAt) sessionStorage.setItem(EXPIRA, expiresAt);
  else sessionStorage.removeItem(EXPIRA);
}

/** true si el vencimiento guardado ya pasó. */
function tokenVencido() {
  const vence = Date.parse(sessionStorage.getItem(EXPIRA));
  return Number.isFinite(vence) && vence <= Date.now();
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [expira, setExpira] = useState(() => sessionStorage.getItem(EXPIRA));
  const [emitido, setEmitido] = useState(() => sessionStorage.getItem(EMITIDO));
  const [cargando, setCargando] = useState(() => Boolean(sessionStorage.getItem(TOKEN)));
  const cerrar = useCallback(() => {
    sessionStorage.removeItem(TOKEN);
    sessionStorage.removeItem(EXPIRA);
    sessionStorage.removeItem(EMITIDO);
    setUsuario(null);
    setExpira(null);
    setEmitido(null);
    setCargando(false);
  }, []);

  // Al cargar o recargar la página: recupera el perfil con el token guardado.
  useEffect(() => {
    let activo = true;
    const token = sessionStorage.getItem(TOKEN);
    window.addEventListener("autoparts:sesion-vencida", cerrar);
    if (token && tokenVencido()) {
      cerrar();
    } else if (token) {
      perfil(token)
        .then((datos) => { if (activo && sessionStorage.getItem(TOKEN) === token) setUsuario(datos); })
        .catch(() => { if (activo && sessionStorage.getItem(TOKEN) === token) cerrar(); })
        .finally(() => { if (activo) setCargando(false); });
    }
    return () => {
      activo = false;
      window.removeEventListener("autoparts:sesion-vencida", cerrar);
    };
  }, [cerrar]);

  // Pide un token nuevo a POST /auth/refresh. Si el servidor lo rechaza (sesión de más de 8 horas,
  // rol cambiado o token inválido) se cierra la sesión. Devuelve true si se renovó.
  const renovarSesion = useCallback(async () => {
    const token = sessionStorage.getItem(TOKEN);
    if (!token) return false;
    try {
      const nuevo = await renovar(token);
      if (sessionStorage.getItem(TOKEN) !== token) return false;
      guardarSesion(nuevo);
      setExpira(nuevo.expiresAt);
      setEmitido(sessionStorage.getItem(EMITIDO));
      return true;
    } catch {
      if (sessionStorage.getItem(TOKEN) === token) cerrar();
      return false;
    }
  }, [cerrar]);

  // Renovación automática 5 minutos antes de que venza el token.
  useEffect(() => {
    const vence = Date.parse(expira);
    if (!usuario || !Number.isFinite(vence)) return undefined;
    const espera = Math.max(vence - Date.now() - MARGEN_RENOVACION_MS, ESPERA_MINIMA_MS);
    const temporizador = setTimeout(renovarSesion, espera);
    return () => clearTimeout(temporizador);
  }, [usuario, expira, renovarSesion]);

  const iniciar = async (credenciales) => {
    const sesion = await autenticar(credenciales);
    const datos = await perfil(sesion.accessToken);
    guardarSesion(sesion);
    setExpira(sesion.expiresAt ?? null);
    setEmitido(sessionStorage.getItem(EMITIDO));
    setUsuario(datos);
    return datos;
  };

  return (
    <AuthContext.Provider value={{
      usuario, iniciar, cerrar, cargando, actualizarPerfil: setUsuario,
      expira, emitido, renovarSesion,
      esAdmin: usuario?.role === "ADMIN", esVendedor: usuario?.role === "VENDEDOR",
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
