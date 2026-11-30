package com.teamformation.backend.controller;

import com.teamformation.backend.common.ApiResponse;
import com.teamformation.backend.service.TeamReviewService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/formation-jobs/{jobId}")
public class TeamReviewController {
    private final TeamReviewService service;

    public TeamReviewController(TeamReviewService service) { this.service = service; }

    @PostMapping("/review")
    public ApiResponse<TeamReviewService.Review> review(Authentication auth, @PathVariable Long projectId,
            @PathVariable Long jobId, @RequestBody(required = false) TeamReviewService.ReviewRequest request) {
        return ApiResponse.success(service.review(auth, projectId, jobId, request, false), "Assignment checked");
    }

    @PostMapping("/publish")
    public ApiResponse<TeamReviewService.Review> publish(Authentication auth, @PathVariable Long projectId,
            @PathVariable Long jobId, @RequestBody(required = false) TeamReviewService.ReviewRequest request) {
        return ApiResponse.success(service.review(auth, projectId, jobId, request, true), "Assignment published");
    }
}
