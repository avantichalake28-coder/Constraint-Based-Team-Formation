package com.teamformation.backend.security.service;

import com.teamformation.backend.entity.User;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.repository.UserRepository;
import com.teamformation.backend.security.authentication.JwtService;
import com.teamformation.backend.security.dto.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DuplicateKeyException;
import java.sql.Timestamp;
import java.time.Instant;

@Service
public class SocialAccounts {
    public record Result(String action, String ticket, String email, LoginResponse login) {}
    record Challenge(String provider, String subject, String email, String action) {}
    private final JdbcTemplate db;
    private final UserRepository users;
    private final RegistrationService registration;
    private final AuthenticationService authentication;
    private final JwtService jwt;
    private final SecureTokenGenerator tokens;

    public SocialAccounts(JdbcTemplate db, UserRepository users, RegistrationService registration,
            AuthenticationService authentication, JwtService jwt, SecureTokenGenerator tokens) {
        this.db = db; this.users = users; this.registration = registration;
        this.authentication = authentication; this.jwt = jwt; this.tokens = tokens;
    }

    @Transactional
    public Result identify(SocialProviders.Identity identity, boolean register) {
        String subject = TokenHasher.sha256Hex(identity.subject());
        var linked = db.queryForList("SELECT user_id FROM social_identities WHERE provider=? AND subject_hash=?",
                Long.class, identity.provider(), subject);
        if (!linked.isEmpty()) {
            User user = users.findById(linked.getFirst()).orElseThrow();
            if (!user.isActive()) return new Result("verify", null, user.getEmail(), null);
            return signedIn(new LoginResponse(jwt.generateAccessToken(user), "Bearer", JwtService.ACCESS_TOKEN_SECONDS));
        }
        boolean existing = users.existsByEmailIgnoreCase(identity.email());
        if (!existing && !register) throw new BusinessException("Create a SkillMatch account on the registration page first.");
        String action = existing ? "link" : "register";
        String ticket = tokens.generate();
        db.update("DELETE FROM social_challenges WHERE expires_at <= CURRENT_TIMESTAMP");
        db.update("INSERT INTO social_challenges(token_hash,provider,subject_hash,email,action,expires_at) VALUES (?,?,?,?,?,?)",
                TokenHasher.sha256Hex(ticket), identity.provider(), subject, identity.email(), action,
                Timestamp.from(Instant.now().plusSeconds(600)));
        return new Result(action, ticket, identity.email(), null);
    }

    @Transactional
    public Result finish(String ticket, String name, String srn, String password, boolean terms) {
        String hash = TokenHasher.sha256Hex(ticket);
        var challenges = db.query("SELECT provider,subject_hash,email,action FROM social_challenges WHERE token_hash=? AND expires_at>CURRENT_TIMESTAMP FOR UPDATE",
                (rs, row) -> new Challenge(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)), hash);
        if (challenges.isEmpty()) throw new BusinessException("This request expired. Start sign-in again.");
        Challenge c = challenges.getFirst();
        Long userId;
        Result result;
        if (c.action().equals("link")) {
            if (password == null || password.isBlank()) throw new BusinessException("Enter your SkillMatch password to connect this account.");
            LoginResponse login = authentication.login(new LoginRequest(c.email(), password));
            userId = users.findByEmailIgnoreCase(c.email()).orElseThrow().getId();
            result = signedIn(login);
        } else {
            if (!terms || name == null || name.isBlank() || srn == null || srn.isBlank())
                throw new BusinessException("Enter your name and SRN and accept the terms to register.");
            if (password == null || password.length() < 10 || password.length() > 72)
                throw new BusinessException("Choose a backup password between 10 and 72 characters.");
            userId = registration.register(new RegisterRequest(name.trim(), c.email(), password, srn)).id();
            result = new Result("verify", null, c.email(), null);
        }
        try {
            db.update("INSERT INTO social_identities(provider,subject_hash,user_id) VALUES (?,?,?)", c.provider(), c.subject(), userId);
        } catch (DuplicateKeyException ex) {
            throw new BusinessException("A provider account is already connected. Restart sign-in using the connected account.");
        }
        db.update("DELETE FROM social_challenges WHERE token_hash=?", hash);
        return result;
    }

    private Result signedIn(LoginResponse login) { return new Result("login", null, null, login); }
}
