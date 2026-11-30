package com.teamformation.backend.repository;

import com.teamformation.backend.entity.StudentSkill;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

/**
 * Spring Data JPA repository for {@link StudentSkill}.
 * Supports loading a student's skill set (FR-02).
 */
@Repository
public interface StudentSkillRepository extends JpaRepository<StudentSkill, Long> {

    /**
     * Use case: show every skill of one student profile.
     */
    @EntityGraph(attributePaths = "skill")
    List<StudentSkill> findByStudentProfileId(Long profileId);

    /**
     * Use case: show every skill of one student by user id.
     */
    @EntityGraph(attributePaths = "skill")
    List<StudentSkill> findByStudentId(Long studentId);

    /**
     * Use case: the feasibility checker loads the skills of every rostered
     * student in one query instead of one query per student.
     */
    @EntityGraph(attributePaths = "skill")
    List<StudentSkill> findByStudentProfileIdIn(Collection<Long> profileIds);

    /**
     * Use case: replace the whole skill set by profile id.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from StudentSkill s where s.studentProfile.id = :profileId")
    int deleteByStudentProfileId(@Param("profileId") Long profileId);

    /**
     * Use case: replace the whole skill set by student id.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from StudentSkill s where s.student.id = :studentId")
    int deleteByStudentId(@Param("studentId") Long studentId);
}
