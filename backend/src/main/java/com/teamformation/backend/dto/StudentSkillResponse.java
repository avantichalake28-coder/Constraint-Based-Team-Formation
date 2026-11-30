package com.teamformation.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.teamformation.backend.entity.enums.Proficiency;

/**
 * Student's skill after selection from the catalogue.
 * Includes both id / skillId, name / skillName, and proficiency level (enum string and integer).
 */
public record StudentSkillResponse(
        @JsonProperty("skillId") Long skillId,
        @JsonProperty("id") Long id,
        @JsonProperty("skillName") String skillName,
        @JsonProperty("name") String name,
        @JsonProperty("category") String category,
        @JsonProperty("proficiency") String proficiency,
        @JsonProperty("proficiencyLevel") Integer proficiencyLevel
) {
    public StudentSkillResponse(Long skillId, String skillName, String category, Integer proficiencyLevel) {
        this(
                skillId,
                skillId,
                skillName,
                skillName,
                category,
                toProficiencyString(proficiencyLevel),
                proficiencyLevel
        );
    }

    public StudentSkillResponse(Long skillId, String skillName, String category, Proficiency proficiency, Integer proficiencyLevel) {
        this(
                skillId,
                skillId,
                skillName,
                skillName,
                category,
                proficiency != null ? proficiency.name() : "BEGINNER",
                proficiencyLevel
        );
    }

    private static String toProficiencyString(Integer level) {
        if (level == null || level <= 2) return "BEGINNER";
        if (level <= 4) return "INTERMEDIATE";
        return "ADVANCED";
    }
}
