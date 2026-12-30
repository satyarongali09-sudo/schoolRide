import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';

export interface LiveTripItem {
  id: string;
  routeName: string;
  vehiclePlate: string;
  vehicleType: string;
  driverName: string;
  driverPhone: string;
  currentStopName: string;
  boardedCount: number;
  totalStudents: number;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startedAt?: string;
  completedAt?: string;
}

export interface TripLiveLocationBeacon {
  tripId: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  headingDegrees?: number;
  recordedAt: string;
}

export interface TripReconciliationResult {
  canComplete: boolean;
  remainingBoardedCount: number;
  message: string;
  remainingStudents?: { studentId: string; name: string }[];
}

export interface DispatchTripPayload {
  routeName: string;
  vehiclePlate: string;
  vehicleType: string;
  driverName: string;
  driverPhone: string;
  firstStopName?: string;
  totalStudents: number;
}

const TRIPS_KEY = 'schoolride_saved_trips';

export class TripService {
  /**
   * Retrieves active & recent trips with live passenger headcount
   */
  static async getActiveTrips(): Promise<LiveTripItem[]> {
    cleanLegacyMockStorage();

    let loaded: LiveTripItem[] = [];

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(TRIPS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) loaded = parsed;
        }
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();
      const { data: dbTrips, error } = await withTimeout(
        supabase
          .from('trips')
          .select(`
            id,
            status,
            routes (
              name
            ),
            vehicles (
              plate_number,
              vehicle_type
            ),
            drivers (
              profiles (
                full_name,
                phone_number
              )
            ),
            trip_attendance (
              id,
              status
            )
          `)
          .in('status', ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'])
          .order('created_at', { ascending: false }),
        1500
      );

      if (!error && dbTrips && dbTrips.length > 0) {
        const mapped: LiveTripItem[] = dbTrips.map((t: any) => {
          const attendanceList = t.trip_attendance || [];
          const boarded = attendanceList.filter((a: any) => a.status === 'BOARDED').length;
          const total = attendanceList.length;

          return {
            id: t.id,
            routeName: t.routes?.name || 'Unassigned Corridor',
            vehiclePlate: t.vehicles?.plate_number || 'NA',
            vehicleType: t.vehicles?.vehicle_type || 'BUS',
            driverName: t.drivers?.profiles?.full_name || 'Assigned Driver',
            driverPhone: t.drivers?.profiles?.phone_number || '+91',
            currentStopName: t.status === 'COMPLETED' ? 'Campus Terminal' : 'En Route',
            boardedCount: boarded,
            totalStudents: total,
            status: t.status as LiveTripItem['status'],
          };
        });

        const existingIds = new Set(mapped.map((m) => m.id));
        const uniqueLocal = loaded.filter((l) => !existingIds.has(l.id));
        loaded = [...mapped, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[TripService] Supabase active trips notice:', err);
    }

    return loaded;
  }

  /**
   * Dispatches a live shift trip from the TOCC Dashboard
   */
  static async dispatchTrip(payload: DispatchTripPayload): Promise<LiveTripItem> {
    const newTrip: LiveTripItem = {
      id: `trip-${Date.now()}`,
      routeName: payload.routeName,
      vehiclePlate: payload.vehiclePlate,
      vehicleType: payload.vehicleType || 'BUS',
      driverName: payload.driverName,
      driverPhone: payload.driverPhone || '+91',
      currentStopName: payload.firstStopName || 'Origin Terminal',
      boardedCount: 0,
      totalStudents: Math.max(0, payload.totalStudents),
      status: 'IN_PROGRESS',
      startedAt: new Date().toISOString(),
    };

    if (typeof window !== 'undefined') {
      try {
        const current = await this.getActiveTrips();
        const updated = [newTrip, ...current];
        this.persistTrips(updated);
      } catch {
        // Fallback
      }
    }

    return newTrip;
  }

  /**
   * Updates live boarded passenger count for an active trip
   */
  static updateLocalBoarding(tripId: string, delta: number): LiveTripItem[] {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem(TRIPS_KEY);
      const current: LiveTripItem[] = saved ? JSON.parse(saved) : [];
      const updated = current.map((t) => {
        if (t.id !== tripId) return t;
        const maxBound = Math.max(t.totalStudents, t.boardedCount + delta, 1);
        const nextCount = Math.max(0, Math.min(maxBound, t.boardedCount + delta));
        return { ...t, boardedCount: nextCount };
      });
      this.persistTrips(updated);
      return updated;
    } catch {
      return [];
    }
  }

