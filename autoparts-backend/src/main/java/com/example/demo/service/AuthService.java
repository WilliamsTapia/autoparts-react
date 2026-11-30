package com.example.demo.service;

import com.example.demo.dto.AuthResponse;
import com.example.demo.model.AppUser;
import com.example.demo.repository.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;


@Service
public class AuthService {
    private final AppUserRepository appUserRepository;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final Duration sesionMaxima;

    public AuthService(
            AppUserRepository appUserRepository,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            @Value("${app.jwt.sesion-maxima:PT8H}") Duration sesionMaxima) {
        this.appUserRepository = appUserRepository;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.sesionMaxima = sesionMaxima;
    }

    public AuthResponse login(String username, String password) {
        if (username == null || password == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas");
        }

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(username.trim(), password));
        } catch (BadCredentialsException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas");
        }
        AppUser user = appUserRepository.findByUsernameIgnoreCase(username.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas"));
        return jwtService.createToken(user.getUsername(), user.getRole());
    }

    /**
     * Renueva un token vigente. Spring Security ya verificó la firma, el emisor,
     * el vencimiento y que el rol del token coincida con la base de datos.
     * Aquí se revisa que la sesión no supere su duración máxima.
     */
    public AuthResponse renovar(Jwt jwt) {
        AppUser user = appUserRepository.findByUsernameIgnoreCase(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sesión inválida"));
        Instant inicioSesion = inicioSesion(jwt);
        if (inicioSesion.plus(sesionMaxima).isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "La sesión superó su duración máxima. Vuelve a iniciar sesión.");
        }
        return jwtService.createToken(user.getUsername(), user.getRole(), inicioSesion);
    }

    private Instant inicioSesion(Jwt jwt) {
        Object valor = jwt.getClaims().get(JwtService.CLAIM_INICIO_SESION);
        if (valor instanceof Number segundos) return Instant.ofEpochSecond(segundos.longValue());
        if (valor instanceof Instant instante) return instante;
        return jwt.getIssuedAt() != null ? jwt.getIssuedAt() : Instant.EPOCH;
    }
}
