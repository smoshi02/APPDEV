package com.smoshi.ws.controller;

import com.smoshi.ws.model.User;
import com.smoshi.ws.repository.UserRepository;
import com.smoshi.ws.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtil               jwtUtil;
    private final UserRepository        userRepository;
    private final PasswordEncoder       passwordEncoder;

    public AuthController(AuthenticationManager authenticationManager,
                          JwtUtil jwtUtil,
                          UserRepository userRepository,
                          PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.jwtUtil               = jwtUtil;
        this.userRepository        = userRepository;
        this.passwordEncoder       = passwordEncoder;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@RequestBody RegisterRequest req) {

        if (userRepository.existsByUsername(req.getUsername())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Username already taken"));
        }

        User user = new User(
            req.getUsername(),
            passwordEncoder.encode(req.getPassword()),
            req.getAvatar()
        );
        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getUsername());
        return ResponseEntity.ok(Map.of(
            "token",    token,
            "username", user.getUsername(),
            "avatar",   user.getAvatar() != null ? user.getAvatar() : ""
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, String>> login(@RequestBody LoginRequest req) {

        try {
            authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                    req.getUsername(), req.getPassword()
                )
            );
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid credentials"));
        }

        User user = userRepository.findByUsername(req.getUsername()).orElseThrow();
        String token = jwtUtil.generateToken(user.getUsername());

        return ResponseEntity.ok(Map.of(
            "token",    token,
            "username", user.getUsername(),
            "avatar",   user.getAvatar() != null ? user.getAvatar() : ""
        ));
    }


    public static class LoginRequest {
        private String username;
        private String password;
        public String getUsername() { return username; }
        public void   setUsername(String u) { this.username = u; }
        public String getPassword() { return password; }
        public void   setPassword(String p) { this.password = p; }
    }

    public static class RegisterRequest {
        private String username;
        private String password;
        private String avatar;
        public String getUsername() { return username; }
        public void   setUsername(String u) { this.username = u; }
        public String getPassword() { return password; }
        public void   setPassword(String p) { this.password = p; }
        public String getAvatar()   { return avatar; }
        public void   setAvatar(String a)   { this.avatar = a; }
    }
}