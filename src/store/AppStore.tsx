import { createContext, useContext, useMemo, useState, useEffect, type ReactNode } from 'react';
import type { CoordinationPlan, NotificationItem, Project } from '../data/types';
import { getCityBundle } from '../data/citySeed';
import { CITIES, DEFAULT_CITY_ID, getCity, type CityMeta } from '../data/cities';
import { detectConflicts, daysSince, type ConflictGroup } from '../lib/engine';
import { readStoredRecord, writeStoredValue } from '../lib/storage';

const STORAGE_KEY = 'underground-one:selected-city';
const THEME_STORAGE_KEY = 'underground-one:theme';
const PROJECTS_STORAGE_KEY = 'underground-one:v2:projects';
const PLANS_STORAGE_KEY = 'underground-one:v2:plans';
const NOTIFICATIONS_STORAGE_KEY = 'underground-one:v2:notifications';

type Theme = 'light' | 'dark';

function loadInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

interface AppState {
  city: CityMeta;
  cityId: string;
  setCityId: (id: string) => void;
  cities: CityMeta[];
  isSwitchingCity: boolean;
  theme: Theme;
  toggleTheme: () => void;

  projects: Project[];
  conflicts: ConflictGroup[];
  plans: CoordinationPlan[];
  notifications: NotificationItem[];

