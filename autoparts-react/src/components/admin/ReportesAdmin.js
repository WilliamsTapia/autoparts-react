import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ButtonGroup, Card, Col, Row, Table, ToggleButton } from "react-bootstrap";
import useConsulta from "../../hooks/useConsulta";
import EstadoConsulta from "../EstadoConsulta";
import { productosDB, ordenesDB } from "../../services/AutoPartsService";
import { esStockCritico, formatearPrecio } from "../../utils/formato";

// Un solo tono para las magnitudes (rojo de la marca) y gris para el fondo de las barras.
const COLOR = "#b3211e";
const PISTA = "#eeeeee";
const TEXTO_SUAVE = "#6c757d";
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const PERIODOS = [
  { id: "30", nombre: "30 días", dias: 30 },
  { id: "90", nombre: "90 días", dias: 90 },
  { id: "180", nombre: "6 meses", dias: 180 },
  { id: "todo", nombre: "Todo", dias: null },
];

/** Formato corto para montos grandes: $1,2 M, $350 mil */
const montoCorto = (valor) => {
  if (valor >= 1000000) return `$${(valor / 1000000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} M`;
  if (valor >= 1000) return `$${Math.round(valor / 1000).toLocaleString("es-CL")} mil`;
  return formatearPrecio(valor);
};

