package com.example.demo.service;

import com.example.demo.dto.OrdenRequest;
import com.example.demo.model.AppRole;
import com.example.demo.model.AppUser;
import com.example.demo.model.Entrega;
import com.example.demo.model.Producto;
import com.example.demo.repository.AppUserRepository;
import com.example.demo.repository.BoletaRepository;
import com.example.demo.repository.ProductoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Datos de demostración para la presentación (solo con app.demo.datos=true, perfil local).
 * Crea a los vendedores y clientes del grupo y un historial de compras con varios
 * productos para que los reportes del administrador muestren información desde el inicio.
 * Se ejecuta después de los demás inicializadores y no repite los datos si ya existen.
 */
@Component
public class DemoDataInitializer {
    private static final Logger log = LoggerFactory.getLogger(DemoDataInitializer.class);

    private record Persona(String correo, String run, String nombre, String apellidos, AppRole rol,
            String region, String comuna, String direccion) {}

    private record Compra(String correo, int diasAtras, boolean aprobado, Map<String, Integer> productos) {}

    private static final List<Persona> PERSONAS = List.of(
            new Persona("fr.ancamil@duoc.cl", "208453173", "Francisco", "Ancamil", AppRole.VENDEDOR,
                    "Maule", "Talca", "1 Norte 1150"),
            new Persona("fe.arcep@duoc.cl", "203917260", "Felipe", "Arce", AppRole.VENDEDOR,
                    "Región Metropolitana", "Santiago", "Av. España 8"),
            new Persona("wil.tapia@duoc.cl", "210674837", "Williams", "Tapia", AppRole.CLIENTE,
                    "Maule", "Talca", "2 Sur 1340"),
            new Persona("camila.rojas@gmail.com", "192845610", "Camila", "Rojas", AppRole.CLIENTE,
                    "Región Metropolitana", "Providencia", "Av. Providencia 2150"),
            new Persona("diego.munoz@gmail.com", "187362903", "Diego", "Muñoz", AppRole.CLIENTE,
                    "Valparaíso", "Viña del Mar", "Av. Libertad 920"),
            new Persona("valentina.soto@gmail.com", "20517348K", "Valentina", "Soto", AppRole.CLIENTE,
                    "Biobío", "Concepción", "Barros Arana 455"));

    private static final List<Compra> COMPRAS = List.of(
            new Compra("wil.tapia@duoc.cl", 150, true, Map.of("ACE-001", 2, "FIL-001", 2, "FIL-002", 1)),
            new Compra("camila.rojas@gmail.com", 140, true, Map.of("NEU-001", 4)),
            new Compra("diego.munoz@gmail.com", 128, true, Map.of("FRE-001", 2, "FRE-002", 2)),
            new Compra("valentina.soto@gmail.com", 115, true, Map.of("BAT-001", 1, "LUZ-001", 1)),
            new Compra("wil.tapia@duoc.cl", 100, true, Map.of("SUS-001", 2, "FRE-001", 1)),
            new Compra("diego.munoz@gmail.com", 92, false, Map.of("ACE-001", 3, "FIL-001", 3)),
            new Compra("camila.rojas@gmail.com", 80, true, Map.of("FIL-001", 2, "FIL-002", 2, "ACE-001", 1)),
            new Compra("valentina.soto@gmail.com", 68, true, Map.of("NEU-001", 2, "FRE-001", 2)),
            new Compra("wil.tapia@duoc.cl", 55, true, Map.of("BAT-001", 1, "FIL-002", 1)),
            new Compra("diego.munoz@gmail.com", 44, true, Map.of("FRE-002", 2, "FRE-001", 2, "FIL-001", 1)),
            new Compra("camila.rojas@gmail.com", 33, true, Map.of("SUS-001", 2, "NEU-001", 4)),
            new Compra("valentina.soto@gmail.com", 24, true, Map.of("ACE-001", 2, "FIL-001", 2)),
            new Compra("wil.tapia@duoc.cl", 15, true, Map.of("NEU-001", 4, "FRE-001", 2)),
            new Compra("diego.munoz@gmail.com", 9, false, Map.of("BAT-001", 2)),
            new Compra("camila.rojas@gmail.com", 5, true, Map.of("FIL-002", 3, "FIL-001", 3, "ACE-001", 2)),
            new Compra("wil.tapia@duoc.cl", 2, true, Map.of("FRE-002", 1, "FRE-001", 1, "FIL-001", 1)));

