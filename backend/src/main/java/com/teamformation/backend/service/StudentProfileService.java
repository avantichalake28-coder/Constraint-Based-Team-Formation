package com.teamformation.backend.service;

import com.teamformation.backend.dto.StudentProfileResponse;
import com.teamformation.backend.dto.UpdateStudentProfileRequest;
import com.teamformation.backend.entity.StudentProfile;
import com.teamformation.backend.entity.User;
import com.teamformation.backend.entity.enums.UserRole;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.exception.ResourceNotFoundException;
import com.teamformation.backend.repository.StudentProfileRepository;
import com.teamformation.backend.repository.UserRepository;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

import static com.teamformation.backend.dto.UpdateStudentProfileRequest.CGPA;
import static com.teamformation.backend.dto.UpdateStudentProfileRequest.DEPARTMENT;
import static com.teamformation.backend.dto.UpdateStudentProfileRequest.FULL_NAME;
import static com.teamformation.backend.dto.UpdateStudentProfileRequest.INTERESTS;
import static com.teamformation.backend.dto.UpdateStudentProfileRequest.SEMESTER;
import static com.teamformation.backend.dto.UpdateStudentProfileRequest.YEAR;

/**
 * Student-owned profile operations. The SRN and email are never editable
 * through the update payload.
 */
@Service
public class StudentProfileService {

    private final StudentProfileRepository studentProfileRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public StudentProfileService(
            StudentProfileRepository studentProfileRepository,
            UserRepository userRepository,
            CurrentUserService currentUserService) {
        this.studentProfileRepository = studentProfileRepository;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public StudentProfileResponse getMyProfile(Authentication authentication) {
        StudentProfile profile = loadOwnProfile(authentication);
        return toResponse(profile);
    }

    @Transactional
    public StudentProfileResponse updateMyProfile(
            Authentication authentication, UpdateStudentProfileRequest request) {
        StudentProfile profile = loadOwnProfile(authentication);
        User user = profile.getUser();
        Instant now = Instant.now();

        if (request.has(FULL_NAME)) {
            String fullName = normalizeNullable(request.getFullName());
            if (fullName == null) {
                throw new BusinessException("Full name must not be blank");
            }
            user.setFullName(fullName);
            user.setUpdatedAt(now);
            userRepository.save(user);
        }
        if (request.has(DEPARTMENT)) {
            profile.setDepartment(normalizeNullable(request.getDepartment()));
        }
        if (request.has(INTERESTS)) {
            profile.setInterests(normalizeNullable(request.getInterests()));
        }
        if (request.has(YEAR)) {
            profile.setYear(request.getYear());
            if (!request.has(SEMESTER)) {
                // Keep the legacy semester field consistent with the academic
                // year. The second semester of that year is the stored value.
                profile.setSemester(request.getYear() == null ? null : request.getYear() * 2);
            }
        }
        if (request.has(SEMESTER)) {
            profile.setSemester(request.getSemester());
            if (!request.has(YEAR)) {
                profile.setYear(StudentProfile.deriveYearFromSemester(request.getSemester()));
            }
        }
        if (request.has("gender")) profile.setGender(request.getGender());
        if (request.has(CGPA)) {
            profile.setCgpa(request.getCgpa());
        }
        profile.setUpdatedAt(now);
        studentProfileRepository.save(profile);
        return toResponse(profile);
    }

    private StudentProfile loadOwnProfile(Authentication authentication) {
        User student = currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT);
        return studentProfileRepository.findByUserId(student.getId())
                .orElseThrow(() -> new ResourceNotFoundException("StudentProfile", "userId", student.getId()));
    }

    private String normalizeNullable(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private StudentProfileResponse toResponse(StudentProfile profile) {
        User user = profile.getUser();
        Integer year = profile.getYear() != null
                ? profile.getYear()
                : StudentProfile.deriveYearFromSemester(profile.getSemester());
        return new StudentProfileResponse(
                profile.getId(),
                profile.getSrn(),
                user.getFullName(),
                user.getFullName(),
                user.getEmail(),
                profile.getDepartment(),
                year,
                profile.getSemester(),
                profile.getCgpa(),
                profile.getGender(),
                profile.getInterests(),
                profile.getCreatedAt(),
                profile.getUpdatedAt());
    }
}
