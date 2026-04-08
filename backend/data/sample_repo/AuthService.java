package com.example.service;

import com.example.model.User;
import com.example.security.JwtUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;

/**
 * Service for authentication and authorization management.
 */
@Service
public class AuthService {

    @Autowired
    private AuthenticationManager authManager;

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private RedisTemplate<String, String> redisTemplate;

    /**
     * Authenticates user and returns JWT token.
     */
    public String login(String email, String password) {
        Authentication auth = authManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, password)
        );
        return jwtUtil.generateToken(auth.getName());
    }

    /**
     * Invalidates user JWT token on logout.
     * Bug BUG-004: Token not blacklisted - remains valid after logout
     */
    public void logout(String token) {
        // BUG: Token is not being blacklisted here
        // Just returns without invalidating
        long expiry = jwtUtil.getExpiration(token);
        redisTemplate.opsForValue().set(
                "blacklist:" + token,
                "true",
                expiry,
                TimeUnit.MILLISECONDS
        );
    }

    /**
     * Validates whether a JWT token is still valid.
     */
    public boolean isTokenValid(String token) {
        // Check blacklist
        Boolean blacklisted = redisTemplate.hasKey("blacklist:" + token);
        if (Boolean.TRUE.equals(blacklisted)) {
            return false;
        }
        return jwtUtil.validateToken(token);
    }

    /**
     * Refreshes an expiring JWT token.
     */
    public String refreshToken(String oldToken) {
        if (!isTokenValid(oldToken)) {
            throw new IllegalStateException("Token is invalid or expired");
        }
        String username = jwtUtil.extractUsername(oldToken);
        return jwtUtil.generateToken(username);
    }
}
