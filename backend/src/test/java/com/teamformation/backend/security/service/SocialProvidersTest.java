package com.teamformation.backend.security.service;

import com.teamformation.backend.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class SocialProvidersTest {
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final SocialProviders providers = new SocialProviders("google-id","google-secret","github-id","github-secret",
            "http://localhost:5173", new EmailDomainPolicy("example.edu"), builder.build());

    private void token(String endpoint) {
        server.expect(requestTo(endpoint)).andExpect(content().string(org.hamcrest.Matchers.containsString("code_verifier=test-verifier")))
                .andRespond(withSuccess("{\"access_token\":\"provider-token\"}", MediaType.APPLICATION_JSON));
    }

    @Test void googleExchangesCodeForVerifiedIdentity() {
        token("https://oauth2.googleapis.com/token");
        server.expect(requestTo("https://openidconnect.googleapis.com/v1/userinfo")).andExpect(header("Authorization","Bearer provider-token"))
                .andRespond(withSuccess("{\"sub\":\"123\",\"email\":\"S@example.edu\",\"email_verified\":true}", MediaType.APPLICATION_JSON));
        assertThat(providers.exchange("google","code","test-verifier")).isEqualTo(new SocialProviders.Identity("google","123","s@example.edu"));
        server.verify();
    }

    @Test void githubAcceptsVerifiedCollegeAddressEvenWhenPrivateAndSecondary() {
        token("https://github.com/login/oauth/access_token");
        server.expect(requestTo("https://api.github.com/user")).andRespond(withSuccess("{\"id\":123}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.github.com/user/emails?per_page=100")).andRespond(withSuccess("""
                [{"email":"private@other.org","primary":true,"verified":true},{"email":"s@example.edu","verified":true}]
                """, MediaType.APPLICATION_JSON));
        assertThat(providers.exchange("github","code","test-verifier")).isEqualTo(new SocialProviders.Identity("github","123","s@example.edu"));
        server.verify();
    }

    @Test void unverifiedGoogleEmailCannotSignIn() {
        token("https://oauth2.googleapis.com/token");
        server.expect(requestTo("https://openidconnect.googleapis.com/v1/userinfo"))
                .andRespond(withSuccess("{\"sub\":\"123\",\"email\":\"S@example.edu\",\"email_verified\":false}",MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> providers.exchange("google","code","test-verifier")).isInstanceOf(BusinessException.class);
    }

    @Test void authorizationIncludesProviderSpecificCallbackStateAndPkce() {
        for (String provider : new String[]{"github","google"}) {
            assertThat(providers.authorizationUrl(provider,"browser-state","challenge"))
                    .contains("/auth/callback/"+provider, "code_challenge_method=S256", "code_challenge=challenge", "state=browser-state")
                    .doesNotContain("secret");
        }
    }
}
