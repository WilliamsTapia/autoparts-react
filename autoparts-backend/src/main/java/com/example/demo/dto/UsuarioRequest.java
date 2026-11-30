package com.example.demo.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Las anotaciones documentan las reglas en Swagger. La validación la aplica
 * UsuarioService, que responde 400 con el mensaje del error.
 */
@Schema(description = "Datos para registrar o actualizar un usuario")
public record UsuarioRequest(
        @Schema(description = "RUN sin puntos ni guion, con dígito verificador válido", example = "123456785")
        @NotBlank(message = "El RUN es obligatorio")
        @Pattern(regexp = "[0-9]{6,8}[0-9Kk]", message = "El RUN va sin puntos ni guion")
        String run,

        @Schema(description = "Nombre del usuario", example = "Franco")
        @NotBlank(message = "El nombre es obligatorio")
        String nombre,

        @Schema(description = "Apellidos del usuario", example = "Pérez González")
        @NotBlank(message = "Los apellidos son obligatorios")
        String apellidos,

        @Schema(description = "Correo electrónico del usuario", example = "franco@duoc.cl")
        @NotBlank(message = "El correo electrónico es obligatorio")
        @Email(message = "El correo electrónico debe tener un formato válido")
        String correo,

        @Schema(description = "Fecha de nacimiento en formato YYYY-MM-DD", example = "1998-05-14")
        String fechaNacimiento,

        @Schema(description = "Tipo de usuario. Solo lo usa el administrador; el registro público asigna Cliente",
                example = "Cliente", allowableValues = {"Cliente", "Vendedor", "Administrador"})
        String tipoUsuario,

        @Schema(description = "Región de residencia", example = "Región Metropolitana")
        String region,

        @Schema(description = "Comuna de residencia", example = "Maipú")
        String comuna,

        @Schema(description = "Dirección postal", example = "Av. Pajaritos 1234")
        String direccion,

        @Schema(description = "Contraseña de 8 caracteres como mínimo. Obligatoria al crear; al editar, vacía conserva la actual",
                example = "ClaveSegura2026")
        @Size(min = 8, max = 72, message = "La contraseña requiere entre 8 y 72 caracteres")
        String contrasena
) {
}