/** Descarga un CSV que Excel abre directo (separador ";" y UTF-8 con BOM para los acentos). */
function descargarExcel(nombreArchivo, secciones) {
  const celda = (valor) => {
    const texto = String(valor ?? "");
    return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const lineas = [];
  for (const { titulo, encabezados, filas } of secciones) {
    lineas.push(celda(titulo), encabezados.map(celda).join(";"));
    filas.forEach((fila) => lineas.push(fila.map(celda).join(";")));
    lineas.push("");
  }
  const archivo = new Blob(["\uFEFF" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const enlace = document.createElement("a");
  const url = URL.createObjectURL(archivo);
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const sumarEn = (mapa, clave, valor) => mapa.set(clave, (mapa.get(clave) || 0) + valor);
const plural = (n, singular, varios) => `${n} ${n === 1 ? singular : varios}`;

function Panel({ titulo, subtitulo, accion, children }) {
  return (
    <Card as="section" className="p-3 shadow-sm h-100 border-0 bloque-reporte">
      <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h2 className="h6 mb-0">{titulo}</h2>
          {subtitulo && <small style={{ color: TEXTO_SUAVE }}>{subtitulo}</small>}
        </div>
        {accion}
      </div>
      {children}
    </Card>
  );
}

/** Barras horizontales: etiqueta a la izquierda, barra y valor a la derecha. */
function BarrasHorizontales({ filas, formato, vacio }) {
  if (filas.length === 0) return <p className="text-muted mb-0">{vacio}</p>;
  const maximo = Math.max(...filas.map((f) => f.valor), 1);
  return (
    <ul className="list-unstyled mb-0">
      {filas.map((f) => (
        <li key={f.id} className="mb-2" title={`${f.nombre}: ${formato(f.valor)}${f.detalle ? ` · ${f.detalle}` : ""}`}>
          <div className="d-flex justify-content-between small mb-1 gap-2">
            <span className="text-truncate">{f.nombre}</span>
            <span className="text-nowrap fw-semibold">
              {formato(f.valor)}{f.detalle && <span className="fw-normal" style={{ color: TEXTO_SUAVE }}> · {f.detalle}</span>}
            </span>
          </div>
          <div style={{ background: PISTA, height: 8, borderRadius: 4 }}>
            <div role="presentation" style={{
              width: `${Math.max((f.valor / maximo) * 100, f.valor > 0 ? 1.5 : 0)}%`,
              height: 8, borderRadius: 4, background: COLOR,
            }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Columnas verticales en SVG para la serie mensual. */
function Columnas({ filas, formato }) {
  const ancho = 560, alto = 220, base = 190, techo = 28;
  const maximo = Math.max(...filas.map((f) => f.valor), 1);
  const paso = ancho / filas.length;
  const columna = Math.min(46, paso * 0.55);
  const [activa, setActiva] = useState(null);
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} width="100%" role="img"
      aria-label={filas.map((f) => `${f.nombre}: ${formato(f.valor)}`).join(", ")}>
      <line x1="0" x2={ancho} y1={base + 0.5} y2={base + 0.5} stroke="#d0d0d0" />
      {filas.map((f, i) => {
        const h = f.valor > 0 ? Math.max(((base - techo) * f.valor) / maximo, 3) : 0;
        const x = paso * i + (paso - columna) / 2;
        const destacada = activa === i || (activa === null && i === filas.length - 1);
        return (
          <g key={f.id} onMouseEnter={() => setActiva(i)} onMouseLeave={() => setActiva(null)}>
            <title>{`${f.nombre}: ${formato(f.valor)} · ${f.detalle}`}</title>
            <rect x={paso * i} y="0" width={paso} height={alto} fill="transparent" />
            {h > 0 && <path fill={COLOR} opacity={destacada ? 1 : 0.78}
              d={`M${x},${base} V${base - h + 4} q0,-4 4,-4 H${x + columna - 4} q4,0 4,4 V${base} Z`} />}
            <text x={x + columna / 2} y={base - h - 8} textAnchor="middle" fontSize="12"
              fontWeight={destacada ? 700 : 500} fill="#212529">{f.valor > 0 ? montoCorto(f.valor) : "—"}</text>
            <text x={x + columna / 2} y={base + 18} textAnchor="middle" fontSize="12" fill={TEXTO_SUAVE}>{f.nombre}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ReportesAdmin() {
  const lista = useConsulta(productosDB.listar);
  const compras = useConsulta(ordenesDB.listar);
  const [periodo, setPeriodo] = useState("180");
  const [medida, setMedida] = useState("ingresos");
  const pendiente = [lista, compras].find((consulta) => consulta.error) ||
    [lista, compras].find((consulta) => !consulta.datos);
  if (pendiente) return <EstadoConsulta {...pendiente} />;

  const productos = lista.datos;
  const catalogo = new Map(productos.map((p) => [p.id, p]));
  const dias = PERIODOS.find((p) => p.id === periodo).dias;
  const desde = dias ? Date.now() - dias * 86400000 : 0;
  const enPeriodo = compras.datos.filter((o) => !o.fecha || new Date(o.fecha).getTime() >= desde);
  const pagadas = enPeriodo.filter((o) => o.estado === "Pagado");
  const rechazadas = enPeriodo.filter((o) => o.estado !== "Pagado");

  // Acumulados del período (solo órdenes pagadas)
  const ingresosProducto = new Map(), unidadesProducto = new Map(), nombres = new Map();
  const ingresosCategoria = new Map(), ingresosRegion = new Map(), clientes = new Map();
  let unidades = 0;
  for (const orden of pagadas) {
    const correo = orden.cliente?.correo || "Sin correo";
    const cliente = clientes.get(correo) || {
      nombre: `${orden.cliente?.nombre ?? ""} ${orden.cliente?.apellidos ?? ""}`.trim() || correo,
      correo, ordenes: 0, total: 0, ultima: 0,
    };
    cliente.ordenes += 1;
    cliente.total += orden.total;
    cliente.ultima = Math.max(cliente.ultima, new Date(orden.fecha).getTime() || 0);
    clientes.set(correo, cliente);
    sumarEn(ingresosRegion, orden.cliente?.region || "Sin región", orden.total);
    for (const item of orden.items) {
      const monto = item.precio * item.cantidad;
      unidades += item.cantidad;
      nombres.set(item.id, item.nombre);
      sumarEn(ingresosProducto, item.id, monto);
      sumarEn(unidadesProducto, item.id, item.cantidad);
      sumarEn(ingresosCategoria, catalogo.get(item.id)?.categoria || "Otros", monto);
    }
  }
  const ingresos = pagadas.reduce((total, o) => total + o.total, 0);
  const ticket = pagadas.length ? Math.round(ingresos / pagadas.length) : 0;
  const tasaRechazo = enPeriodo.length ? Math.round((rechazadas.length / enPeriodo.length) * 100) : 0;

  // Serie mensual: los últimos 6 meses calendario (siempre, para ver la tendencia)
  const hoy = new Date();
  const meses = Array.from({ length: 6 }, (_, i) => {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - 5 + i, 1);
    return { id: `${fecha.getFullYear()}-${fecha.getMonth()}`, nombre: MESES[fecha.getMonth()], valor: 0, ordenes: 0 };
  });
  for (const orden of compras.datos.filter((o) => o.estado === "Pagado")) {
    const f = new Date(orden.fecha);
    const mes = meses.find((m) => m.id === `${f.getFullYear()}-${f.getMonth()}`);
    if (mes) { mes.valor += orden.total; mes.ordenes += 1; }
  }
  meses.forEach((m) => { m.detalle = `${m.ordenes} ${m.ordenes === 1 ? "orden" : "órdenes"}`; });

  const porProducto = Array.from(ingresosProducto.keys()).map((id) => ({
    id, nombre: catalogo.get(id)?.nombre || nombres.get(id),
    valor: medida === "ingresos" ? ingresosProducto.get(id) : unidadesProducto.get(id),
    detalle: medida === "ingresos" ? `${unidadesProducto.get(id)} un.` : montoCorto(ingresosProducto.get(id)),
  })).sort((a, b) => b.valor - a.valor).slice(0, 6);
  const conParticipacion = (mapa) => Array.from(mapa, ([nombre, valor]) => ({
    id: nombre, nombre, valor, detalle: `${ingresos ? Math.round((valor / ingresos) * 100) : 0} %`,
  })).sort((a, b) => b.valor - a.valor);
  const categorias = conParticipacion(ingresosCategoria);
  const regiones = conParticipacion(ingresosRegion);
  const mejoresClientes = Array.from(clientes.values()).sort((a, b) => b.total - a.total).slice(0, 5);

  const reposicion = productos.filter(esStockCritico).map((p) => ({
    id: p.id, nombre: p.nombre, valor: p.stockCritico - p.stock + 1,
    detalle: `stock ${p.stock} / umbral ${p.stockCritico}`,
  })).sort((a, b) => b.valor - a.valor);
  const valorInventario = productos.reduce((total, p) => total + p.precio * p.stock, 0);

  const indicadores = [
    ["Ingresos", formatearPrecio(ingresos), plural(pagadas.length, "orden pagada", "órdenes pagadas")],
    ["Ticket promedio", formatearPrecio(ticket), "por orden pagada"],
    ["Unidades vendidas", unidades.toLocaleString("es-CL"), plural(ingresosProducto.size, "producto distinto", "productos distintos")],
    ["Clientes compradores", clientes.size, "con al menos una compra"],
    ["Pagos rechazados", `${tasaRechazo} %`, `${rechazadas.length} de ${enPeriodo.length} intentos`],
    ["Valor del inventario", montoCorto(valorInventario), plural(reposicion.length, "producto por reponer", "productos por reponer")],
  ];
  const formatoMedida = medida === "ingresos" ? montoCorto : (v) => `${v} un.`;
  const nombrePeriodo = PERIODOS.find((p) => p.id === periodo).nombre;
  const generado = new Date().toLocaleString("es-CL");

  const exportarExcel = () => {
    const fecha = new Date().toISOString().slice(0, 10);
    descargarExcel(`reporte-autoparts-${fecha}.csv`, [
      { titulo: `Reporte de ventas e inventario AutoParts CL (período: ${nombrePeriodo}, generado: ${generado})`,
        encabezados: ["Indicador", "Valor"],
        filas: [["Ingresos (CLP)", ingresos], ["Órdenes pagadas", pagadas.length], ["Ticket promedio (CLP)", ticket],
          ["Unidades vendidas", unidades], ["Clientes compradores", clientes.size],
          ["Pagos rechazados", rechazadas.length], ["Tasa de rechazo (%)", tasaRechazo],
          ["Valor del inventario (CLP)", valorInventario]] },
      { titulo: "Ingresos por mes (últimos 6 meses)", encabezados: ["Mes", "Órdenes pagadas", "Ingresos (CLP)"],
        filas: meses.map((m) => [m.nombre, m.ordenes, m.valor]) },
      { titulo: "Ingresos por categoría", encabezados: ["Categoría", "Ingresos (CLP)", "Participación"],
        filas: categorias.map((c) => [c.nombre, c.valor, c.detalle]) },
      { titulo: "Ingresos por región", encabezados: ["Región", "Ingresos (CLP)", "Participación"],
        filas: regiones.map((r) => [r.nombre, r.valor, r.detalle]) },
      { titulo: "Clientes con más compras", encabezados: ["Cliente", "Correo", "Órdenes", "Total (CLP)", "Última compra"],
        filas: mejoresClientes.map((c) => [c.nombre, c.correo, c.ordenes, c.total,
          c.ultima ? new Date(c.ultima).toLocaleDateString("es-CL") : ""]) },
      { titulo: "Detalle por producto",
        encabezados: ["Código", "Producto", "Categoría", "Vendidas", "Ingresos (CLP)", "Stock", "Umbral crítico", "Reponer"],
        filas: productos.map((p) => [p.codigo, p.nombre, p.categoria, unidadesProducto.get(p.id) || 0,
          ingresosProducto.get(p.id) || 0, p.stock, p.stockCritico, esStockCritico(p) ? p.stockCritico - p.stock + 1 : 0]) },
    ]);
  };

  return (
    <section>
      <div className="solo-imprimir mb-3">
        <strong>AutoParts CL</strong> · Período: {nombrePeriodo} · Generado: {generado}
      </div>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <h1 className="h3 mb-1">Reportes de ventas e inventario</h1>
          <p className="mb-0" style={{ color: TEXTO_SUAVE }}>
            Las ventas consideran solo órdenes pagadas. El gráfico mensual muestra siempre los últimos 6 meses.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2 no-imprimir">
          <ButtonGroup aria-label="Período del reporte">
            {PERIODOS.map((p) => (
              <ToggleButton key={p.id} id={`periodo-${p.id}`} type="radio" name="periodo" size="sm"
                variant="outline-dark" value={p.id} checked={periodo === p.id}
                onChange={(e) => setPeriodo(e.currentTarget.value)}>{p.nombre}</ToggleButton>
            ))}
          </ButtonGroup>
          <Button size="sm" variant="success" onClick={exportarExcel}>Descargar Excel</Button>
          <Button size="sm" variant="dark" onClick={() => window.print()}>Imprimir / PDF</Button>
        </div>
      </div>

      <Row className="g-3 mb-4">
        {indicadores.map(([titulo, valor, nota]) => (
          <Col xs={6} md={4} xl={2} key={titulo}>
            <Card className="p-3 h-100 shadow-sm border-0">
              <span className="small" style={{ color: TEXTO_SUAVE }}>{titulo}</span>
              <strong className="fs-5 lh-sm my-1">{valor}</strong>
              <small style={{ color: TEXTO_SUAVE }}>{nota}</small>
            </Card>
          </Col>
        ))}
      </Row>

      <Row className="g-4 mb-4">
        <Col xl={7}>
          <Panel titulo="Ingresos por mes" subtitulo="Órdenes pagadas, últimos 6 meses">
            <Columnas filas={meses} formato={formatearPrecio} />
          </Panel>
        </Col>
        <Col xl={5}>
          <Panel titulo="Productos más vendidos" subtitulo={medida === "ingresos" ? "Por ingresos" : "Por unidades"}
            accion={
              <ButtonGroup size="sm" aria-label="Medida de productos" className="no-imprimir">
                {[["ingresos", "$"], ["unidades", "Un."]].map(([id, texto]) => (
                  <ToggleButton key={id} id={`medida-${id}`} type="radio" name="medida" variant="outline-secondary"
                    value={id} checked={medida === id} onChange={(e) => setMedida(e.currentTarget.value)}>
                    {texto}
                  </ToggleButton>
                ))}
              </ButtonGroup>
            }>
            <BarrasHorizontales filas={porProducto} formato={formatoMedida} vacio="Sin ventas en el período." />
          </Panel>
        </Col>
      </Row>

      <Row className="g-4 mb-4">
        <Col lg={4}>
          <Panel titulo="Ingresos por categoría" subtitulo="Participación sobre el total">
            <BarrasHorizontales filas={categorias} formato={montoCorto} vacio="Sin ventas en el período." />
          </Panel>
        </Col>
        <Col lg={4}>
          <Panel titulo="Ingresos por región" subtitulo="Según la dirección de entrega">
            <BarrasHorizontales filas={regiones} formato={montoCorto} vacio="Sin ventas en el período." />
          </Panel>
        </Col>
        <Col lg={4}>
          <Panel titulo="Estado de los pagos" subtitulo="Intentos de compra del período">
            {enPeriodo.length === 0 ? <p className="text-muted mb-0">Sin órdenes en el período.</p> : (
              <>
                <div className="d-flex mb-3" style={{ height: 10, gap: 2 }}>
                  <div style={{ flex: pagadas.length, background: "#198754", borderRadius: 4 }} />
                  {rechazadas.length > 0 && <div style={{ flex: rechazadas.length, background: "#adb5bd", borderRadius: 4 }} />}
                </div>
                <Table size="sm" className="mb-0 small">
                  <tbody>
                    <tr><td>✓ Pagadas</td><td className="text-end fw-semibold">{pagadas.length}</td>
                      <td className="text-end">{formatearPrecio(ingresos)}</td></tr>
                    <tr><td>✕ Rechazadas</td><td className="text-end fw-semibold">{rechazadas.length}</td>
                      <td className="text-end" style={{ color: TEXTO_SUAVE }}>
                        {formatearPrecio(rechazadas.reduce((t, o) => t + o.total, 0))} no cobrados</td></tr>
                  </tbody>
                </Table>
              </>
            )}
          </Panel>
        </Col>
      </Row>

      <Row className="g-4 mb-4">
        <Col xl={7}>
          <Panel titulo="Clientes con más compras" subtitulo="Ranking por monto pagado en el período">
            {mejoresClientes.length === 0 ? <p className="text-muted mb-0">Sin compras en el período.</p> : (
              <Table responsive size="sm" className="mb-0 align-middle small">
                <thead><tr><th>#</th><th>Cliente</th><th className="text-end">Órdenes</th>
                  <th className="text-end">Total</th><th className="text-end">Última compra</th></tr></thead>
                <tbody>
                  {mejoresClientes.map((c, i) => (
                    <tr key={c.correo}>
                      <td>{i + 1}</td>
                      <td>{c.nombre}<div style={{ color: TEXTO_SUAVE }}>{c.correo}</div></td>
                      <td className="text-end">{c.ordenes}</td>
                      <td className="text-end fw-semibold">{formatearPrecio(c.total)}</td>
                      <td className="text-end">{c.ultima ? new Date(c.ultima).toLocaleDateString("es-CL") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </Col>
        <Col xl={5}>
          <Panel titulo="Unidades mínimas para reponer" subtitulo="Para quedar sobre el umbral crítico">
            <BarrasHorizontales filas={reposicion} formato={(v) => `${v} un.`}
              vacio="Todo el inventario está sobre su umbral crítico." />
          </Panel>
        </Col>
      </Row>

      <Panel titulo="Detalle de inventario y ventas" subtitulo="Unidades e ingresos del período por producto">
        <Table responsive hover size="sm" className="align-middle mb-0 small">
          <thead>
            <tr><th>Producto</th><th>Categoría</th><th className="text-end">Vendidas</th><th className="text-end">Ingresos</th>
              <th className="text-end">Stock</th><th className="text-end">Umbral</th><th className="text-end">Reponer</th></tr>
          </thead>
          <tbody>
            {[...productos].sort((a, b) => (ingresosProducto.get(b.id) || 0) - (ingresosProducto.get(a.id) || 0)).map((p) => (
              <tr key={p.id}>
                <th scope="row" className="fw-normal"><Link to={`/admin/productos/${p.id}/detalle`}>{p.nombre}</Link></th>
                <td>{p.categoria}</td>
                <td className="text-end">{unidadesProducto.get(p.id) || 0}</td>
                <td className="text-end">{formatearPrecio(ingresosProducto.get(p.id) || 0)}</td>
                <td className="text-end">{p.stock}</td>
                <td className="text-end">{p.stockCritico}</td>
                <td className="text-end">{esStockCritico(p) ?
                  <Badge bg="danger">{p.stockCritico - p.stock + 1} un.</Badge> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
    </section>
  );
}
