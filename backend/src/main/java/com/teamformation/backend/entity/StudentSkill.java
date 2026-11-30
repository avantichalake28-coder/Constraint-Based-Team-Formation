package com.teamformation.backend.entity;

import com.teamformation.backend.entity.enums.Proficiency;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Objects;

/**
 * Mapping between a student and their skills with proficiency (BEGINNER, INTERMEDIATE, ADVANCED).
 * Corresponds to student_skills junction table.
 */
@Entity
@Table(name = "student_skills", uniqueConstraints = {
        @UniqueConstraint(name = "uk_student_skills_student_skill", columnNames = { "student_id", "skill_id" }),
        @UniqueConstraint(name = "uk_student_skill", columnNames = { "profile_id", "skill_id" })
})
public class StudentSkill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "profile_id")
    private StudentProfile studentProfile;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "proficiency", length = 20, nullable = false)
    private Proficiency proficiency = Proficiency.BEGINNER;

    @Column(name = "proficiency_level")
    private Integer proficiencyLevel = 1;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected StudentSkill() {
    }

    public StudentSkill(User student, StudentProfile studentProfile, Skill skill, Proficiency proficiency) {
        this.student = student;
        this.studentProfile = studentProfile;
        this.skill = skill;
        this.proficiency = (proficiency != null) ? proficiency : Proficiency.BEGINNER;
        this.proficiencyLevel = toLevel(this.proficiency);
        this.createdAt = Instant.now();
    }

    public StudentSkill(StudentProfile studentProfile, Skill skill, Integer proficiencyLevel) {
        this.studentProfile = studentProfile;
        this.student = (studentProfile != null) ? studentProfile.getUser() : null;
        this.skill = skill;
        this.proficiencyLevel = (proficiencyLevel != null) ? proficiencyLevel : 1;
        this.proficiency = toProficiency(this.proficiencyLevel);
        this.createdAt = Instant.now();
    }

    public static int toLevel(Proficiency proficiency) {
        if (proficiency == null) return 1;
        return switch (proficiency) {
            case BEGINNER -> 1;
            case INTERMEDIATE -> 3;
            case ADVANCED -> 5;
        };
    }

    public static Proficiency toProficiency(Integer level) {
        if (level == null || level <= 2) return Proficiency.BEGINNER;
        if (level <= 4) return Proficiency.INTERMEDIATE;
        return Proficiency.ADVANCED;
    }

    public Long getId() {
        return id;
    }

    public User getStudent() {
        return student;
    }

    public void setStudent(User student) {
        this.student = student;
    }

    public StudentProfile getStudentProfile() {
        return studentProfile;
    }

    public void setStudentProfile(StudentProfile studentProfile) {
        this.studentProfile = studentProfile;
        if (this.student == null && studentProfile != null) {
            this.student = studentProfile.getUser();
        }
    }

    public Skill getSkill() {
        return skill;
    }

    public void setSkill(Skill skill) {
        this.skill = skill;
    }

    public Proficiency getProficiency() {
        return proficiency;
    }

    public void setProficiency(Proficiency proficiency) {
        this.proficiency = proficiency;
        this.proficiencyLevel = toLevel(proficiency);
    }

    public Integer getProficiencyLevel() {
        return proficiencyLevel;
    }

    public void setProficiencyLevel(Integer proficiencyLevel) {
        this.proficiencyLevel = proficiencyLevel;
        this.proficiency = toProficiency(proficiencyLevel);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof StudentSkill that)) return false;
        return (Objects.equals(student, that.student) || Objects.equals(studentProfile, that.studentProfile))
                && Objects.equals(skill, that.skill);
    }

    @Override
    public int hashCode() {
        return Objects.hash(student != null ? student : studentProfile, skill);
    }
}
