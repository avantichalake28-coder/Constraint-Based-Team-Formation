package com.teamformation.backend.controller;

import com.teamformation.backend.common.ApiResponse;
import com.teamformation.backend.dto.StudentProfileResponse;
import com.teamformation.backend.dto.UpdateStudentProfileRequest;
import com.teamformation.backend.service.StudentProfileService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Stable student-profile resource path. These endpoints are aliases for the
 * original {@code /api/v1/students/me} resource and use the exact same
 * identity scoping and validation.
 */
@RestController
@RequestMapping("/api/student/profile")
public class StudentProfileController {

    private final StudentProfileService studentProfileService;

    public StudentProfileController(StudentProfileService studentProfileService) {
        this.studentProfileService = studentProfileService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<StudentProfileResponse>> getMyProfile(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                studentProfileService.getMyProfile(authentication), "Student profile retrieved successfully"));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<StudentProfileResponse>> updateMyProfile(
            Authentication authentication, @Valid @RequestBody UpdateStudentProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                studentProfileService.updateMyProfile(authentication, request), "Student profile updated successfully"));
    }

    @PatchMapping
    public ResponseEntity<ApiResponse<StudentProfileResponse>> patchMyProfile(
            Authentication authentication, @Valid @RequestBody UpdateStudentProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                studentProfileService.updateMyProfile(authentication, request), "Student profile updated successfully"));
    }
}
