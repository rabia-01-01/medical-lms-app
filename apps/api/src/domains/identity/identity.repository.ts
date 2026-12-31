import crypto from "crypto";
import {
  Database,
  SupabaseClient,
  ExamTrackCode,
  AccessSourceType,
  AccountStatus,
  createSupabaseAdminClient,
} from "@MedPrep/database";
import { env, isSupabaseConfigured } from "../../config/env";

export interface LearnerAccessWithDetails {
  id: string;
  profile_id: string;
  exam_track_id: string;
  exam_version_id: string;
  source_type: AccessSourceType;
  institution_id: string | null;
  is_active: boolean;
  created_at: string;
  exam_track_code: ExamTrackCode;
  exam_year: number;
}

export interface MembershipWithDetails {
  id: string;
  institution_id: string;
  profile_id: string;
  role: "STUDENT" | "FACULTY" | "INSTITUTE_ADMIN";
  status: AccountStatus;
  created_at: string;
  updated_at: string;
  institution_name: string;
  institution_slug: string;
}

export interface IdentityRepository {
  getProfileById(
    profileId: string,
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"] | null>;

  upsertProfile(
    profile: Database["public"]["Tables"]["profiles"]["Insert"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]>;

  updateProfile(
    profileId: string,
    updates: Database["public"]["Tables"]["profiles"]["Update"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]>;

  getExamTrackByCode(
    code: ExamTrackCode,
  ): Promise<Database["public"]["Tables"]["exam_tracks"]["Row"] | null>;

  getExamVersionByTrackAndYear(
    examTrackId: string,
    year: number,
  ): Promise<Database["public"]["Tables"]["exam_versions"]["Row"] | null>;

  getLearnerExamAccesses(profileId: string): Promise<LearnerAccessWithDetails[]>;

  createLearnerExamAccess(
    access: Database["public"]["Tables"]["learner_exam_access"]["Insert"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]>;

  updateLearnerExamAccess(
    accessId: string,
    updates: Database["public"]["Tables"]["learner_exam_access"]["Update"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]>;

  getInstitutionMemberships(profileId: string): Promise<MembershipWithDetails[]>;
}

/**
 * In-memory repository implementation for unit tests and local mock development
 */
export class InMemoryIdentityRepository implements IdentityRepository {
  public profiles = new Map<string, Database["public"]["Tables"]["profiles"]["Row"]>();
  public examTracks = new Map<string, Database["public"]["Tables"]["exam_tracks"]["Row"]>();
  public examVersions = new Map<string, Database["public"]["Tables"]["exam_versions"]["Row"]>();
  public learnerExamAccess = new Map<
    string,
    Database["public"]["Tables"]["learner_exam_access"]["Row"]
  >();
  public institutions = new Map<string, Database["public"]["Tables"]["institutions"]["Row"]>();
  public institutionMemberships = new Map<
    string,
    Database["public"]["Tables"]["institution_memberships"]["Row"]
  >();

  constructor() {
    this.seedReferenceData();
  }

  private seedReferenceData(): void {
    const neetTrackId = "track-neet-ug-001";
    const imatTrackId = "track-imat-002";

    this.examTracks.set(neetTrackId, {
      id: neetTrackId,
      code: "NEET_UG",
      display_name: "National Eligibility cum Entrance Test (UG)",
      authority_name: "National Testing Agency (NTA)",
      official_website: "https://neet.nta.nic.in",
      status: "ACTIVE",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    this.examTracks.set(imatTrackId, {
      id: imatTrackId,
      code: "IMAT",
      display_name: "International Medical Admissions Test",
      authority_name: "MUR (Ministero dell'Università e della Ricerca)",
      official_website: "https://www.universitaly.it",
      status: "ACTIVE",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    this.examVersions.set("ver-neet-2026", {
      id: "ver-neet-2026",
      exam_track_id: neetTrackId,
      exam_year: 2026,
      academic_cycle: "2026",
      version_number: "1.0",
      status: "PUBLISHED",
      official_source_url: "https://neet.nta.nic.in/bulletin-2026.pdf",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    this.examVersions.set("ver-imat-2026", {
      id: "ver-imat-2026",
      exam_track_id: imatTrackId,
      exam_year: 2026,
      academic_cycle: "2026/2027",
      version_number: "1.0",
      status: "PUBLISHED",
      official_source_url: "https://www.mur.gov.it/decreto-1005-2026.pdf",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    this.examVersions.set("ver-imat-2027", {
      id: "ver-imat-2027",
      exam_track_id: imatTrackId,
      exam_year: 2027,
      academic_cycle: "2027/2028",
      version_number: "1.0",
      status: "PUBLISHED",
      official_source_url: "https://www.mur.gov.it/decreto-1005-2027.pdf",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    // Pre-seed NEET-UG evaluator account
    this.profiles.set("usr-demo-neet", {
      id: "usr-demo-neet",
      email: "neet.aspirant@medprep.app",
      full_name: "NEET Aspirant (Rahul)",
      status: "ACTIVE",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    this.learnerExamAccess.set("acc-demo-neet", {
      id: "acc-demo-neet",
      profile_id: "usr-demo-neet",
      exam_track_id: neetTrackId,
      exam_version_id: "ver-neet-2026",
      source_type: "PERSONAL",
      institution_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    });

    // Pre-seed IMAT evaluator account
    this.profiles.set("usr-demo-imat", {
      id: "usr-demo-imat",
      email: "imat.aspirant@medprep.app",
      full_name: "IMAT Aspirant (Marco)",
      status: "ACTIVE",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    this.learnerExamAccess.set("acc-demo-imat", {
      id: "acc-demo-imat",
      profile_id: "usr-demo-imat",
      exam_track_id: imatTrackId,
      exam_version_id: "ver-imat-2026",
      source_type: "PERSONAL",
      institution_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    });

    // Seed Institution & Faculty / Admin accounts
    const now = new Date().toISOString();
    this.institutions.set("inst-apex-medical", {
      id: "inst-apex-medical",
      slug: "apex-medical-academy",
      name: "Apex Medical Academy",
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    this.profiles.set("usr-demo-faculty", {
      id: "usr-demo-faculty",
      email: "faculty@apex.medprep.app",
      full_name: "Dr. Ananya Sharma (Faculty)",
      status: "ACTIVE",
      created_at: now,
      updated_at: now,
    });
    this.institutionMemberships.set("mem-demo-faculty", {
      id: "mem-demo-faculty",
      institution_id: "inst-apex-medical",
      profile_id: "usr-demo-faculty",
      role: "FACULTY",
      status: "ACTIVE",
      created_at: now,
      updated_at: now,
    });
    this.learnerExamAccess.set("acc-fac-neet", {
      id: "acc-fac-neet",
      profile_id: "usr-demo-faculty",
      exam_track_id: neetTrackId,
      exam_version_id: "ver-neet-2026",
      source_type: "INSTITUTION",
      institution_id: "inst-apex-medical",
      is_active: true,
      created_at: now,
    });
    this.learnerExamAccess.set("acc-fac-imat", {
      id: "acc-fac-imat",
      profile_id: "usr-demo-faculty",
      exam_track_id: imatTrackId,
      exam_version_id: "ver-imat-2026",
      source_type: "INSTITUTION",
      institution_id: "inst-apex-medical",
      is_active: true,
      created_at: now,
    });

    this.profiles.set("usr-demo-admin", {
      id: "usr-demo-admin",
      email: "admin@medprep.app",
      full_name: "Platform & Academic Admin",
      status: "ACTIVE",
      created_at: now,
      updated_at: now,
    });
    this.institutionMemberships.set("mem-demo-admin", {
      id: "mem-demo-admin",
      institution_id: "inst-apex-medical",
      profile_id: "usr-demo-admin",
      role: "INSTITUTE_ADMIN",
      status: "ACTIVE",
      created_at: now,
      updated_at: now,
    });
    this.learnerExamAccess.set("acc-adm-neet", {
      id: "acc-adm-neet",
      profile_id: "usr-demo-admin",
      exam_track_id: neetTrackId,
      exam_version_id: "ver-neet-2026",
      source_type: "PERSONAL",
      institution_id: null,
      is_active: true,
      created_at: now,
    });
    this.learnerExamAccess.set("acc-adm-imat", {
      id: "acc-adm-imat",
      profile_id: "usr-demo-admin",
      exam_track_id: imatTrackId,
      exam_version_id: "ver-imat-2026",
      source_type: "PERSONAL",
      institution_id: null,
      is_active: true,
      created_at: now,
    });
  }

  async getProfileById(
    profileId: string,
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"] | null> {
    return this.profiles.get(profileId) || null;
  }

  async upsertProfile(
    profile: Database["public"]["Tables"]["profiles"]["Insert"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
    const existing = this.profiles.get(profile.id);
    const now = new Date().toISOString();
    const row: Database["public"]["Tables"]["profiles"]["Row"] = {
      id: profile.id,
      email: profile.email,
      full_name: profile.full_name ?? existing?.full_name ?? null,
      status: profile.status ?? existing?.status ?? "ACTIVE",
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };
    this.profiles.set(profile.id, row);
    return row;
  }

  async updateProfile(
    profileId: string,
    updates: Database["public"]["Tables"]["profiles"]["Update"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
    const existing = this.profiles.get(profileId);
    if (!existing) {
      throw new Error(`Profile not found: ${profileId}`);
    }
    const updated: Database["public"]["Tables"]["profiles"]["Row"] = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.profiles.set(profileId, updated);
    return updated;
  }

  async getExamTrackByCode(
    code: ExamTrackCode,
  ): Promise<Database["public"]["Tables"]["exam_tracks"]["Row"] | null> {
    for (const track of this.examTracks.values()) {
      if (track.code === code) {
        return track;
      }
    }
    return null;
  }

  async getExamVersionByTrackAndYear(
    examTrackId: string,
    year: number,
  ): Promise<Database["public"]["Tables"]["exam_versions"]["Row"] | null> {
    for (const version of this.examVersions.values()) {
      if (version.exam_track_id === examTrackId && version.exam_year === year) {
        return version;
      }
    }
    return null;
  }

  async getLearnerExamAccesses(profileId: string): Promise<LearnerAccessWithDetails[]> {
    const accesses: LearnerAccessWithDetails[] = [];
    for (const access of this.learnerExamAccess.values()) {
      if (access.profile_id === profileId && access.is_active) {
        const track = this.examTracks.get(access.exam_track_id);
        const version = this.examVersions.get(access.exam_version_id);
        if (track && version) {
          accesses.push({
            ...access,
            exam_track_code: track.code,
            exam_year: version.exam_year,
          });
        }
      }
    }
    return accesses;
  }

  async createLearnerExamAccess(
    access: Database["public"]["Tables"]["learner_exam_access"]["Insert"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]> {
    const id = crypto.randomUUID();
    const row: Database["public"]["Tables"]["learner_exam_access"]["Row"] = {
      id,
      profile_id: access.profile_id,
      exam_track_id: access.exam_track_id,
      exam_version_id: access.exam_version_id,
      source_type: access.source_type ?? "PERSONAL",
      institution_id: access.institution_id ?? null,
      is_active: access.is_active ?? true,
      created_at: new Date().toISOString(),
    };
    this.learnerExamAccess.set(id, row);
    return row;
  }

  async updateLearnerExamAccess(
    accessId: string,
    updates: Database["public"]["Tables"]["learner_exam_access"]["Update"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]> {
    const existing = this.learnerExamAccess.get(accessId);
    if (!existing) {
      throw new Error(`Learner exam access record not found: ${accessId}`);
    }
    const updated: Database["public"]["Tables"]["learner_exam_access"]["Row"] = {
      ...existing,
      ...updates,
    };
    this.learnerExamAccess.set(accessId, updated);
    return updated;
  }

  async getInstitutionMemberships(profileId: string): Promise<MembershipWithDetails[]> {
    const memberships: MembershipWithDetails[] = [];
    for (const m of this.institutionMemberships.values()) {
      if (m.profile_id === profileId && m.status === "ACTIVE") {
        const inst = this.institutions.get(m.institution_id);
        memberships.push({
          ...m,
          institution_name: inst?.name ?? "Unknown Institution",
          institution_slug: inst?.slug ?? "unknown",
        });
      }
    }
    return memberships;
  }
}

/**
 * Supabase-backed repository implementation for production execution
 */
export class SupabaseIdentityRepository implements IdentityRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getProfileById(
    profileId: string,
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"] | null> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("*")
      .eq("id", profileId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to query profile: ${error.message}`);
    }
    return data;
  }

  async upsertProfile(
    profile: Database["public"]["Tables"]["profiles"]["Insert"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
    // Only send columns that actually exist in public.profiles (0002_create_identity_and_roles.sql).
    // Email is stored in auth.users, not in public.profiles.
    const dbPayload = {
      id: profile.id,
      full_name: profile.full_name || profile.email || "User",
      status: profile.status ?? "ACTIVE",
    };
    const { data, error } = await (this.supabase.from("profiles") as any)
      .upsert(dbPayload)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to upsert profile: ${error?.message}`);
    }
    return {
      ...data,
      email: profile.email ?? "",
    };
  }

  async updateProfile(
    profileId: string,
    updates: Database["public"]["Tables"]["profiles"]["Update"],
  ): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
    const dbUpdates: Record<string, unknown> = {};
    if (updates.full_name !== undefined && updates.full_name !== null) {
      dbUpdates.full_name = updates.full_name;
    }
    if (updates.status !== undefined) {
      dbUpdates.status = updates.status;
    }
    const { data, error } = await (this.supabase.from("profiles") as any)
      .update(dbUpdates)
      .eq("id", profileId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to update profile: ${error?.message}`);
    }
    return {
      ...data,
      email: updates.email ?? "",
    };
  }

  async getExamTrackByCode(
    code: ExamTrackCode,
  ): Promise<Database["public"]["Tables"]["exam_tracks"]["Row"] | null> {
    const { data, error } = await this.supabase
      .from("exam_tracks")
      .select("*")
      .eq("code", code)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to query exam track: ${error.message}`);
    }
    return data;
  }

  async getExamVersionByTrackAndYear(
    examTrackId: string,
    year: number,
  ): Promise<Database["public"]["Tables"]["exam_versions"]["Row"] | null> {
    const { data, error } = await this.supabase
      .from("exam_versions")
      .select("*")
      .eq("exam_track_id", examTrackId)
      .eq("exam_year", year)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to query exam version: ${error.message}`);
    }
    return data;
  }

  async getLearnerExamAccesses(profileId: string): Promise<LearnerAccessWithDetails[]> {
    const { data, error } = await this.supabase
      .from("learner_exam_access")
      .select(
        `
        *,
        exam_tracks ( code ),
        exam_versions ( exam_year )
      `,
      )
      .eq("profile_id", profileId)
      .eq("status", "ACTIVE");

    if (error) {
      throw new Error(`Failed to query learner exam accesses: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      profile_id: row.profile_id,
      exam_track_id: row.exam_track_id,
      exam_version_id: row.exam_version_id,
      source_type: row.access_source ?? row.source_type ?? "PERSONAL",
      institution_id: row.institution_id,
      is_active: row.status === "ACTIVE",
      created_at: row.created_at,
      exam_track_code: row.exam_tracks?.code,
      exam_year: row.exam_versions?.exam_year,
    }));
  }

  async createLearnerExamAccess(
    access: Database["public"]["Tables"]["learner_exam_access"]["Insert"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]> {
    const dbPayload = {
      profile_id: access.profile_id,
      exam_track_id: access.exam_track_id,
      exam_version_id: access.exam_version_id,
      access_source: access.source_type ?? "PERSONAL",
      institution_id: access.institution_id ?? null,
      status: access.is_active === false ? "SUSPENDED" : "ACTIVE",
    };
    const { data, error } = await (this.supabase.from("learner_exam_access") as any)
      .insert(dbPayload)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to create learner exam access: ${error?.message}`);
    }
    return {
      ...data,
      source_type: data.access_source ?? data.source_type ?? "PERSONAL",
      is_active: data.status === "ACTIVE",
    };
  }

  async updateLearnerExamAccess(
    accessId: string,
    updates: Database["public"]["Tables"]["learner_exam_access"]["Update"],
  ): Promise<Database["public"]["Tables"]["learner_exam_access"]["Row"]> {
    const dbUpdates: Record<string, unknown> = {};
    if (updates.exam_version_id !== undefined) dbUpdates.exam_version_id = updates.exam_version_id;
    if (updates.source_type !== undefined) dbUpdates.access_source = updates.source_type;
    if (updates.is_active !== undefined) {
      dbUpdates.status = updates.is_active ? "ACTIVE" : "SUSPENDED";
    }
    const { data, error } = await (this.supabase.from("learner_exam_access") as any)
      .update(dbUpdates)
      .eq("id", accessId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to update learner exam access: ${error?.message}`);
    }
    return {
      ...data,
      source_type: data.access_source ?? data.source_type ?? "PERSONAL",
      is_active: data.status === "ACTIVE",
    };
  }

  async getInstitutionMemberships(profileId: string): Promise<MembershipWithDetails[]> {
    const { data, error } = await this.supabase
      .from("institution_memberships")
      .select(
        `
        *,
        institutions ( name, slug )
      `,
      )
      .eq("profile_id", profileId)
      .eq("status", "ACTIVE");

    if (error) {
      throw new Error(`Failed to query memberships: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      institution_id: row.institution_id,
      profile_id: row.profile_id,
      role: row.role,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      institution_name: row.institutions?.name ?? "Unknown Institution",
      institution_slug: row.institutions?.slug ?? "unknown",
    }));
  }
}

/**
 * Singleton repository factory
 */
let cachedRepository: IdentityRepository | null = null;

export function getIdentityRepository(): IdentityRepository {
  if (cachedRepository) {
    return cachedRepository;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdminClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
    cachedRepository = new SupabaseIdentityRepository(supabase);
  } else {
    cachedRepository = new InMemoryIdentityRepository();
  }

  return cachedRepository;
}
