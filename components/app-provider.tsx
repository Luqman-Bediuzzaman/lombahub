"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { UserProfile, WorkspaceItem, WorkspaceStatus, Competition } from "@/lib/types";
import {type FieldEntry,type FilterLabels} from "@/lib/editorial/fields";
import { EMPTY_PROFILE, restoreProfile, catalogCategories, activePreferredCategories, savePreferredCategories } from "@/lib/profile-context";
import { competitions as demoCompetitions } from "@/lib/demo-data";
import { reconcileCompareIds, toggleCompareId } from "@/lib/compare-selection";
import { reconcileWorkspace, toggleWorkspaceItem } from "@/lib/workspace-selection";

const STORAGE_KEY = "jejakarsa-workspace-v1";
const PROFILE_KEY = "jejakarsa-profile-v1";
const COMPARE_KEY = "jejakarsa-compare-v1";

const emptyProfile = EMPTY_PROFILE;

type AppContextValue = {
  competitions: Competition[];
  fields: FieldEntry[];
  availableCategories: string[];
  filterLabels?: FilterLabels;
  catalogMode: "demo" | "live" | "unavailable";
  profile: UserProfile;
  updateProfile: (profile: UserProfile) => void;
  resetProfile: () => void;
  workspace: WorkspaceItem[];
  isSaved: (competitionId: string) => boolean;
  toggleSaved: (competitionId: string) => void;
  updateStatus: (competitionId: string, status: WorkspaceStatus) => void;
  toggleChecklist: (competitionId: string, task: string) => void;
  updateNotes: (competitionId: string, notes: string) => void;
  compareIds: string[];
  toggleCompare: (competitionId: string) => void;
  removeFromWorkspace: (competitionId: string) => void;
  hydrated: boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children, competitions = demoCompetitions, catalogMode = "demo", fields = [], filterLabels }: { children: ReactNode; competitions?: Competition[]; catalogMode?: "demo" | "live" | "unavailable"; fields?: FieldEntry[]; filterLabels?: FilterLabels }) {
  const [storedProfile, setProfile] = useState<UserProfile>(emptyProfile);
  const availableCategories = useMemo(() => catalogCategories(competitions), [competitions]);
  const profile = useMemo(() => ({ ...storedProfile, preferredCategories: activePreferredCategories(storedProfile.preferredCategories, fields, availableCategories) }), [storedProfile, fields, availableCategories]);
  const [storedWorkspace, setWorkspace] = useState<WorkspaceItem[]>([]);
  const workspace = useMemo(() => reconcileWorkspace(storedWorkspace, competitions, catalogMode), [storedWorkspace, competitions, catalogMode]);
  const [storedCompareIds, setCompareIds] = useState<string[]>([]);
  const compareIds = useMemo(() => reconcileCompareIds(storedCompareIds, competitions, catalogMode), [storedCompareIds, competitions, catalogMode]);
  const [hydrated, setHydrated] = useState(false);
  // Refreshing the catalog must not rewrite unchanged choices (especially
  // when another tab is open on this origin).
  const lastWorkspaceJson = useRef<string | null>(null);
  const lastCompareJson = useRef<string | null>(null);

  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem(PROFILE_KEY);
      if (savedProfile) setProfile(restoreProfile(JSON.parse(savedProfile)));
    } catch { /* Invalid profile must not prevent reading selections. */ }
    try {
      const savedWorkspace = localStorage.getItem(STORAGE_KEY);
      lastWorkspaceJson.current = savedWorkspace;
      if (savedWorkspace) setWorkspace(reconcileWorkspace(JSON.parse(savedWorkspace), competitions, catalogMode));
    } catch { /* Invalid workspace must not prevent reading comparison IDs. */ }
    try {
      const savedCompare = localStorage.getItem(COMPARE_KEY);
      lastCompareJson.current = savedCompare;
      if (savedCompare) setCompareIds(reconcileCompareIds(JSON.parse(savedCompare), competitions, catalogMode));
    } catch {
      // Invalid JSON or unavailable storage.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    // Commit the same filtered IDs to state and storage; withdrawn IDs cannot
    // reappear merely because a later catalog publishes that ID again.
    if (storedCompareIds.length !== compareIds.length || storedCompareIds.some((id, i) => id !== compareIds[i])) {
      setCompareIds(compareIds);
    }
    const json = JSON.stringify(compareIds);
    if (json !== lastCompareJson.current) {
      try { localStorage.setItem(COMPARE_KEY, json); lastCompareJson.current = json; } catch { /* Session remains usable. */ }
    }
  }, [storedCompareIds, compareIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    // The exposed workspace, persisted workspace, and badge count use the same
    // reconciled snapshot. Do not let a removed ID return on republication.
    if (storedWorkspace.length !== workspace.length || storedWorkspace.some((item, i) => item !== workspace[i])) {
      setWorkspace(workspace);
    }
    const json = JSON.stringify(workspace);
    if (json !== lastWorkspaceJson.current) {
      try { localStorage.setItem(STORAGE_KEY, json); lastWorkspaceJson.current = json; } catch { /* Session remains usable. */ }
    }
  }, [storedWorkspace, workspace, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(storedProfile)); } catch { /* Session remains usable. */ }
  }, [storedProfile, hydrated]);

  const updateProfile = useCallback((next: UserProfile) => setProfile(previous => ({ ...next, preferredCategories: savePreferredCategories(previous.preferredCategories, next.preferredCategories, fields, availableCategories, catalogMode === "unavailable") })), [fields, availableCategories, catalogMode]);
  const resetProfile = useCallback(() => setProfile(emptyProfile), []);

  const isSaved = useCallback((competitionId: string) => workspace.some((item) => item.competitionId === competitionId), [workspace]);

  const toggleSaved = useCallback((competitionId: string) => {
    setWorkspace(current => toggleWorkspaceItem(current, competitionId, competitions, catalogMode));
  }, [competitions, catalogMode]);

  const updateStatus = useCallback((competitionId: string, status: WorkspaceStatus) => {
    setWorkspace((current) => current.map((item) => item.competitionId === competitionId ? { ...item, status, updatedAt: new Date().toISOString() } : item));
  }, []);

  const toggleChecklist = useCallback((competitionId: string, task: string) => {
    setWorkspace((current) => current.map((item) => item.competitionId === competitionId ? { ...item, checklist: { ...item.checklist, [task]: !item.checklist[task] }, updatedAt: new Date().toISOString() } : item));
  }, []);

  const updateNotes = useCallback((competitionId: string, notes: string) => {
    setWorkspace((current) => current.map((item) => item.competitionId === competitionId ? { ...item, notes, updatedAt: new Date().toISOString() } : item));
  }, []);

  const toggleCompare = useCallback((competitionId: string) => {
    setCompareIds(current => toggleCompareId(current, competitionId, competitions, catalogMode));
  }, [competitions, catalogMode]);

  const removeFromWorkspace = useCallback((competitionId: string) => {
    setWorkspace((current) => current.filter((item) => item.competitionId !== competitionId));
  }, []);

  const value = useMemo(() => ({ competitions, fields, availableCategories, filterLabels, catalogMode, profile, updateProfile, resetProfile, workspace, isSaved, toggleSaved, updateStatus, toggleChecklist, updateNotes, compareIds, toggleCompare, removeFromWorkspace, hydrated }), [competitions, fields, availableCategories, filterLabels, catalogMode, profile, updateProfile, resetProfile, workspace, isSaved, toggleSaved, updateStatus, toggleChecklist, updateNotes, compareIds, toggleCompare, removeFromWorkspace, hydrated]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
