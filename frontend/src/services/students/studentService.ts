import { apiClient } from "../api/client";
import type { ApiResponse } from "../../types/auth";

export interface StudentProfile {
  id: number;
  srn: string;
  name: string;
  fullName: string;
  email: string;
  department: string | null;
  year: number | null;
  semester: number | null;
  gender?: string | null;
  cgpa: number | null;
  interests: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateStudentProfile {
  fullName?: string;
  department?: string | null;
  year?: number | null;
  semester?: number | null;
  gender?: string | null;
  cgpa?: number | null;
  interests?: string | null;
}

export type ProficiencyLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export interface StudentSkill {
  skillId: number;
  skillName: string;
  category: string | null;
  proficiency: ProficiencyLevel;
}

export interface SkillCatalogEntry {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export function normalizeProficiency(val: unknown): ProficiencyLevel {
  if (typeof val === "number") {
    if (val <= 2) return "BEGINNER";
    if (val <= 4) return "INTERMEDIATE";
    return "ADVANCED";
  }
  if (typeof val === "string") {
    const s = val.trim().toUpperCase();
    if (s === "BEGINNER" || s === "INTERMEDIATE" || s === "ADVANCED") {
      return s as ProficiencyLevel;
    }
    if (s === "1" || s === "2") return "BEGINNER";
    if (s === "3" || s === "4") return "INTERMEDIATE";
    if (s === "5") return "ADVANCED";
  }
  return "BEGINNER";
}

export function formatProficiency(level: ProficiencyLevel): string {
  switch (level) {
    case "BEGINNER":
      return "Beginner";
    case "INTERMEDIATE":
      return "Intermediate";
    case "ADVANCED":
      return "Advanced";
    default:
      return "Beginner";
  }
}

function requireData<T>(response: ApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.message || "The server could not complete the request.");
  }
  return response.data;
}

export const studentService = {
  async getProfile(): Promise<StudentProfile> {
    const response = await apiClient.get<ApiResponse<StudentProfile>>(
      "/api/student/profile",
    );
    return requireData(response.data);
  },

  async updateProfile(payload: UpdateStudentProfile): Promise<StudentProfile> {
    const response = await apiClient.put<ApiResponse<StudentProfile>>(
      "/api/student/profile",
      payload,
    );
    return requireData(response.data);
  },

  async getSkills(): Promise<StudentSkill[]> {
    const response = await apiClient.get<ApiResponse<any>>(
      "/api/student/skills",
    );
    const data = requireData(response.data);
    const list = Array.isArray(data) ? data : [];
    return list.map((item: any) => ({
      skillId: item.skillId ?? item.id,
      skillName: item.skillName ?? item.name,
      category: item.category ?? null,
      proficiency: normalizeProficiency(item.proficiency ?? item.proficiencyLevel),
    }));
  },

  async replaceSkills(skills: Array<{ skillId: number; proficiency: ProficiencyLevel | number | string }>): Promise<StudentSkill[]> {
    const payload = skills.map((item) => ({
      skillId: item.skillId,
      proficiency: normalizeProficiency(item.proficiency),
    }));
    const response = await apiClient.put<ApiResponse<any>>(
      "/api/student/skills",
      { skills: payload },
    );
    const data = requireData(response.data);
    const list = Array.isArray(data) ? data : [];
    return list.map((item: any) => ({
      skillId: item.skillId ?? item.id,
      skillName: item.skillName ?? item.name,
      category: item.category ?? null,
      proficiency: normalizeProficiency(item.proficiency ?? item.proficiencyLevel),
    }));
  },

  async getSkillCatalog(): Promise<SkillCatalogEntry[]> {
    const response = await apiClient.get<ApiResponse<any>>(
      "/api/skills",
    );
    const data = requireData(response.data);
    const list = Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : []);
    return list.map((item: any) => ({
      id: item.id,
      name: item.name,
      category: item.category ?? null,
      description: item.description ?? null,
    }));
  },
};
