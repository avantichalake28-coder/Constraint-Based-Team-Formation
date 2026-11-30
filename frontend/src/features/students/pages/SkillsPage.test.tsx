import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { studentService, type SkillCatalogEntry, type StudentSkill } from "../../../services/students/studentService";
import { SkillsPage } from "./StudentPages";

vi.mock("../../../services/students/studentService", async () => {
  const actual = await vi.importActual<typeof import("../../../services/students/studentService")>(
    "../../../services/students/studentService",
  );
  return {
    ...actual,
    studentService: {
      ...actual.studentService,
      getProfile: vi.fn(),
      getSkills: vi.fn(),
      getSkillCatalog: vi.fn(),
      replaceSkills: vi.fn(),
      updateProfile: vi.fn(),
    },
  };
});

const mockCatalog: SkillCatalogEntry[] = [
  { id: 1, name: "Java", category: "Backend", description: "JVM language" },
  { id: 2, name: "React", category: "Frontend", description: "UI library" },
  { id: 3, name: "SQL", category: "Database", description: "Relational database queries" },
];

const mockInitialSkills: StudentSkill[] = [
  { skillId: 1, skillName: "Java", category: "Backend", proficiency: "INTERMEDIATE" },
];

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Skills & Interests Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(studentService.getProfile).mockResolvedValue({
      id: 1,
      srn: "02FE24BCS141",
      name: "Student",
      fullName: "Student Example",
      email: "student@college.edu",
      department: "CSE",
      year: 3,
      semester: 5,
      cgpa: 8.5,
      interests: "Distributed systems",
      createdAt: "",
      updatedAt: "",
    });
    vi.mocked(studentService.getSkillCatalog).mockResolvedValue(mockCatalog);
    vi.mocked(studentService.getSkills).mockResolvedValue(mockInitialSkills);
    vi.mocked(studentService.replaceSkills).mockResolvedValue([]);
  });

  it("populates the catalogue dropdown, displays current skills with proficiency levels, and persists new skills with toast", async () => {
    const user = userEvent.setup();
    renderWithClient(<SkillsPage />);

    // Wait for the existing skill to show up
    expect(await screen.findByText("Java")).toBeInTheDocument();
    expect(screen.getByText("Backend")).toBeInTheDocument();

    // The proficiency dropdown for existing skill should reflect INTERMEDIATE
    const initialSelect = screen.getByLabelText("Java proficiency") as HTMLSelectElement;
    expect(initialSelect.value).toBe("INTERMEDIATE");

    // The catalogue dropdown should include available skills not yet selected (React, SQL)
    const catalogueSelect = screen.getByRole("combobox", { name: "Add a skill" }) as HTMLSelectElement;
    expect(screen.getByRole("option", { name: "Choose from the catalogue" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "React · Frontend" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "SQL · Database" })).toBeInTheDocument();

    // Select React and add it
    await user.selectOptions(catalogueSelect, "2");
    await user.click(screen.getByRole("button", { name: /Add/i }));

    // Now React should be displayed in the skill list
    expect(await screen.findByText("React")).toBeInTheDocument();

    // Change React proficiency to ADVANCED (Advanced)
    const reactProficiencySelect = screen.getByLabelText("React proficiency") as HTMLSelectElement;
    expect(reactProficiencySelect.value).toBe("BEGINNER");
    await user.selectOptions(reactProficiencySelect, "ADVANCED");
    expect(reactProficiencySelect.value).toBe("ADVANCED");

    // Click "Save skills"
    const saveButton = screen.getByRole("button", { name: /Save skills/i });
    await user.click(saveButton);

    // Verify replaceSkills called with expected data
    await waitFor(() => {
      expect(studentService.replaceSkills).toHaveBeenCalledWith([
        { skillId: 1, proficiency: "INTERMEDIATE" },
        { skillId: 2, proficiency: "ADVANCED" },
      ]);
    });

    // Confirmation toast should be visible
    expect(await screen.findByText("Skills saved successfully.")).toBeInTheDocument();
  });
});
