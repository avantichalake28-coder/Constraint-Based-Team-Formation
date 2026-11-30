package com.teamformation.backend.entity.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Skill proficiency level for a student.
 */
public enum Proficiency {
    BEGINNER,
    INTERMEDIATE,
    ADVANCED;

    @JsonCreator
    public static Proficiency fromString(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Proficiency p) {
            return p;
        }
        if (value instanceof Number num) {
            int n = num.intValue();
            if (num.doubleValue() != n || n < 1 || n > 5) {
                throw new IllegalArgumentException("Proficiency number must be between 1 and 5: " + n);
            }
            if (n <= 2) return BEGINNER;
            if (n <= 4) return INTERMEDIATE;
            return ADVANCED;
        }
        String s = value.toString().trim().toUpperCase();
        return switch (s) {
            case "BEGINNER", "1", "2" -> BEGINNER;
            case "INTERMEDIATE", "3", "4" -> INTERMEDIATE;
            case "ADVANCED", "5" -> ADVANCED;
            default -> throw new IllegalArgumentException("Unknown proficiency level: " + value);
        };
    }

    @JsonValue
    public String toValue() {
        return name();
    }
}
