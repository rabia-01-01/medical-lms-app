import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import type {
  AdminUserDto,
  CurrentUserDto,
  ExamAccessDto,
  ExamTrackCode,
} from "@MedPrep/api-contracts";
import { apiClient, type ClientUserRole } from "../api/client";
import { supabase, isSupabaseConfigured } from "../auth/supabase";

const SEE_AS_STORAGE_KEY = "medprep_see_as_user_v1";

function buildPreviewUserDto(target: AdminUserDto): CurrentUserDto {
  const tracks: ExamTrackCode[] =
    target.examTracks.length > 0 ? target.examTracks : ["NEET_UG"];
  return {
    id: target.id,
    email: target.email,
    fullName: target.fullName,
    phone: null,
    avatarPath: null,
    preferredInterfaceLanguage: "en",
    role: target.role,
    referralCode: target.referralCode ?? null,
    status: target.status,
    activeTracks: tracks,
    examAccesses: tracks.map((trk) => ({
      id: `preview-acc-${target.id}-${trk.toLowerCase()}`,
      profileId: target.id,
      examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
      examTrackCode: trk,
      examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
      examYear: 2026,
      accessSource: target.role === "STUDENT" ? "PERSONAL" : "INSTITUTION",
      institutionId: target.role === "STUDENT" ? null : "inst-apex-medical",
      status: target.status,
      validFrom: target.createdAt,
      validUntil: null,
    })),
    memberships: [],
  };
}

