package com.teamformation.backend.dto;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Student's own profile. The SRN and email are read-only identity fields.
 * {@code name} and {@code fullName} both carry the account holder's name so
 * existing clients keep working while newer clients use the explicit field.
 */
public record StudentProfileResponse(
        Long id,
        String srn,
        String name,
        String fullName,
        String email,
        String department,
        Integer year,
        Integer semester,
        BigDecimal cgpa,
        String gender,
        String interests,
        Instant createdAt,
        Instant updatedAt
) {
}
