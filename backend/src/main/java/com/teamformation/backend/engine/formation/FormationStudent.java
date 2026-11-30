package com.teamformation.backend.engine.formation;

import java.util.Map;
import java.util.Objects;

/**
 * Immutable snapshot of one eligible student used by the pure formation engine.
 * Keys are skill ids and values are proficiency levels 1 to 5.
 */
public record FormationStudent(long studentId, Map<Long, Integer> proficiencyBySkillId, String diversityGroup) {

    public FormationStudent(long id, Map<Long,Integer> skills) { this(id,skills,null); }

    public static boolean enoughGroups(java.util.stream.Stream<String> groups, int teams) {
        var counts = groups.filter(Objects::nonNull).filter(group -> !group.isBlank())
                .collect(java.util.stream.Collectors.groupingBy(group -> group.toLowerCase(java.util.Locale.ROOT),
                        java.util.stream.Collectors.counting()));
        return counts.values().stream().mapToLong(count -> Math.min(count,teams)).sum() >= 2L * teams;
    }

    public static boolean diverse(java.util.Collection<Long> members, Map<Long,FormationStudent> students) {
        return members.stream().map(students::get).filter(Objects::nonNull)
                .map(FormationStudent::diversityGroup).filter(group -> group != null && !group.isBlank())
                .distinct().limit(2).count() == 2;
    }

    public FormationStudent {
        if (studentId <= 0) {
            throw new IllegalArgumentException("studentId must be positive");
        }
        proficiencyBySkillId = proficiencyBySkillId == null
                ? Map.of()
                : Map.copyOf(proficiencyBySkillId);
    }

    public boolean meets(long skillId, int minimumProficiency) {
        Integer proficiency = proficiencyBySkillId.get(skillId);
        return proficiency != null && proficiency >= minimumProficiency;
    }

    public int proficiency(long skillId) {
        return Objects.requireNonNullElse(proficiencyBySkillId.get(skillId), 0);
    }
}
