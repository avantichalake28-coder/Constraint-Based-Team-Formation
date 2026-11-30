package com.teamformation.backend.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Set;

/**
 * Editable student profile fields. SRN and email are deliberately absent, so
 * a request containing them is rejected as an unknown JSON field.
 *
 * <p>Fields are optional so both PUT and PATCH can be used. The request tracks
 * which fields were actually present in the JSON body: an omitted field leaves
 * the stored value untouched, while an explicit {@code null} (or a blank string
 * for text and numeric fields) clears an optional value. This keeps partial updates such as
 * "interests only" from wiping the rest of the profile.</p>
 */
public class UpdateStudentProfileRequest {

    public static final String FULL_NAME = "fullName";
    public static final String DEPARTMENT = "department";
    public static final String YEAR = "year";
    public static final String CGPA = "cgpa";
    public static final String SEMESTER = "semester";
    public static final String INTERESTS = "interests";

    @Size(max = 150, message = "Full name must be at most 150 characters")
    private String fullName;

    @Size(max = 100, message = "Department must be at most 100 characters")
    private String department;

    @Min(value = 1, message = "Year must be between 1 and 4")
    @Max(value = 4, message = "Year must be between 1 and 4")
    @JsonDeserialize(using = NullableIntegerDeserializer.class)
    private Integer year;

    @DecimalMin(value = "0.00", message = "CGPA must be between 0 and 10")
    @DecimalMax(value = "10.00", message = "CGPA must be between 0 and 10")
    @JsonDeserialize(using = NullableBigDecimalDeserializer.class)
    private BigDecimal cgpa;

    @Min(value = 1, message = "Semester must be between 1 and 8")
    @Max(value = 8, message = "Semester must be between 1 and 8")
    @JsonDeserialize(using = NullableIntegerDeserializer.class)
    private Integer semester;

    @Size(max = 1000, message = "Interests must be at most 1000 characters")
    private String interests;

    private final Set<String> providedFields = new HashSet<>();

    public UpdateStudentProfileRequest() {
    }

    @JsonIgnore
    public boolean has(String field) {
        return providedFields.contains(field);
    }

    public String getFullName() {
        return fullName;
    }

    @JsonSetter(FULL_NAME)
    public void setFullName(String fullName) {
        this.fullName = fullName;
        providedFields.add(FULL_NAME);
    }

    public String getDepartment() {
        return department;
    }

    @JsonSetter(DEPARTMENT)
    public void setDepartment(String department) {
        this.department = department;
        providedFields.add(DEPARTMENT);
    }

    public Integer getYear() {
        return year;
    }

    @JsonSetter(YEAR)
    public void setYear(Integer year) {
        this.year = year;
        providedFields.add(YEAR);
    }

    @Size(max=40)
    private String gender;
    public String getGender() { return gender; }
    @JsonSetter("gender")
    public void setGender(String value) { providedFields.add("gender"); gender = value; }

    public BigDecimal getCgpa() {
        return cgpa;
    }

    @JsonSetter(CGPA)
    public void setCgpa(BigDecimal cgpa) {
        this.cgpa = cgpa;
        providedFields.add(CGPA);
    }

    public Integer getSemester() {
        return semester;
    }

    @JsonSetter(SEMESTER)
    public void setSemester(Integer semester) {
        this.semester = semester;
        providedFields.add(SEMESTER);
    }

    public String getInterests() {
        return interests;
    }

    @JsonSetter(INTERESTS)
    public void setInterests(String interests) {
        this.interests = interests;
        providedFields.add(INTERESTS);
    }

    /**
     * Treats a blank JSON string as an explicit clear for numeric fields.
     */
    public static final class NullableIntegerDeserializer extends JsonDeserializer<Integer> {
        @Override
        public Integer deserialize(JsonParser parser, DeserializationContext context) throws IOException {
            if (parser.hasToken(JsonToken.VALUE_NULL)) {
                return null;
            }
            if (parser.hasToken(JsonToken.VALUE_STRING)) {
                String text = parser.getText().trim();
                if (text.isEmpty()) {
                    return null;
                }
                try {
                    return Integer.valueOf(text);
                } catch (NumberFormatException ex) {
                    return (Integer) context.handleWeirdStringValue(
                            Integer.class, text, "Expected a whole number or a blank value");
                }
            }
            if (parser.hasToken(JsonToken.VALUE_NUMBER_INT)) {
                return parser.getIntValue();
            }
            return (Integer) context.handleUnexpectedToken(Integer.class, parser);
        }
    }

    public static final class NullableBigDecimalDeserializer extends JsonDeserializer<BigDecimal> {
        @Override
        public BigDecimal deserialize(JsonParser parser, DeserializationContext context) throws IOException {
            if (parser.hasToken(JsonToken.VALUE_NULL)) {
                return null;
            }
            if (parser.hasToken(JsonToken.VALUE_STRING)) {
                String text = parser.getText().trim();
                if (text.isEmpty()) {
                    return null;
                }
                try {
                    return new BigDecimal(text);
                } catch (NumberFormatException ex) {
                    return (BigDecimal) context.handleWeirdStringValue(
                            BigDecimal.class, text, "Expected a decimal number or a blank value");
                }
            }
            if (parser.hasToken(JsonToken.VALUE_NUMBER_INT) || parser.hasToken(JsonToken.VALUE_NUMBER_FLOAT)) {
                return parser.getDecimalValue();
            }
            return (BigDecimal) context.handleUnexpectedToken(BigDecimal.class, parser);
        }
    }
}
