import { createContext, useContext, useMemo, useState, useEffect, type ReactNode } from 'react';
import type { CoordinationPlan, NotificationItem, Project } from '../data/types';
import { getCityBundle } from '../data/citySeed';
import { CITIES, DEFAULT_CITY_ID, getCity, type CityMeta } from '../data/cities';
import { detectConflicts, type ConflictGroup } from '../lib/engine';

const STORAGE_KEY = 'underground-one:selected-city';

interface AppState {
  city: CityMeta;
  cityId: string;
  setCityId: (id: string) => void;
  cities: CityMeta[];
  isSwitchingCity: boolean;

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
      timestamp: '2026-09-01T08:15:00',
      read: false,
    });
  }
  const recentlyResurfaced = getCityBundle(cityId).roads.find((r) => {
    const days = Math.round((new Date('2026-09-01').getTime() - new Date(r.lastResurfaced).getTime()) / 86400000);
    return days < 90;
  });
  if (recentlyResurfaced) {
    items.push({
      id: `NOTIF-${notifSeq++}`,
      cityId,
      type: 'warning',
      message: `${recentlyResurfaced.name} was resurfaced recently — review pending requests nearby.`,
      roadId: recentlyResurfaced.id,
      timestamp: '2026-09-01T07:40:00',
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

  const [projectsByCity, setProjectsByCity] = useState<Record<string, Project[]>>({});
  const [plansByCity, setPlansByCity] = useState<Record<string, CoordinationPlan[]>>({});
  const [notificationsByCity, setNotificationsByCity] = useState<Record<string, NotificationItem[]>>({});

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
    setNotificationsByCity((prev) => ({
      ...prev,
      [cityId]: [
        { ...n, id: `NOTIF-${notifSeq++}`, cityId, timestamp: new Date().toISOString(), read: false },
        ...(prev[cityId] ?? []),
      ],
    }));
  }

  function createPlanFromConflict(conflict: ConflictGroup): CoordinationPlan {
    const currentPlans = plansByCity[cityId] ?? [];
    const existing = currentPlans.find(
      (p) => p.roadId === conflict.roadId && p.projectIds.join() === conflict.projects.map((x) => x.id).join(),
    );
    if (existing) return existing;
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

  function respondToPlan(planId: string, status: CoordinationPlan['status']) {
    const currentPlans = plansByCity[cityId] ?? [];
    const plan = currentPlans.find((p) => p.id === planId);
    setPlansByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((p) => (p.id === planId ? { ...p, status } : p)),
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
    const ids = new Set(conflict.projects.map((p) => p.id));
    setProjectsByCity((prev) => ({
      ...prev,
      [cityId]: (prev[cityId] ?? []).map((pr) => (ids.has(pr.id) ? { ...pr, startDate: newStart, endDate: newEnd } : pr)),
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
