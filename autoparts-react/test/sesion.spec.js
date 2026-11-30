import { act } from "react";
import { montar } from "./helpers";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthContext";
import { CarritoProvider } from "../src/context/CarritoContext";
import { PRODUCTOS_INICIALES } from "./dbAnterior";

const respuesta = (datos, status = 200) => ({
  status, ok: status < 400, headers: { get: () => null },
  json: async () => datos, text: async () => JSON.stringify(datos),
});

const app = (ruta) => montar(<AuthProvider><CarritoProvider><App /></CarritoProvider></AuthProvider>, { ruta });
const CLIENTE = { nombre: "Ana", apellidos: "Soto", correo: "ana@gmail.com", role: "CLIENTE" };

/** Deja que terminen las promesas pendientes (fetch simulado y setState). */
const resolverPendientes = () => act(async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
});

describe("Sesión: persistencia y renovación del JWT", () => {
  let vista;
  let respuestaRenovacion;
  let llamadas;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date());
    llamadas = [];
    respuestaRenovacion = () => respuesta({
      accessToken: "nuevo", tokenType: "Bearer",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), role: "CLIENTE",
    });
    spyOn(window, "fetch").and.callFake(async (url, opciones) => {
      llamadas.push({ url, autorizacion: opciones.headers.Authorization });
      if (url.endsWith("/auth/me")) return respuesta(CLIENTE);
      if (url.endsWith("/auth/refresh")) return respuestaRenovacion();
      return respuesta(PRODUCTOS_INICIALES);
    });
  });

  afterEach(() => {
    vista?.desmontar();
    vista = null;
    jasmine.clock().uninstall();
  });

  const iniciarConTokenQueVenceEn = async (milisegundos) => {
    sessionStorage.setItem("ap_token", "viejo");
    sessionStorage.setItem("ap_expira", new Date(Date.now() + milisegundos).toISOString());
    await act(async () => { vista = app("/"); });
    await resolverPendientes();
  };

  it("al recargar recupera el perfil con el token guardado", async () => {
    await iniciarConTokenQueVenceEn(60 * 60 * 1000);
    expect(llamadas.some((l) => l.url.endsWith("/auth/me") && l.autorizacion === "Bearer viejo")).toBeTrue();
    expect(vista.contenedor.textContent).toContain("Salir");
  });

  it("renueva el token antes de que venza y guarda el nuevo", async () => {
    await iniciarConTokenQueVenceEn(60 * 1000);
    await act(async () => { jasmine.clock().tick(10 * 1000 + 1); });
    await resolverPendientes();

    const renovacion = llamadas.find((l) => l.url.endsWith("/auth/refresh"));
    expect(renovacion?.autorizacion).toBe("Bearer viejo");
    expect(sessionStorage.getItem("ap_token")).toBe("nuevo");
    expect(Date.parse(sessionStorage.getItem("ap_expira"))).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
  });

  it("cierra la sesión si el servidor rechaza la renovación", async () => {
    respuestaRenovacion = () => respuesta({ message: "La sesión superó su duración máxima." }, 401);
    await iniciarConTokenQueVenceEn(60 * 1000);
    await act(async () => { jasmine.clock().tick(10 * 1000 + 1); });
    await resolverPendientes();

    expect(sessionStorage.getItem("ap_token")).toBeNull();
    expect(sessionStorage.getItem("ap_expira")).toBeNull();
    expect(vista.contenedor.textContent).toContain("Ingresar");
  });

  it("un token ya vencido no se usa al recargar la página", async () => {
    await iniciarConTokenQueVenceEn(-1000);

    expect(llamadas.some((l) => l.url.endsWith("/auth/me"))).toBeFalse();
    expect(sessionStorage.getItem("ap_token")).toBeNull();
  });
});