interface AuthContextType {
  user: CurrentUserDto | null;
  actualUser: CurrentUserDto | null;
  userRole: ClientUserRole;
  activeTrack: ExamTrackCode | null;
  activeExamAccess: ExamAccessDto | null;
  availableTracks: ExamTrackCode[];
  isLoading: boolean;
  isAuthenticated: boolean;
  isImpersonating: boolean;
  isPasswordRecovery: boolean;
  hasExamAccess: boolean;
  canUploadResources: boolean;
  isAdmin: boolean;
  setActiveTrack: (track: ExamTrackCode) => void;
  selectTrack: (trackCode: "NEET_UG" | "IMAT" | "BOTH", examYear?: number) => Promise<void>;
  login: (
    email: string,
    token?: string,
    explicitTrack?: ExamTrackCode,
    role?: ClientUserRole,
  ) => Promise<void>;
  logout: () => void;
  startSeeAs: (target: AdminUserDto) => void;
  stopSeeAs: () => void;
  completePasswordRecovery: (newPassword: string) => Promise<void>;
  clearPasswordRecovery: () => void;
  refreshIdentity: (preferredTrack?: ExamTrackCode) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUserDto | null>(null);
  const [impersonatedUser, setImpersonatedUser] = useState<CurrentUserDto | null>(() => {
    try {
      const raw = sessionStorage.getItem(SEE_AS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CurrentUserDto) : null;
    } catch {
      return null;
    }
  });
  const [activeTrack, setActiveTrackState] = useState<ExamTrackCode | null>(() => {
    return (localStorage.getItem("medprep_active_track") as ExamTrackCode) || null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const fetchIdentity = useCallback(async (preferredTrack?: ExamTrackCode) => {
    try {
      const profile = await apiClient.getMe();
      setUser(profile);
      if (profile.role) {
        apiClient.setRole(profile.role);
      }

      const stored = (localStorage.getItem("medprep_active_track") as ExamTrackCode) || null;
      const target = preferredTrack || stored;

      if (target && profile.activeTracks.includes(target)) {
        setActiveTrackState(target);
        localStorage.setItem("medprep_active_track", target);
      } else if (profile.activeTracks.length > 0) {
        const defaultTrack = profile.activeTracks[0];
        setActiveTrackState(defaultTrack);
        localStorage.setItem("medprep_active_track", defaultTrack);
      } else if (preferredTrack) {
        setActiveTrackState(preferredTrack);
        localStorage.setItem("medprep_active_track", preferredTrack);
      } else {
        setActiveTrackState(null);
        localStorage.removeItem("medprep_active_track");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/invalid input syntax for type uuid|unauthorized|invalid session token|expired/i.test(msg)) {
        apiClient.setToken(null);
        localStorage.removeItem("medprep_auth_token");
        localStorage.removeItem("medprep_active_session_user");
        localStorage.removeItem("medprep_user_role");
      } else {
        console.error("Failed to load user identity:", err);
      }
      setUser(null);
      setActiveTrackState(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const syncSupabaseSession = useCallback(
    (session: {
      access_token: string;
      user: { id: string; email?: string; user_metadata?: Record<string, unknown> };
    }) => {
      const meta = session.user.user_metadata || {};
      const metaRole = (meta.role as ClientUserRole | undefined) || "STUDENT";
      const metaTrack = (meta.exam_track as string | undefined) || "NEET_UG";
      const tracks: ExamTrackCode[] =
        metaTrack === "BOTH"
          ? ["NEET_UG", "IMAT"]
          : metaTrack === "IMAT"
            ? ["IMAT"]
            : ["NEET_UG"];

      const fallbackDto: CurrentUserDto = {
        id: session.access_token,
        email: session.user.email || "",
        fullName: (meta.full_name as string | undefined) || session.user.email || null,
        phone: (meta.phone as string | undefined) || null,
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: metaRole,
        referralCode: (meta.referral_code as string | undefined) || null,
        status: "ACTIVE",
        activeTracks: tracks,
        examAccesses: tracks.map((trk) => ({
          id: `acc-${session.user.id}-${trk.toLowerCase()}`,
          profileId: session.user.id,
          examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
          examTrackCode: trk,
          examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
          examYear: 2026,
          accessSource: metaRole === "STUDENT" ? "PERSONAL" : "INSTITUTION",
          institutionId: metaRole === "STUDENT" ? null : "inst-apex-medical",
          status: "ACTIVE",
          validFrom: new Date().toISOString(),
          validUntil: null,
        })),
        memberships: [],
      };
      localStorage.setItem("medprep_active_session_user", JSON.stringify(fallbackDto));
      apiClient.setToken(session.access_token);
      apiClient.setRole(metaRole);
      fetchIdentity(tracks[0]);
    },
    [fetchIdentity],
  );

  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth
        .getSession()
        .then(({ data: { session } }) => {
          if (session) {
            syncSupabaseSession(session);
          } else {
            const existingToken = apiClient.getToken();
            if (existingToken && existingToken.split(".").length !== 3) {
              // Clear stale non-JWT tokens (e.g. legacy "usr-..." IDs)
              apiClient.setToken(null);
              localStorage.removeItem("medprep_auth_token");
              localStorage.removeItem("medprep_active_session_user");
              localStorage.removeItem("medprep_user_role");
              setIsLoading(false);
            } else if (existingToken) {
              fetchIdentity();
            } else {
              setIsLoading(false);
            }
          }
        })
        .catch(() => {
          if (apiClient.getToken()) {
            fetchIdentity();
          } else {
            setIsLoading(false);
          }
        });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          setIsPasswordRecovery(true);
        }
        if (session) {
          syncSupabaseSession(session);
        } else if (!apiClient.getToken()) {
          apiClient.setToken(null);
          setUser(null);
          setIsLoading(false);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      const existingToken = apiClient.getToken();
      if (existingToken) {
        fetchIdentity();
      } else {
        setIsLoading(false);
      }
    }
  }, [fetchIdentity, syncSupabaseSession]);

  const setActiveTrack = useCallback((track: ExamTrackCode) => {
    setActiveTrackState(track);
    localStorage.setItem("medprep_active_track", track);
  }, []);

  const selectTrack = useCallback(
    async (trackCode: "NEET_UG" | "IMAT" | "BOTH", examYear = 2026) => {
      setIsLoading(true);
      try {
        await apiClient.selectExamTrack({ trackCode, examYear });
        const preferred: ExamTrackCode = trackCode === "BOTH" ? "NEET_UG" : trackCode;
        localStorage.setItem("medprep_active_track", preferred);
        setActiveTrackState(preferred);
        await fetchIdentity(preferred);
      } finally {
        setIsLoading(false);
      }
    },
    [fetchIdentity],
  );

  const login = useCallback(
    async (
      _email: string,
      token = "usr-demo-neet",
      explicitTrack?: ExamTrackCode,
      role: ClientUserRole = "STUDENT",
    ) => {
      setIsLoading(true);
      apiClient.setToken(token);
      apiClient.setRole(role);
      if (explicitTrack) {
        localStorage.setItem("medprep_active_track", explicitTrack);
        setActiveTrackState(explicitTrack);
      }
      try {
        await fetchIdentity(explicitTrack);
      } finally {
        setIsLoading(false);
      }
    },
    [fetchIdentity],
  );

  const logout = useCallback(() => {
    if (isSupabaseConfigured) {
      supabase.auth.signOut();
    }
    apiClient.setToken(null);
    apiClient.setRole("STUDENT");
    setUser(null);
    setImpersonatedUser(null);
    setActiveTrackState(null);
    sessionStorage.removeItem(SEE_AS_STORAGE_KEY);
    localStorage.removeItem("medprep_auth_token");
    localStorage.removeItem("medprep_user_role");
    localStorage.removeItem("medprep_active_track");
    localStorage.removeItem("medprep_active_session_user");
    setIsPasswordRecovery(false);
  }, []);

  const realRole: ClientUserRole = useMemo(() => user?.role || apiClient.getRole(), [user]);
  const realIsAdmin = useMemo(
    () => realRole === "INSTITUTE_ADMIN" || realRole === "PLATFORM_ADMIN",
    [realRole],
  );

  const startSeeAs = useCallback(
    (target: AdminUserDto) => {
      if (!realIsAdmin) return;
      const preview = buildPreviewUserDto(target);
      setImpersonatedUser(preview);
      sessionStorage.setItem(SEE_AS_STORAGE_KEY, JSON.stringify(preview));
      if (preview.activeTracks.length > 0) {
        setActiveTrackState(preview.activeTracks[0]);
      }
    },
    [realIsAdmin],
  );

  const stopSeeAs = useCallback(() => {
    setImpersonatedUser(null);
    sessionStorage.removeItem(SEE_AS_STORAGE_KEY);
    const stored = (localStorage.getItem("medprep_active_track") as ExamTrackCode) || null;
    if (stored && user?.activeTracks.includes(stored)) {
      setActiveTrackState(stored);
    } else if (user?.activeTracks.length) {
      setActiveTrackState(user.activeTracks[0]);
    }
  }, [user]);

  const completePasswordRecovery = useCallback(async (newPassword: string) => {
    if (!isSupabaseConfigured) {
      throw new Error("Supabase password recovery is not configured.");
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw error;
    }
    setIsPasswordRecovery(false);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const effectiveUser = realIsAdmin && impersonatedUser ? impersonatedUser : user;
  const isImpersonating = Boolean(realIsAdmin && impersonatedUser);

  const availableTracks = useMemo(() => effectiveUser?.activeTracks || [], [effectiveUser]);
  const userRole: ClientUserRole = useMemo(
    () => effectiveUser?.role || apiClient.getRole(),
    [effectiveUser],
  );
  const canUploadResources = useMemo(
    () => userRole === "FACULTY" || userRole === "INSTITUTE_ADMIN" || userRole === "PLATFORM_ADMIN",
    [userRole],
  );
  const isAdmin = useMemo(
    () => userRole === "INSTITUTE_ADMIN" || userRole === "PLATFORM_ADMIN",
    [userRole],
  );

  const activeExamAccess = useMemo(() => {
    if (!effectiveUser || !activeTrack) return null;
    return effectiveUser.examAccesses.find((acc) => acc.examTrackCode === activeTrack) || null;
  }, [effectiveUser, activeTrack]);

  const value = useMemo(
    () => ({
      user: effectiveUser,
      actualUser: user,
      userRole,
      activeTrack,
      activeExamAccess,
      availableTracks,
      isLoading,
      isAuthenticated: Boolean(user),
      isImpersonating,
      isPasswordRecovery,
      hasExamAccess: (effectiveUser?.activeTracks.length ?? 0) > 0 || Boolean(activeTrack),
      canUploadResources,
      isAdmin,
      setActiveTrack,
      selectTrack,
      login,
      logout,
      startSeeAs,
      stopSeeAs,
      completePasswordRecovery,
      clearPasswordRecovery,
      refreshIdentity: fetchIdentity,
    }),
    [
      effectiveUser,
      user,
      userRole,
      activeTrack,
      activeExamAccess,
      availableTracks,
      isLoading,
      isImpersonating,
      isPasswordRecovery,
      canUploadResources,
      isAdmin,
      setActiveTrack,
      selectTrack,
      login,
      logout,
      startSeeAs,
      stopSeeAs,
      completePasswordRecovery,
      clearPasswordRecovery,
      fetchIdentity,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
