import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import type { CurrentUserDto, ExamAccessDto, ExamTrackCode } from "@MedPrep/api-contracts";
import { apiClient, type ClientUserRole } from "../api/client";
import { supabase, isSupabaseConfigured } from "../auth/supabase";

interface AuthContextType {
  user: CurrentUserDto | null;
  userRole: ClientUserRole;
  activeTrack: ExamTrackCode | null;
  activeExamAccess: ExamAccessDto | null;
  availableTracks: ExamTrackCode[];
  isLoading: boolean;
  isAuthenticated: boolean;
  hasExamAccess: boolean;
  canUploadResources: boolean;
  setActiveTrack: (track: ExamTrackCode) => void;
  selectTrack: (trackCode: "NEET_UG" | "IMAT" | "BOTH", examYear?: number) => Promise<void>;
  login: (
    email: string,
    token?: string,
    explicitTrack?: ExamTrackCode,
    role?: ClientUserRole,
  ) => Promise<void>;
  logout: () => void;
  refreshIdentity: (preferredTrack?: ExamTrackCode) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUserDto | null>(null);
  const [activeTrack, setActiveTrackState] = useState<ExamTrackCode | null>(() => {
    return (localStorage.getItem("medprep_active_track") as ExamTrackCode) || null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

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
      console.error("Failed to load user identity:", err);
      setUser(null);
      setActiveTrackState(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          apiClient.setToken(session.access_token);
          fetchIdentity();
        } else {
          setIsLoading(false);
        }
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) {
          apiClient.setToken(session.access_token);
          fetchIdentity();
        } else {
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
  }, [fetchIdentity]);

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
    setActiveTrackState(null);
    localStorage.removeItem("medprep_auth_token");
    localStorage.removeItem("medprep_user_role");
    localStorage.removeItem("medprep_active_track");
  }, []);

  const availableTracks = useMemo(() => user?.activeTracks || [], [user]);
  const userRole: ClientUserRole = useMemo(() => user?.role || apiClient.getRole(), [user]);
  const canUploadResources = useMemo(
    () => userRole === "FACULTY" || userRole === "INSTITUTE_ADMIN" || userRole === "PLATFORM_ADMIN",
    [userRole],
  );

  const activeExamAccess = useMemo(() => {
    if (!user || !activeTrack) return null;
    return user.examAccesses.find((acc) => acc.examTrackCode === activeTrack) || null;
  }, [user, activeTrack]);

  const value = useMemo(
    () => ({
      user,
      userRole,
      activeTrack,
      activeExamAccess,
      availableTracks,
      isLoading,
      isAuthenticated: Boolean(user),
      hasExamAccess: (user?.activeTracks.length ?? 0) > 0 || Boolean(activeTrack),
      canUploadResources,
      setActiveTrack,
      selectTrack,
      login,
      logout,
      refreshIdentity: fetchIdentity,
    }),
    [
      user,
      userRole,
      activeTrack,
      activeExamAccess,
      availableTracks,
      isLoading,
      canUploadResources,
      setActiveTrack,
      selectTrack,
      login,
      logout,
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