  addProject: (p: Project) => void;
  createPlanFromConflict: (conflict: ConflictGroup) => CoordinationPlan;
  respondToPlan: (planId: string, status: CoordinationPlan['status'], reason?: string) => void;
  rescheduleConflict: (conflict: ConflictGroup, newStart: string, newEnd: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  addNotification: (n: Omit<NotificationItem, 'id' | 'timestamp' | 'read' | 'cityId'>) => void;
}

const Ctx = createContext<AppState | null>(null);

let planSeq = 1;
let notifSeq = 1;

function seedNotifications(cityId: string, conflicts: ConflictGroup[]): NotificationItem[] {
  const items: NotificationItem[] = [];
  const critical = conflicts.filter((c) => c.risk === 'CRITICAL').slice(0, 3);
  for (const c of critical) {
    items.push({
      id: `NOTIF-${notifSeq++}`,
      cityId,
      type: 'critical',
      message: `Critical excavation conflict detected on ${c.road.name} — ${c.departments.length} departments overlapping.`,
      roadId: c.roadId,
      timestamp: new Date().toISOString(),
      read: false,
    });
  }
  const recentlyResurfaced = getCityBundle(cityId).roads.find((road) => {
    const days = daysSince(road.lastResurfaced);
    return days >= 0 && days < 90;
  });
  if (recentlyResurfaced) {
    items.push({
      id: `NOTIF-${notifSeq++}`,
      cityId,
      type: 'warning',
      message: `${recentlyResurfaced.name} was resurfaced recently — review pending requests nearby.`,
      roadId: recentlyResurfaced.id,
      timestamp: new Date().toISOString(),
      read: false,
    });
  }
  return items;
}

function loadInitialCityId(): string {
  if (typeof window === 'undefined') return DEFAULT_CITY_ID;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && CITIES.some((c) => c.id === stored)) return stored;
  } catch {
    // localStorage unavailable — fall through to default
  }
  return DEFAULT_CITY_ID;
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [cityId, setCityIdState] = useState<string>(loadInitialCityId);
  const [isSwitchingCity, setIsSwitchingCity] = useState(false);
  const [theme, setTheme] = useState<Theme>(loadInitialTheme);

  const [projectsByCity, setProjectsByCity] = useState<Record<string, Project[]>>(() => readStoredRecord<Project[]>(PROJECTS_STORAGE_KEY));
  const [plansByCity, setPlansByCity] = useState<Record<string, CoordinationPlan[]>>(() => readStoredRecord<CoordinationPlan[]>(PLANS_STORAGE_KEY));
  const [notificationsByCity, setNotificationsByCity] = useState<Record<string, NotificationItem[]>>(() => readStoredRecord<NotificationItem[]>(NOTIFICATIONS_STORAGE_KEY));

  const city = getCity(cityId);

  function ensureCityLoaded(id: string) {
    setProjectsByCity((prev) => {
      if (prev[id]) return prev;
      return { ...prev, [id]: getCityBundle(id).projects };
    });
    setNotificationsByCity((prev) => {
      if (prev[id]) return prev;
      const conflicts = detectConflicts(getCityBundle(id).projects);
      return { ...prev, [id]: seedNotifications(id, conflicts) };
    });
    setPlansByCity((prev) => (prev[id] ? prev : { ...prev, [id]: [] }));
  }

  useEffect(() => {
    ensureCityLoaded(cityId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeStoredValue(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => writeStoredValue(PROJECTS_STORAGE_KEY, projectsByCity), [projectsByCity]);
  useEffect(() => writeStoredValue(PLANS_STORAGE_KEY, plansByCity), [plansByCity]);
  useEffect(() => writeStoredValue(NOTIFICATIONS_STORAGE_KEY, notificationsByCity), [notificationsByCity]);

  function toggleTheme() {
    setTheme((current) => current === 'light' ? 'dark' : 'light');
  }

  function setCityId(id: string) {
    if (id === cityId) return;
    setIsSwitchingCity(true);
    ensureCityLoaded(id);
    window.setTimeout(() => {
      setCityIdState(id);
      try {
        window.localStorage.setItem(STORAGE_KEY, id);
      } catch {
        // ignore persistence failures (private browsing, etc.)
      }
      setIsSwitchingCity(false);
    }, 220);
  }

  const projects = projectsByCity[cityId] ?? getCityBundle(cityId).projects;
  const plans = plansByCity[cityId] ?? [];
  const notifications = notificationsByCity[cityId] ?? [];
  const conflicts = useMemo(() => detectConflicts(projects), [projects]);

  function addProject(p: Project) {
    setProjectsByCity((prev) => ({ ...prev, [cityId]: [...(prev[cityId] ?? getCityBundle(cityId).projects), p] }));
  }

  function addNotification(n: Omit<NotificationItem, 'id' | 'timestamp' | 'read' | 'cityId'>) {
    const current = notificationsByCity[cityId] ?? [];
    const highestId = current.reduce((highest, item) => {
      const match = item.id.match(/^NOTIF-(\d+)$/);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
    const nextId = Math.max(notifSeq, highestId + 1);
    notifSeq = nextId + 1;
    setNotificationsByCity((prev) => ({
      ...prev,
      [cityId]: [
        { ...n, id: `NOTIF-${nextId}`, cityId, timestamp: new Date().toISOString(), read: false },
        ...(prev[cityId] ?? []),
      ],
    }));
  }

  function createPlanFromConflict(conflict: ConflictGroup): CoordinationPlan {
    const currentPlans = plansByCity[cityId] ?? [];
    const existing = currentPlans.find(
      (p) => p.roadId === conflict.roadId && p.projectIds.join() === conflict.projects.map((x) => x.id).join() && p.status !== 'Rejected',
    );
    if (existing) return existing;
    const highestPlanId = currentPlans.reduce((highest, item) => {
      const match = item.id.match(/^CO-(\d+)$/);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
    planSeq = Math.max(planSeq, highestPlanId + 1);
    const plan: CoordinationPlan = {
      id: `CO-${String(planSeq++).padStart(4, '0')}`, 
      cityId,
      roadId: conflict.roadId,
      projectIds: conflict.projects.map((p) => p.id),
      departments: conflict.departments,
      windowStart: conflict.windowStart,
      windowEnd: conflict.windowEnd,
      status: 'Awaiting Coordination',
      savingsLakh: conflict.savingsLakh,
      disruptionBefore: conflict.disruptionBefore,
      disruptionAfter: conflict.disruptionAfter,
      departmentResponses: Object.fromEntries(conflict.departments.map((d) => [d, 'Pending'])) as any,
    };
    setPlansByCity((prev) => ({ ...prev, [cityId]: [plan, ...currentPlans] }));
    addNotification({
      type: 'info',
      message: `Coordination plan ${plan.id} created for ${conflict.road.name} — awaiting department responses.`,
      roadId: conflict.roadId,
    });
    return plan;
  }

  function respondToPlan(planId: string, status: CoordinationPlan['status'], reason?: string) {
    const currentPlans = plansByCity[cityId] ?? [];
    const plan = currentPlans.find((p) => p.id === planId);
    setPlansByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((p) => {
        if (p.id !== planId) return p;
        const departmentResponses = status === 'Coordination Approved'
          ? Object.fromEntries(p.departments.map((department) => [department, 'Accepted'])) as CoordinationPlan['departmentResponses']
          : status === 'Rejected'
            ? Object.fromEntries(p.departments.map((department) => [department, 'Declined'])) as CoordinationPlan['departmentResponses']
            : p.departmentResponses;
        return {
          ...p,
          status,
          departmentResponses,
          ...(status === 'Rejected' && reason ? { rejectionReason: reason } : {}),
        };
      }),
    }));
    if (status === 'Coordination Approved' && plan) {
      setProjectsByCity((prev) => ({
        ...prev,
        [cityId]: (prev[cityId] ?? []).map((pr) =>
          plan.projectIds.includes(pr.id) ? { ...pr, status: 'Coordinated', coordinationId: planId } : pr,
        ),
      }));
      addNotification({ type: 'success', message: `Coordination approved for plan ${planId}.`, roadId: plan.roadId });
    }
    if (status === 'Rejected' && plan) {
      addNotification({ type: 'warning', message: `Coordination recommendation rejected for plan ${planId}.`, roadId: plan.roadId });
    }
  }

  function rescheduleConflict(conflict: ConflictGroup, newStart: string, newEnd: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(`${newStart}T00:00:00`);
    const end = new Date(`${newEnd}T00:00:00`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start < today || end < start) return;

    const ids = new Set(conflict.projects.map((project) => project.id));
    const currentProjects = projectsByCity[cityId] ?? getCityBundle(cityId).projects;
    const updatedProjects = currentProjects.map((project) => ids.has(project.id)
      ? { ...project, startDate: newStart, endDate: newEnd }
      : project);
    const updatedConflict = detectConflicts(updatedProjects).find((candidate) =>
      candidate.roadId === conflict.roadId &&
      candidate.projects.length === conflict.projects.length &&
      candidate.projects.every((project) => ids.has(project.id))
    );

    setProjectsByCity((prev) => ({ ...prev, [cityId]: updatedProjects }));
    setPlansByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((plan) => {
        const matches = plan.roadId === conflict.roadId && plan.projectIds.length === ids.size && plan.projectIds.every((id) => ids.has(id));
        if (!matches) return plan;
        return {
          ...plan,
          windowStart: newStart,
          windowEnd: newEnd,
          savingsLakh: updatedConflict?.savingsLakh ?? plan.savingsLakh,
          disruptionBefore: updatedConflict?.disruptionBefore ?? plan.disruptionBefore,
          disruptionAfter: updatedConflict?.disruptionAfter ?? plan.disruptionAfter,
        };
      }),
    }));
    addNotification({
      type: 'info',
      message: `New execution window proposed for ${conflict.road.name}: ${newStart} – ${newEnd}. Conflict re-evaluated.`,
      roadId: conflict.roadId,
    });
  }

  function markRead(id: string) {
    setNotificationsByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }

  function markAllRead() {
    setNotificationsByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((n) => ({ ...n, read: true })),
    }));
  }

  const value: AppState = {
    city,
    cityId,
    setCityId,
    cities: CITIES,
    isSwitchingCity,
    theme,
    toggleTheme,
    projects,
    conflicts,
    plans,
    notifications,
    addProject,
    createPlanFromConflict,
    respondToPlan,
    rescheduleConflict,
    markRead,
    markAllRead,
    addNotification,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppStore must be used within AppStoreProvider');
  return ctx;
}
