package com.example.demo.service;

import com.example.demo.dto.AuthResponse;
import com.example.demo.model.AppRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

@Service
public class JwtService {
    /** Claim con el momento (segundos epoch) en que el usuario ingresó su contraseña. */
    public static final String CLAIM_INICIO_SESION = "auth_time";

    private final JwtEncoder jwtEncoder;
    private final Duration expiration;

    public JwtService(
            JwtEncoder jwtEncoder,
            @Value("${app.jwt.expiration:PT1H}") Duration expiration) {
        this.jwtEncoder = jwtEncoder;
        this.expiration = expiration;
    }

    /** Token de un inicio de sesión nuevo: la sesión empieza ahora. */
    public AuthResponse createToken(String username, AppRole role) {
        return createToken(username, role, Instant.now());
    }

    /**
     * Token renovado: conserva el inicio de sesión original para que la
     * renovación no pueda extender la sesión indefinidamente.
     */
    public AuthResponse createToken(String username, AppRole role, Instant inicioSesion) {
        Instant issuedAt = Instant.now();
        Instant expiresAt = issuedAt.plus(expiration);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("autoparts")
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .subject(username)
                .claim("scope", role.name())
                .claim(CLAIM_INICIO_SESION, inicioSesion.getEpochSecond())
                .build();

        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthResponse(token, "Bearer", expiresAt, role.name());
    }
}
