package com.teamformation.backend.controller;

import com.teamformation.backend.common.ApiResponse;
import com.teamformation.backend.dto.StudentSkillResponse;
import com.teamformation.backend.dto.UpdateStudentSkillsRequest;
import com.teamformation.backend.service.StudentSkillService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Controller for the logged-in student's skills under /api/student/skills.
 */
@RestController
@RequestMapping("/api/student/skills")
public class StudentSkillsController {

    private final StudentSkillService studentSkillService;

    public StudentSkillsController(StudentSkillService studentSkillService) {
        this.studentSkillService = studentSkillService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<StudentSkillResponse>>> getMySkills(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                studentSkillService.getMySkills(authentication), "Student skills retrieved successfully"));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<List<StudentSkillResponse>>> replaceMySkills(
            Authentication authentication, @Valid @RequestBody UpdateStudentSkillsRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                studentSkillService.replaceMySkills(authentication, request), "Student skills replaced successfully"));
    }
}
