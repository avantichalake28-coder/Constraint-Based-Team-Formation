package com.teamformation.backend.security.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.teamformation.backend.exception.BusinessException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;
import java.util.Arrays;
import java.util.Locale;

@Component
public class SocialProviders {
    record Client(String id, String secret, String authorize, String token, String scope) {}
    public record Identity(String provider, String subject, String email) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Token(String access_token) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record GoogleUser(String sub, String email, boolean email_verified) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record GithubUser(Long id) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Mail(String email, Boolean verified, Boolean primary) {}

    private final Client google;
    private final Client github;
    private final String frontend;
    private final EmailDomainPolicy domain;
    private final RestClient http;

    @Autowired
    public SocialProviders(@Value("${GOOGLE_CLIENT_ID:}") String googleId,
            @Value("${GOOGLE_CLIENT_SECRET:}") String googleSecret,
            @Value("${GITHUB_CLIENT_ID:}") String githubId,
            @Value("${GITHUB_CLIENT_SECRET:}") String githubSecret,
            @Value("${OAUTH_FRONTEND_URL:http://localhost:5173}") String frontend, EmailDomainPolicy domain) {
        this(googleId, googleSecret, githubId, githubSecret, frontend, domain, providerClient());
    }

    SocialProviders(String googleId, String googleSecret, String githubId, String githubSecret,
            String frontend, EmailDomainPolicy domain, RestClient http) {
        this.google = new Client(googleId, googleSecret, "https://accounts.google.com/o/oauth2/v2/auth",
                "https://oauth2.googleapis.com/token", "openid email");
        this.github = new Client(githubId, githubSecret, "https://github.com/login/oauth/authorize",
                "https://github.com/login/oauth/access_token", "user:email");
        this.frontend = frontend.replaceAll("/+$", "");
        this.domain = domain;
        this.http = http;
    }

    private static RestClient providerClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(15000);
        return RestClient.builder().requestFactory(factory).build();
    }

    private Client client(String provider) {
        Client selected = switch (provider) {
            case "google" -> google;
            case "github" -> github;
            default -> throw new BusinessException("Unknown sign-in provider.");
        };
        if (selected.id().isBlank() || selected.secret().isBlank())
            throw new BusinessException("This sign-in provider needs to be configured by the administrator.", HttpStatus.SERVICE_UNAVAILABLE);
        return selected;
    }

    private String redirect(String provider) { return frontend + "/auth/callback/" + provider; }

    public String authorizationUrl(String provider, String state, String challenge) {
        Client client = client(provider);
        return UriComponentsBuilder.fromUriString(client.authorize()).queryParam("client_id", client.id())
                .queryParam("redirect_uri", redirect(provider)).queryParam("response_type", "code")
                .queryParam("scope", client.scope()).queryParam("state", state)
                .queryParam("code_challenge", challenge).queryParam("code_challenge_method", "S256")
                .build().encode().toUriString();
    }

    public Identity exchange(String provider, String code, String verifier) {
        Client client = client(provider);
        var form = new LinkedMultiValueMap<String, String>();
        form.add("client_id", client.id());
        form.add("client_secret", client.secret());
        form.add("code", code);
        form.add("grant_type", "authorization_code");
        form.add("redirect_uri", redirect(provider));
        form.add("code_verifier", verifier);
        try {
            Token token = http.post().uri(client.token()).accept(MediaType.APPLICATION_JSON)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(Token.class);
            if (token == null || token.access_token() == null || token.access_token().isBlank())
                throw new BusinessException("Authorization expired or was declined. Start sign-in again.");
            if (provider.equals("google")) {
                GoogleUser user = get("https://openidconnect.googleapis.com/v1/userinfo", token, GoogleUser.class);
                if (user != null && user.sub() != null && !user.sub().isBlank() && user.email_verified() && domain.isAllowed(user.email()))
                    return new Identity(provider, user.sub(), user.email().toLowerCase(Locale.ROOT));
            } else {
                GithubUser user = get("https://api.github.com/user", token, GithubUser.class);
                Mail[] emails = get("https://api.github.com/user/emails?per_page=100", token, Mail[].class);
                if (user != null && user.id() != null && emails != null) {
                    var selected = Arrays.stream(emails).filter(m -> Boolean.TRUE.equals(m.verified()) && domain.isAllowed(m.email()))
                            .sorted((a,b) -> Boolean.compare(Boolean.TRUE.equals(b.primary()), Boolean.TRUE.equals(a.primary()))).findFirst();
                    if (selected.isPresent()) return new Identity(provider, user.id().toString(), selected.get().email().toLowerCase(Locale.ROOT));
                }
            }
        } catch (RestClientException ex) {
            throw new BusinessException("Could not verify the provider response. Please try signing in again.", HttpStatus.BAD_GATEWAY);
        }
        throw new BusinessException("Choose a provider account with a verified @" + domain.getAllowedDomain() + " email address.");
    }

    private <T> T get(String url, Token token, Class<T> type) {
        return http.get().uri(url).headers(headers -> headers.setBearerAuth(token.access_token()))
                .accept(MediaType.APPLICATION_JSON).retrieve().body(type);
    }
}
