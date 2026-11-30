package com.teamformation.backend.service;

import com.teamformation.backend.dto.StudentSkillRequest;
import com.teamformation.backend.dto.StudentSkillResponse;
import com.teamformation.backend.dto.UpdateStudentSkillsRequest;
import com.teamformation.backend.entity.Skill;
import com.teamformation.backend.entity.StudentProfile;
import com.teamformation.backend.entity.StudentSkill;
import com.teamformation.backend.entity.User;
import com.teamformation.backend.entity.enums.UserRole;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.exception.ResourceNotFoundException;
import com.teamformation.backend.repository.ProjectRepository;
import com.teamformation.backend.repository.ProjectRosterRepository;
import com.teamformation.backend.repository.SkillRepository;
import com.teamformation.backend.repository.StudentProfileRepository;
import com.teamformation.backend.repository.StudentSkillRepository;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Student skill selection from the master catalogue. Every PUT replaces
 * the whole set atomically inside a transaction.
 */
@Service
public class StudentSkillService {

    private final StudentSkillRepository studentSkillRepository;
    private final StudentProfileRepository studentProfileRepository;
    private final SkillRepository skillRepository;
    private final ProjectRosterRepository projectRosterRepository;
    private final ProjectRepository projectRepository;
    private final CurrentUserService currentUserService;

    public StudentSkillService(
            StudentSkillRepository studentSkillRepository,
            StudentProfileRepository studentProfileRepository,
            SkillRepository skillRepository,
            ProjectRosterRepository projectRosterRepository,
            ProjectRepository projectRepository,
            CurrentUserService currentUserService) {
        this.studentSkillRepository = studentSkillRepository;
        this.studentProfileRepository = studentProfileRepository;
        this.skillRepository = skillRepository;
        this.projectRosterRepository = projectRosterRepository;
        this.projectRepository = projectRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public List<StudentSkillResponse> getMySkills(Authentication authentication) {
        StudentProfile profile = loadOwnProfile(authentication);
        List<StudentSkill> skills = studentSkillRepository.findByStudentId(profile.getUser().getId());
        if (skills.isEmpty()) {
            skills = studentSkillRepository.findByStudentProfileId(profile.getId());
        }
        return skills.stream()
                .sorted(Comparator.comparing(skill -> skill.getSkill().getName()))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public List<StudentSkillResponse> replaceMySkills(
            Authentication authentication, UpdateStudentSkillsRequest request) {
        StudentProfile profile = loadOwnProfile(authentication);
        User student = profile.getUser();

        // Serialise this replacement with formation input loading for every
        // project the student is rostered on. Rows are locked in ascending id
        // order so two concurrent skill updates cannot deadlock each other, and
        // T1 always takes a single project lock, so no cycle is possible.
        lockRosteredProjects(student.getId());

        List<StudentSkillRequest> requested = request.skills() != null ? request.skills() : List.of();

        Set<Long> seen = new LinkedHashSet<>();
        for (StudentSkillRequest item : requested) {
            Long skillId = item.resolvedSkillId();
            if (skillId == null) {
                throw new BusinessException("Skill id is required");
            }
            if (item.proficiency() == null || item.proficiencyLevel() == null) {
                throw new BusinessException("Proficiency is required");
            }
            int level = item.proficiencyLevel();
            if (level < 1 || level > 5 || StudentSkill.toProficiency(level) != item.proficiency()) {
                throw new BusinessException("Choose a consistent skill proficiency between 1 and 5");
            }
            if (!seen.add(skillId)) {
                throw new BusinessException("Duplicate skill id in request: " + skillId);
            }
        }

        Map<Long, Skill> skills = new LinkedHashMap<>();
        List<Long> missing = new ArrayList<>();
        for (Long skillId : seen) {
            skillRepository.findById(skillId).ifPresentOrElse(
                    skill -> skills.put(skillId, skill),
                    () -> missing.add(skillId));
        }
        if (!missing.isEmpty()) {
            throw new BusinessException("Unknown skill ids: " + missing);
        }

        studentSkillRepository.deleteByStudentId(student.getId());
        studentSkillRepository.deleteByStudentProfileId(profile.getId());

        List<StudentSkill> saved = new ArrayList<>();
        for (StudentSkillRequest item : requested) {
            saved.add(studentSkillRepository.save(
                    new StudentSkill(profile, skills.get(item.resolvedSkillId()), item.proficiencyLevel())));
        }
        return saved.stream()
                .sorted(Comparator.comparing(skill -> skill.getSkill().getName()))
                .map(this::toResponse)
                .toList();
    }

    private StudentProfile loadOwnProfile(Authentication authentication) {
        User student = currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT);
        return studentProfileRepository.findByUserId(student.getId())
                .orElseThrow(() -> new ResourceNotFoundException("StudentProfile", "userId", student.getId()));
    }

    private void lockRosteredProjects(Long studentId) {
        for (Long projectId : projectRosterRepository.findProjectIdsByStudentId(studentId)) {
            projectRepository.findByIdForUpdate(projectId);
        }
    }

    private StudentSkillResponse toResponse(StudentSkill studentSkill) {
        Skill skill = studentSkill.getSkill();
        return new StudentSkillResponse(
                skill.getId(),
                skill.getName(),
                skill.getCategory(),
                studentSkill.getProficiency(),
                studentSkill.getProficiencyLevel());
    }
}
