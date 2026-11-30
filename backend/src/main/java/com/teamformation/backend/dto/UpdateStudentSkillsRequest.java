package com.teamformation.backend.dto;

import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.annotation.JsonDeserialize;

import java.util.ArrayList;
import java.util.List;

/**
 * Payload for updating a student's skills.
 * Supports both JSON object `{"skills": [...]}` and root JSON array `[...]`.
 */
@JsonDeserialize(using = UpdateStudentSkillsRequest.Deserializer.class)
public record UpdateStudentSkillsRequest(
        List<StudentSkillRequest> skills
) {
    public static class Deserializer extends ValueDeserializer<UpdateStudentSkillsRequest> {
        @Override
        public UpdateStudentSkillsRequest deserialize(JsonParser p, DeserializationContext ctxt)
        {
            JsonNode root = ctxt.readTree(p);
            JsonNode values = root.isObject() && root.size() == 1 ? root.get("skills") : root;
            if (values == null || !values.isArray()) {
                return ctxt.reportInputMismatch(UpdateStudentSkillsRequest.class, "Expected a skills array");
            }
            List<StudentSkillRequest> items = new ArrayList<>();
            for (JsonNode node : values) {
                if (!node.isObject()) {
                    return ctxt.reportInputMismatch(StudentSkillRequest.class, "Expected a skill object");
                }
                items.add(ctxt.readTreeAsValue(node, StudentSkillRequest.class));
            }
            return new UpdateStudentSkillsRequest(items);
        }
    }
}
