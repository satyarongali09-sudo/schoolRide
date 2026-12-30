import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';
import type { TripSessionType } from '@schoolride/types';

export interface RouteStopItem {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  plannedArrivalTime: string; // HH:MM
  sequenceIndex: number;
}

export interface RouteItem {
  id: string;
  name: string;
  sessionType: TripSessionType;
  assignedVehicle: string;
  assignedDriver: string;
  stops: RouteStopItem[];
}

export interface CreateRoutePayload {
  name: string;
  sessionType: TripSessionType;
  assignedVehicle?: string;
  assignedDriver?: string;
  initialStops?: RouteStopItem[];
}

const STORAGE_KEY = 'schoolride_saved_routes';

export class RouteService {
  /**
   * Retrieves all registered transport routes with sequenced stops and geofences
   */
  static async getRoutes(sessionFilter: 'ALL' | 'MORNING' | 'AFTERNOON' = 'ALL'): Promise<RouteItem[]> {
    cleanLegacyMockStorage();

    let loaded: RouteItem[] = [];

    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            loaded = parsed;
          }
        }
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();
      const { data: dbRoutes, error } = await withTimeout(
        supabase
          .from('routes')
          .select(`
            id,
            name,
            route_type,
            estimated_duration_minutes,
            total_distance_km,
            is_active,
            route_stops (
              id,
              sequence_index,
              stop_name,
              latitude,
              longitude,
              geofence_radius_meters,
              planned_arrival_time
            )
          `)
          .order('name'),
        1500
      );

      if (!error && dbRoutes && dbRoutes.length > 0) {
        const localByKey = new Map(
          loaded.map((l) => [`${l.name.toLowerCase()}::${l.sessionType}`, l])
        );
        const mapped: RouteItem[] = dbRoutes.map((r: any) => {
          const sessionType: TripSessionType =
            r.route_type === 'AFTERNOON_DROP' ? 'AFTERNOON' : 'MORNING';
          const localMatch = localByKey.get(`${String(r.name).toLowerCase()}::${sessionType}`);
          return {
            id: r.id,
            name: r.name,
            sessionType,
            assignedVehicle: localMatch?.assignedVehicle || 'Unassigned Vehicle',
            assignedDriver: localMatch?.assignedDriver || 'Unassigned Driver',
            stops: (r.route_stops || [])
              .sort((a: any, b: any) => a.sequence_index - b.sequence_index)
              .map((s: any) => ({
                id: s.id,
                name: s.stop_name,
                latitude: Number(s.latitude),
                longitude: Number(s.longitude),
                geofenceRadiusMeters: Number(s.geofence_radius_meters || 100),
                plannedArrivalTime: s.planned_arrival_time
                  ? String(s.planned_arrival_time).slice(0, 5)
                  : '07:30',
                sequenceIndex: s.sequence_index,
              })),
          };
        });

        const existingKeys = new Set(
          mapped.map((m) => `${m.name.toLowerCase()}::${m.sessionType}`)
        );
        const uniqueLocal = loaded.filter(
          (l) => !existingKeys.has(`${l.name.toLowerCase()}::${l.sessionType}`)
        );
        loaded = [...mapped, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[RouteService] Supabase fetch notice:', err);
    }

    if (sessionFilter === 'ALL') {
      return loaded;
    }
    return loaded.filter((r) => r.sessionType === sessionFilter);
  }

  /**
   * Creates a new transport route corridor
   */
  static async createRoute(payload: CreateRoutePayload): Promise<RouteItem> {
    const cleanName = payload.name.trim();
    if (!cleanName) {
      throw new Error('Route name is required.');
    }

    const newRoute: RouteItem = {
      id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      sessionType: payload.sessionType,
      assignedVehicle: payload.assignedVehicle || 'Unassigned Vehicle',
      assignedDriver: payload.assignedDriver || 'Unassigned Driver',
      stops: payload.initialStops || [
        {
          id: `stop-${Date.now()}-1`,
          name: 'Campus Main Gate (Terminal)',
          latitude: 17.4485,
          longitude: 78.3908,
          geofenceRadiusMeters: 100,
          plannedArrivalTime: payload.sessionType === 'MORNING' ? '07:40' : '15:15',
          sequenceIndex: 1,
        },
      ],
    };

    try {
      const supabase = createClient();
      const { data: schools } = await withTimeout(
        supabase.from('schools').select('id').limit(1),
        1500
      );
      const schoolId = schools?.[0]?.id;

      if (schoolId) {
        const { data: createdRoute } = await supabase
          .from('routes')
          .upsert(
            {
              school_id: schoolId,
              name: newRoute.name,
              route_type:
                newRoute.sessionType === 'AFTERNOON' ? 'AFTERNOON_DROP' : 'MORNING_PICKUP',
              estimated_duration_minutes: Math.max(20, newRoute.stops.length * 10),
              is_active: true,
            },
            { onConflict: 'school_id,name,route_type' }
          )
          .select('id')
          .maybeSingle();

        if (createdRoute?.id) {
          newRoute.id = createdRoute.id;
          if (newRoute.stops.length > 0) {
            await supabase.from('route_stops').delete().eq('route_id', createdRoute.id);
            const stopsToInsert = newRoute.stops.map((s) => ({
              route_id: createdRoute.id,
              sequence_index: s.sequenceIndex,
              stop_name: s.name,
              latitude: s.latitude,
              longitude: s.longitude,
              geofence_radius_meters: s.geofenceRadiusMeters,
              planned_arrival_time: s.plannedArrivalTime.length === 5
                ? `${s.plannedArrivalTime}:00`
                : s.plannedArrivalTime,
            }));
            await supabase.from('route_stops').insert(stopsToInsert);
          }
        }
      }
    } catch (err) {
      console.warn('[RouteService] Database route creation notice:', err);
    }

    this.bulkUpsertLocal([newRoute]);
    return newRoute;
  }

  /**
   * Updates route metadata (name, assignedVehicle, assignedDriver)
   */
  static async updateRoute(route: RouteItem): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase
          .from('routes')
          .update({
            name: route.name,
            route_type: route.sessionType === 'AFTERNOON' ? 'AFTERNOON_DROP' : 'MORNING_PICKUP',
          })
          .eq('id', route.id),
        1500
      );
    } catch {
      // Offline fallback
    }
    this.bulkUpsertLocal([route]);
  }

  /**
   * Creates a reversed afternoon/morning mirror corridor from an existing route
   */
  static async createReversedCorridor(source: RouteItem): Promise<RouteItem> {
    const targetSession: TripSessionType =
      source.sessionType === 'MORNING' ? 'AFTERNOON' : 'MORNING';
    const baseHour = targetSession === 'AFTERNOON' ? 15 : 6;
    const reversedStops: RouteStopItem[] = [...source.stops].reverse().map((s, idx) => {
      const totalMins = baseHour * 60 + 15 + idx * 12;
      const hh = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
      const mm = String(totalMins % 60).padStart(2, '0');
      return {
        ...s,
        id: `stop-${Date.now()}-${idx + 1}`,
        sequenceIndex: idx + 1,
        plannedArrivalTime: `${hh}:${mm}`,
      };
    });

    const cleanBase = source.name.replace(/\s*\((Morning|Afternoon)\)$/i, '').trim();
    const newName = `${cleanBase} (${targetSession === 'AFTERNOON' ? 'Afternoon' : 'Morning'})`;

    return this.createRoute({
      name: newName,
      sessionType: targetSession,
      assignedVehicle: source.assignedVehicle,
      assignedDriver: source.assignedDriver,
      initialStops: reversedStops,
    });
  }

  /**
   * Persists updated ordered stop sequence for a route
   */
  static async saveRouteStops(routeId: string, stops: RouteStopItem[]): Promise<void> {
    try {
      const supabase = createClient();
      await supabase.from('route_stops').delete().eq('route_id', routeId);

      if (stops.length > 0) {
        const stopsToInsert = stops.map((s, idx) => ({
          route_id: routeId,
          sequence_index: idx + 1,
          stop_name: s.name,
          latitude: s.latitude,
          longitude: s.longitude,
          geofence_radius_meters: s.geofenceRadiusMeters,
          planned_arrival_time: s.plannedArrivalTime.includes(':')
            ? s.plannedArrivalTime.length === 5
              ? `${s.plannedArrivalTime}:00`
              : s.plannedArrivalTime
            : '07:30:00',
        }));

        await supabase.from('route_stops').insert(stopsToInsert);
      }
    } catch (err) {
      console.warn('[RouteService] Stop sequence persistence notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed: RouteItem[] = JSON.parse(cached);
          const updated = parsed.map((r) => (r.id === routeId ? { ...r, stops } : r));
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        }
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Removes a route
   */
  static async deleteRoute(routeId: string): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(supabase.from('routes').delete().eq('id', routeId), 1500);
    } catch (err) {
      console.warn('[RouteService] Route deletion notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed: RouteItem[] = JSON.parse(cached);
          const filtered = parsed.filter((r) => r.id !== routeId);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
        }
      } catch {
        // Fallback
      }
    }
  }

  static bulkUpsertLocal(incoming: RouteItem[]): RouteItem[] {
    if (typeof window === 'undefined') return incoming;
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      const current: RouteItem[] = cached ? JSON.parse(cached) : [];
      const byKey = new Map<string, RouteItem>();

      current.forEach((r) => {
        byKey.set(`${r.name.toLowerCase()}::${r.sessionType}`, r);
      });
      incoming.forEach((r) => {
        const key = `${r.name.toLowerCase()}::${r.sessionType}`;
        const prev = byKey.get(key);
        byKey.set(key, { ...prev, ...r, id: prev?.id || r.id });
      });

      const merged = Array.from(byKey.values());
      this.persistRoutes(merged);
      return merged;
    } catch {
      return incoming;
    }
  }

  static persistRoutes(routes: RouteItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
      } catch {
        // Fallback
      }
    }
  }
}