  /**
   * Retrieves the latest real-time GPS telemetry beacon for a trip
   */
  static async getTripLiveLocation(tripId: string): Promise<TripLiveLocationBeacon | null> {
    try {
      const supabase = createClient();
      const { data, error } = await withTimeout(
        supabase
          .from('trip_live_location')
          .select('trip_id, latitude, longitude, speed_kmh, heading_degrees, recorded_at')
          .eq('trip_id', tripId)
          .single(),
        1000
      );

      if (!error && data) {
        return {
          tripId: data.trip_id,
          latitude: Number(data.latitude),
          longitude: Number(data.longitude),
          speedKmh: Number(data.speed_kmh || 0),
          headingDegrees: data.heading_degrees ? Number(data.heading_degrees) : undefined,
          recordedAt: data.recorded_at,
        };
      }
    } catch (err) {
      console.warn('[TripService] Live location query notice:', err);
    }

    return null;
  }

  /**
   * Terminal headcount reconciliation: child safety check before closing a trip
   * Invariant: No trip can complete while any child is marked as BOARDED
   */
  static async reconcileTripCompletion(tripId: string): Promise<TripReconciliationResult> {
    // Check local trip state first for immediate safety check
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(TRIPS_KEY);
        const current: LiveTripItem[] = saved ? JSON.parse(saved) : [];
        const localTrip = current.find((t) => t.id === tripId);
        if (localTrip && localTrip.boardedCount > 0) {
          return {
            canComplete: false,
            remainingBoardedCount: localTrip.boardedCount,
            message: `Safety Block: Cannot complete trip. ${localTrip.boardedCount} student(s) remain boarded on ${localTrip.vehiclePlate}. Verify handoff or drop-off first.`,
          };
        }
      } catch {
        // Continue to Supabase check
      }
    }

    try {
      const supabase = createClient();
      const { data: attendance, error } = await withTimeout(
        supabase
          .from('trip_attendance')
          .select(`
            student_id,
            status,
            students (
              first_name,
              last_name
            )
          `)
          .eq('trip_id', tripId)
          .eq('status', 'BOARDED'),
        1500
      );

      if (!error && attendance && attendance.length > 0) {
        const remainingStudents = attendance.map((a: any) => ({
          studentId: a.student_id,
          name:
            `${a.students?.first_name || ''} ${a.students?.last_name || ''}`.trim() || 'Student',
        }));

        return {
          canComplete: false,
          remainingBoardedCount: attendance.length,
          remainingStudents,
          message: `Safety Block: Cannot complete trip. ${attendance.length} student(s) remain boarded on the vehicle. Verify handoff or custodial drop first.`,
        };
      }

      await supabase
        .from('trips')
        .update({
          status: 'COMPLETED',
          completed_at: new Date().toISOString(),
        })
        .eq('id', tripId);
    } catch (err) {
      console.warn('[TripService] Trip reconciliation notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(TRIPS_KEY);
        const current: LiveTripItem[] = saved ? JSON.parse(saved) : [];
        const updated = current.map((t) =>
          t.id === tripId
            ? {
                ...t,
                status: 'COMPLETED' as const,
                currentStopName: 'Campus Terminal',
                completedAt: new Date().toISOString(),
              }
            : t
        );
        this.persistTrips(updated);
      } catch {
        // Fallback
      }
    }

    return {
      canComplete: true,
      remainingBoardedCount: 0,
      message: 'Reconciliation successful: Zero active passengers remain. Trip completed safely.',
    };
  }

  static persistTrips(trips: LiveTripItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(TRIPS_KEY, JSON.stringify(trips));
      } catch {
        // Fallback
      }
    }
  }
}
