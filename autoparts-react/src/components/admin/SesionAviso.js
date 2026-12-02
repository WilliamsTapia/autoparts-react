import { useEffect, useState } from "react";
import { Button } from "react-bootstrap";
import { useAuth } from "../../context/AuthContext";

const ROLES = { ADMIN: "Administrador", VENDEDOR: "Vendedor", CLIENTE: "Cliente" };
const hora = (fecha) => new Date(fecha).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

/**
 * Muestra el estado del token JWT de la sesión: cuándo vence, cuándo se renovó y
 * un botón para renovarlo en el momento (POST /api/v1/auth/refresh).
 */
export default function SesionAviso() {
  const { usuario, expira, emitido, renovarSesion } = useAuth();
  const [ahora, setAhora] = useState(Date.now());
  const [estado, setEstado] = useState(null);

  // Actualiza los minutos restantes cada 15 segundos.
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 15000);
    return () => clearInterval(intervalo);
  }, []);

  if (!usuario || !expira) return null;
  const minutos = Math.max(Math.round((Date.parse(expira) - ahora) / 60000), 0);
  const porVencer = minutos <= 5;

  const renovarAhora = async () => {
    setEstado("renovando");
    const ok = await renovarSesion();
    setAhora(Date.now());
    setEstado(ok ? "renovado" : null);
    if (ok) setTimeout(() => setEstado(null), 4000);
  };

  return (
    <div role="status" className="no-imprimir d-flex flex-wrap align-items-center gap-2 small mb-3 px-3 py-2 rounded border"
      style={{ background: porVencer ? "#fff3cd" : "#f8f9fa", borderColor: porVencer ? "#ffe69c" : "#dee2e6" }}>
      <span>🔒 Sesión de <strong>{usuario.correo}</strong> ({ROLES[usuario.role] || usuario.role})</span>
      <span className="text-muted">·</span>
      <span>
        Token vence a las <strong>{hora(expira)}</strong> ({minutos === 0 ? "menos de 1 min" : `en ${minutos} min`})
        {porVencer && " · se renovará automáticamente"}
      </span>
      {emitido && (<><span className="text-muted">·</span><span>Emitido a las {hora(emitido)}</span></>)}
      <span className="ms-auto d-flex align-items-center gap-2">
        {estado === "renovado" && <span className="text-success fw-semibold">✓ Token renovado</span>}
        <Button size="sm" variant="outline-secondary" onClick={renovarAhora} disabled={estado === "renovando"}>
          {estado === "renovando" ? "Renovando…" : "Renovar ahora"}
        </Button>
      </span>
    </div>
  );
}
