package com.teamformation.backend.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.teamformation.backend.entity.enums.Proficiency;

/**
 * One skill choice from the catalogue.
 * Supports skillId/id and proficiency as an enum or integer.
 */
public record StudentSkillRequest(
        Long skillId,
        Long id,
        Proficiency proficiency,
        Integer proficiencyLevel
) {
    @JsonCreator
    public StudentSkillRequest(
            @JsonProperty("skillId") Long skillId,
            @JsonProperty("id") Long id,
            @JsonProperty("proficiency") Object proficiency,
            @JsonProperty("proficiencyLevel") Object proficiencyLevel
    ) {
        this(
                skillId != null ? skillId : id,
                id != null ? id : skillId,
                resolveProficiency(proficiency != null ? proficiency : proficiencyLevel),
                resolveLevel(proficiencyLevel != null ? proficiencyLevel : proficiency)
        );
    }

    public StudentSkillRequest(Long skillId, Integer proficiencyLevel) {
        this(skillId, skillId, Proficiency.fromString(proficiencyLevel), proficiencyLevel);
    }

    public Long resolvedSkillId() {
        return skillId != null ? skillId : id;
    }

    private static Proficiency resolveProficiency(Object val) {
        if (val == null) return null;
        return Proficiency.fromString(val);
    }

    private static Integer resolveLevel(Object val) {
        if (val == null) return null;
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String text && text.trim().matches("[1-5]")) return Integer.valueOf(text.trim());
        Proficiency p = Proficiency.fromString(val);
        return switch (p) {
            case BEGINNER -> 1;
            case INTERMEDIATE -> 3;
            case ADVANCED -> 5;
        };
    }
}
