package com.teamformation.backend.controller;

import com.teamformation.backend.common.ApiResponse;
import com.teamformation.backend.security.service.SocialAccounts;
import com.teamformation.backend.security.service.SocialProviders;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth/social")
public class SocialAuthController {
    public record Start(@NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String state,
                        @NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String challenge) {}
    public record Exchange(@NotBlank @Size(max=2048) String code,
                           @NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String verifier, boolean register) {}
    public record Finish(@NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String ticket,
                         @Size(max=150) String name, @Size(max=50) String srn,
                         @Size(max=256) String password, boolean terms) {}

    private final SocialProviders providers;
    private final SocialAccounts accounts;

    public SocialAuthController(SocialProviders providers, SocialAccounts accounts) {
        this.providers = providers; this.accounts = accounts;
    }

    @PostMapping("/{provider}/start")
    public ApiResponse<String> start(@PathVariable String provider, @Valid @RequestBody Start request) {
        return ApiResponse.success(providers.authorizationUrl(provider, request.state(), request.challenge()), "Continue with provider");
    }

    @PostMapping("/{provider}/exchange")
    public ApiResponse<SocialAccounts.Result> exchange(@PathVariable String provider, @Valid @RequestBody Exchange request) {
        var identity = providers.exchange(provider, request.code(), request.verifier());
        return ApiResponse.success(accounts.identify(identity, request.register()), "Identity verified");
    }

    @PostMapping("/finish")
    public ApiResponse<SocialAccounts.Result> finish(@Valid @RequestBody Finish request) {
        return ApiResponse.success(accounts.finish(request.ticket(), request.name(), request.srn(), request.password(), request.terms()), "Completed");
    }
}
