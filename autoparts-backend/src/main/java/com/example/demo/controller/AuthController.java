package com.example.demo.controller;


import com.example.demo.dto.*;
import com.example.demo.model.AppUser;
import com.example.demo.service.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService auth;
    private final UsuarioService usuarios;

    public AuthController(AuthService auth, UsuarioService usuarios) {
        this.auth = auth;
        this.usuarios = usuarios;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Registra un cliente", description = "El servidor asigna siempre el rol CLIENTE.")
    public void registrar(@RequestBody UsuarioRequest datos) {
        usuarios.crear(datos, true);
    }

    @PostMapping("/login")
    @Operation(summary = "Inicia sesión", description = "Verifica las credenciales y emite un token JWT con vencimiento.")
    public AuthResponse login(@RequestBody LoginRequest datos) {
        return auth.login(datos.username(), datos.password());
    }

    @PostMapping("/refresh")
    @SecurityRequirement(name = "JWT")
    @Operation(summary = "Renueva el token",
            description = "Recibe un token vigente y entrega uno nuevo con otra hora de vencimiento. "
                    + "La sesión no se puede renovar más allá de su duración máxima (8 horas).")
    public AuthResponse renovar(@AuthenticationPrincipal Jwt jwt) {
        return auth.renovar(jwt);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "JWT")
    @Operation(summary = "Perfil de la sesión", description = "Devuelve los datos del usuario dueño del token.")
    public AppUser perfil(Principal principal) {
        return usuarios.porCorreo(principal.getName());
    }
}