    private final AppUserRepository usuarios;
    private final ProductoRepository productos;
    private final BoletaRepository boletas;
    private final OrdenService ordenes;
    private final PasswordEncoder encoder;
    private final boolean activo;
    private final String claveVendedor;
    private final String claveCliente;

    public DemoDataInitializer(AppUserRepository usuarios, ProductoRepository productos, BoletaRepository boletas,
            OrdenService ordenes, PasswordEncoder encoder,
            @Value("${app.demo.datos:false}") boolean activo,
            @Value("${app.demo.clave-vendedor:AutoPartsVendedor2026}") String claveVendedor,
            @Value("${app.demo.clave-cliente:AutoPartsCliente2026}") String claveCliente) {
        this.usuarios = usuarios;
        this.productos = productos;
        this.boletas = boletas;
        this.ordenes = ordenes;
        this.encoder = encoder;
        this.activo = activo;
        this.claveVendedor = claveVendedor;
        this.claveCliente = claveCliente;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void cargar() {
        if (!activo) return;
        PERSONAS.forEach(this::asegurarPersona);

        var williams = usuarios.findByUsernameIgnoreCase("wil.tapia@duoc.cl");
        if (williams.isEmpty() || boletas.existsByCompradorId(williams.get().getId())) return;

        Map<String, Producto> porCodigo = productos.findAll().stream()
                .collect(Collectors.toMap(Producto::getCodigo, Function.identity(), (a, b) -> a));
        int creadas = 0;
        for (var compra : COMPRAS) {
            if (registrar(compra, porCodigo)) creadas++;
        }
        log.info("Datos de demostración: {} compras registradas", creadas);
    }

    private void asegurarPersona(Persona p) {
        var existente = usuarios.findByUsernameIgnoreCase(p.correo());
        if (existente.isPresent()) {
            var usuario = existente.get();
            if (usuario.getRole() != p.rol() && usuario.getRole() != AppRole.ADMIN) {
                usuario.setRole(p.rol());
                usuarios.save(usuario);
            }
            return;
        }
        if (usuarios.findByRun(p.run()).isPresent()) {
            log.warn("Datos de demostración: el RUN {} ya está en uso, se omite {}", p.run(), p.correo());
            return;
        }
        var clave = p.rol() == AppRole.VENDEDOR ? claveVendedor : claveCliente;
        var usuario = new AppUser(p.correo(), encoder.encode(clave), p.rol());
        usuario.setRun(p.run());
        usuario.setNombre(p.nombre());
        usuario.setApellidos(p.apellidos());
        usuario.setFechaNacimiento("");
        usuario.setRegion(p.region());
        usuario.setComuna(p.comuna());
        usuario.setDireccion(p.direccion());
        usuarios.save(usuario);
    }

    private boolean registrar(Compra compra, Map<String, Producto> porCodigo) {
        var persona = PERSONAS.stream().filter(p -> p.correo().equals(compra.correo())).findFirst().orElseThrow();
        if (usuarios.findByUsernameIgnoreCase(compra.correo()).isEmpty()) return false;
        var items = new ArrayList<OrdenRequest.Item>();
        compra.productos().forEach((codigo, cantidad) -> {
            var producto = porCodigo.get(codigo);
            if (producto != null && producto.getStock() >= cantidad) {
                items.add(new OrdenRequest.Item(producto.getId(), cantidad));
            }
        });
        if (items.isEmpty()) return false;
        var entrega = new Entrega(persona.nombre(), persona.apellidos(), persona.correo(), persona.direccion(),
                "", persona.region(), persona.comuna(), "");
        var orden = ordenes.crear(new OrdenRequest(entrega, items, compra.aprobado()), compra.correo());
        orden.setFecha(Instant.now().minus(Duration.ofDays(compra.diasAtras())).minus(Duration.ofHours(compra.diasAtras() % 9)));
        boletas.save(orden);
        return true;
    }
}
