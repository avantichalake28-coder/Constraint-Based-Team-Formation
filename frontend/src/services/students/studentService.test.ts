import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../api/client";
import { projectService } from "./projectService";
import { studentService } from "./studentService";

vi.mock("../api/client", () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

function apiResponse<T>(data: T) {
  return { data: { success: true, message: "OK", data, timestamp: "" } };
}

describe("student API services", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the student profile from the profile resource", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(apiResponse({ fullName: "Asha" }));

    await studentService.getProfile();

    expect(apiClient.get).toHaveBeenCalledWith("/api/student/profile");
  });

  it("sends editable profile fields, including explicit clears, to the profile API", async () => {
    vi.mocked(apiClient.put).mockResolvedValue(apiResponse({ fullName: "Asha" }));

    await studentService.updateProfile({
      fullName: "Asha",
      department: null,
      year: 2,
      cgpa: null,
      interests: "Design",
    });

    expect(apiClient.put).toHaveBeenCalledWith("/api/student/profile", {
      fullName: "Asha",
      department: null,
      year: 2,
      cgpa: null,
      interests: "Design",
    });
  });

  it("replaces skills using the student skills API endpoint", async () => {
    vi.mocked(apiClient.put).mockResolvedValue(apiResponse([]));

    await studentService.replaceSkills([{ skillId: 14, proficiency: "INTERMEDIATE" }]);

    expect(apiClient.put).toHaveBeenCalledWith("/api/student/skills", {
      skills: [{ skillId: 14, proficiency: "INTERMEDIATE" }],
    });
  });

  it("fetches student skills from the student skills API endpoint", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      apiResponse([{ skillId: 14, skillName: "React", category: "Frontend", proficiency: "ADVANCED" }]),
    );

    const skills = await studentService.getSkills();

    expect(apiClient.get).toHaveBeenCalledWith("/api/student/skills");
    expect(skills).toEqual([
      { skillId: 14, skillName: "React", category: "Frontend", proficiency: "ADVANCED" },
    ]);
  });

  it("fetches the master skill catalogue from the skills endpoint", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      apiResponse([{ id: 1, name: "Java", category: "Backend", description: "JVM" }]),
    );

    const catalog = await studentService.getSkillCatalog();

    expect(apiClient.get).toHaveBeenCalledWith("/api/skills");
    expect(catalog).toEqual([
      { id: 1, name: "Java", category: "Backend", description: "JVM" },
    ]);
  });

  it("reads the current student project roster using the paged project API", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(apiResponse({ content: [] }));

    await projectService.getMyProjects();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/projects", {
      params: { page: 0, size: 100 },
    });
  });

  it("submits ranked teammate ids to the existing project preference endpoint", async () => {
    vi.mocked(apiClient.put).mockResolvedValue(apiResponse([]));

    await projectService.replaceMyPreferences(6, [12, 14]);

    expect(apiClient.put).toHaveBeenCalledWith(
      "/api/v1/projects/6/preferences",
      { preferredStudentIds: [12, 14] },
    );
  });
});
