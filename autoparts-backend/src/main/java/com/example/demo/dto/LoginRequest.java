package com.example.demo.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "Credenciales de acceso para iniciar sesión")
public record LoginRequest(
        @Schema(description = "Correo con el que se registró el usuario", example = "admin@duoc.cl")
        @NotBlank(message = "El nombre de usuario es obligatorio")
        String username,

        @Schema(description = "Contraseña del usuario (8 caracteres como mínimo)", example = "ClaveSegura2026")
        @NotBlank(message = "La contraseña es obligatoria")
        String password
) {
}