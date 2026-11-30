package com.teamformation.backend.service;

import com.teamformation.backend.dto.StudentSkillRequest;
import com.teamformation.backend.dto.StudentSkillResponse;
import com.teamformation.backend.dto.UpdateStudentSkillsRequest;
import com.teamformation.backend.entity.Skill;
import com.teamformation.backend.entity.StudentProfile;
import com.teamformation.backend.entity.StudentSkill;
import com.teamformation.backend.entity.User;
import com.teamformation.backend.entity.enums.Proficiency;
import com.teamformation.backend.entity.enums.UserRole;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.repository.ProjectRepository;
import com.teamformation.backend.repository.ProjectRosterRepository;
import com.teamformation.backend.repository.SkillRepository;
import com.teamformation.backend.repository.StudentProfileRepository;
import com.teamformation.backend.repository.StudentSkillRepository;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentSkillServiceUnitTest {

    @Mock
    private StudentSkillRepository studentSkillRepository;
    @Mock
    private StudentProfileRepository studentProfileRepository;
    @Mock
    private SkillRepository skillRepository;
    @Mock
    private ProjectRosterRepository projectRosterRepository;
    @Mock
    private ProjectRepository projectRepository;
    @Mock
    private CurrentUserService currentUserService;
    @Mock
    private Authentication authentication;

    private StudentSkillService service;
    private User studentUser;
    private StudentProfile profile;

    @BeforeEach
    void setUp() {
        service = new StudentSkillService(
                studentSkillRepository,
                studentProfileRepository,
                skillRepository,
                projectRosterRepository,
                projectRepository,
                currentUserService
        );

        studentUser = new User("Student Name", "student@kletech.ac.in", "hash", UserRole.STUDENT);
        try {
            var idField = User.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(studentUser, 10L);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        profile = new StudentProfile(studentUser, "02FE24BCS141", "CSE", 6, "interests");
        try {
            var idField = StudentProfile.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(profile, 20L);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Test
    @DisplayName("getMySkills returns student skills joined with skill names and proficiency levels")
    void getMySkills_returnsJoinedSkills() {
        when(currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT)).thenReturn(studentUser);
        when(studentProfileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));

        Skill skill1 = new Skill("Java", "Backend", "Desc");
        try {
            var idField = Skill.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(skill1, 1L);
        } catch (Exception ignored) {}

        StudentSkill studentSkill = new StudentSkill(studentUser, profile, skill1, Proficiency.ADVANCED);
        when(studentSkillRepository.findByStudentId(10L)).thenReturn(List.of(studentSkill));

        List<StudentSkillResponse> result = service.getMySkills(authentication);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).skillName()).isEqualTo("Java");
        assertThat(result.get(0).category()).isEqualTo("Backend");
        assertThat(result.get(0).proficiency()).isEqualTo("ADVANCED");
        assertThat(result.get(0).proficiencyLevel()).isEqualTo(5);
    }

    @Test
    @DisplayName("replaceMySkills replaces list in database cleanly inside transaction")
    void replaceMySkills_cleansAndPersistsSkills() {
        when(currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT)).thenReturn(studentUser);
        when(studentProfileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));

        Skill skill1 = new Skill("Java", "Backend", null);
        try {
            var idField = Skill.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(skill1, 1L);
        } catch (Exception ignored) {}

        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill1));
        when(projectRosterRepository.findProjectIdsByStudentId(10L)).thenReturn(List.of());
        when(studentSkillRepository.save(any(StudentSkill.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateStudentSkillsRequest request = new UpdateStudentSkillsRequest(List.of(
                new StudentSkillRequest(1L, 1L, Proficiency.INTERMEDIATE, 3)
        ));

        List<StudentSkillResponse> result = service.replaceMySkills(authentication, request);

        verify(studentSkillRepository).deleteByStudentId(10L);
        verify(studentSkillRepository).deleteByStudentProfileId(20L);
        verify(studentSkillRepository).save(any(StudentSkill.class));

        assertThat(result).hasSize(1);
        assertThat(result.get(0).skillName()).isEqualTo("Java");
        assertThat(result.get(0).proficiency()).isEqualTo("INTERMEDIATE");
    }

    @Test
    @DisplayName("replaceMySkills rejects duplicate skill IDs")
    void replaceMySkills_rejectsDuplicateSkillIds() {
        when(currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT)).thenReturn(studentUser);
        when(studentProfileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(projectRosterRepository.findProjectIdsByStudentId(10L)).thenReturn(List.of());

        UpdateStudentSkillsRequest request = new UpdateStudentSkillsRequest(List.of(
                new StudentSkillRequest(1L, 1L, Proficiency.BEGINNER, 1),
                new StudentSkillRequest(1L, 1L, Proficiency.ADVANCED, 5)
        ));

        assertThatThrownBy(() -> service.replaceMySkills(authentication, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Duplicate skill id");
    }

    @Test
    @DisplayName("replaceMySkills rejects unknown skill IDs")
    void replaceMySkills_rejectsUnknownSkillIds() {
        when(currentUserService.requireCurrentUserWithRole(authentication, UserRole.STUDENT)).thenReturn(studentUser);
        when(studentProfileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(projectRosterRepository.findProjectIdsByStudentId(10L)).thenReturn(List.of());
        when(skillRepository.findById(999L)).thenReturn(Optional.empty());

        UpdateStudentSkillsRequest request = new UpdateStudentSkillsRequest(List.of(
                new StudentSkillRequest(999L, 999L, Proficiency.BEGINNER, 1)
        ));

        assertThatThrownBy(() -> service.replaceMySkills(authentication, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Unknown skill ids");
    }
}
