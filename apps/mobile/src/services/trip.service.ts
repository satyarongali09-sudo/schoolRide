/**
 * SchoolRide Trip Lifecycle & Stop Event Service
 * Connects Driver & Attendant operational screens to Supabase PostgreSQL + Realtime + Offline SQLite cache.
 */

import { supabase } from './supabase';
import { databaseService } from './database.service';
import { demoBusService } from './demo-bus.service';
import { offlineQueue } from './offline-queue.service';
import { freeApisService } from './free-apis.service';
import { notificationService } from './notification.service';
import { telemetryService } from './telemetry.service';
import type {
  ActiveTripContext,
  RouteStopInfo,
  StopArrivalStatus,
  StudentManifestItem,
} from '../types';

class TripService {
  private isDemoMode = false;
  private activeTrip: ActiveTripContext | null = null;

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  public getCachedActiveTrip(): ActiveTripContext | null {
    return this.activeTrip;
  }

  public async loadActiveTripForDriver(driverId?: string | null): Promise<ActiveTripContext | null> {
    if (this.isDemoMode) {
      const ctx = demoBusService.getTripContext();
      this.activeTrip = ctx;
      databaseService.saveStopsCache(ctx.stops);
      return ctx;
    }

    if (!driverId) return null;

    try {
      const { data: trip, error } = await supabase
        .from('trips')
        .select(`
          id, school_id, route_id, vehicle_id, session_type, status, scheduled_start, actual_start,
          schools ( id, name, latitude, longitude, contact_phone ),
          routes ( id, name, route_type ),
          vehicles ( id, plate_number, passenger_capacity ),
          drivers ( id, profiles ( full_name ) ),
          attendants ( id, profiles ( full_name, phone_number ) )
        `)
        .eq('driver_id', driverId)
        .in('status', ['SCHEDULED', 'IN_PROGRESS'])
        .order('scheduled_start', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error || !trip) return null;

      return await this.hydrateTripContext(trip);
    } catch {
      return this.activeTrip;
    }
  }

  public async loadActiveTripForAttendant(attendantId?: string | null): Promise<ActiveTripContext | null> {
    if (this.isDemoMode) {
      const ctx = demoBusService.getTripContext();
      this.activeTrip = ctx;
      databaseService.saveStopsCache(ctx.stops);
      return ctx;
    }

    if (!attendantId) return null;

    try {
      const { data: trip, error } = await supabase
        .from('trips')
        .select(`
          id, school_id, route_id, vehicle_id, session_type, status, scheduled_start, actual_start,
          schools ( id, name, latitude, longitude, contact_phone ),
          routes ( id, name, route_type ),
          vehicles ( id, plate_number, passenger_capacity ),
          drivers ( id, profiles ( full_name ) ),
          attendants ( id, profiles ( full_name, phone_number ) )
        `)
        .eq('attendant_id', attendantId)
        .in('status', ['SCHEDULED', 'IN_PROGRESS'])
        .order('scheduled_start', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error || !trip) return null;

      return await this.hydrateTripContext(trip);
    } catch {
      return this.activeTrip;
    }
  }

  private async hydrateTripContext(trip: any): Promise<ActiveTripContext> {
    const school = Array.isArray(trip.schools) ? trip.schools[0] : trip.schools;
    const route = Array.isArray(trip.routes) ? trip.routes[0] : trip.routes;
    const vehicle = Array.isArray(trip.vehicles) ? trip.vehicles[0] : trip.vehicles;
    const driver = Array.isArray(trip.drivers) ? trip.drivers[0] : trip.drivers;
    const driverProf = Array.isArray(driver?.profiles) ? driver.profiles[0] : driver?.profiles;
    const attendant = Array.isArray(trip.attendants) ? trip.attendants[0] : trip.attendants;
    const attendantProf = Array.isArray(attendant?.profiles) ? attendant.profiles[0] : attendant?.profiles;

    const { data: stopsRows } = await supabase
      .from('route_stops')
      .select('id, route_id, sequence_index, stop_name, latitude, longitude, geofence_radius_meters, planned_arrival_time')
      .eq('route_id', trip.route_id)
      .order('sequence_index', { ascending: true });

    const stops: RouteStopInfo[] = (stopsRows || []).map((s: any) => ({
      id: s.id,
      routeId: s.route_id,
      sequenceIndex: Number(s.sequence_index),
      stopName: s.stop_name,
      latitude: Number(s.latitude),
      longitude: Number(s.longitude),
      geofenceRadiusMeters: Number(s.geofence_radius_meters ?? 50),
      plannedArrivalTime: s.planned_arrival_time,
    }));

    if (stops.length > 0) {
      databaseService.saveStopsCache(stops);
    }

    const { data: arrivalRows } = await supabase
      .from('trip_stop_arrivals')
      .select('route_stop_id, status, reached_at, resolved_address')
      .eq('trip_id', trip.id);

    const stopArrivals: ActiveTripContext['stopArrivals'] = {};
    for (const row of arrivalRows || []) {
      stopArrivals[row.route_stop_id] = {
        routeStopId: row.route_stop_id,
        status: row.status,
        reachedAt: row.reached_at,
        resolvedAddress: row.resolved_address,
      };
    }

    const { data: liveRow } = await supabase
      .from('trip_live_location')
      .select('latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp')
      .eq('trip_id', trip.id)
      .maybeSingle();

    let vehiclePlate = vehicle?.plate_number || 'BUS-01';
    let vehicleCapacity = Number(vehicle?.passenger_capacity ?? 40);
    let driverName = driverProf?.full_name || 'Assigned Driver';
    let attendantName = attendantProf?.full_name || 'Bus Attendant';

    // BUG-021 FIX: Fetch display-safe crew/vehicle metadata via scoped SECURITY DEFINER RPC
    // without weakening profiles or vehicles RLS policies.
    try {
      const { data: display } = await supabase.rpc('get_assigned_trip_display_info', {
        p_trip_id: trip.id,
      });
      if (display?.authorized) {
        if (display.vehicle_plate) vehiclePlate = String(display.vehicle_plate);
        if (display.vehicle_capacity != null) vehicleCapacity = Number(display.vehicle_capacity);
        if (display.driver_name) driverName = String(display.driver_name);
        if (display.attendant_name) attendantName = String(display.attendant_name);
      }
    } catch {
      // Safe fallback when migration 012 is not yet deployed on hosted Supabase
    }

    const ctx: ActiveTripContext = {
      id: trip.id,
      schoolId: trip.school_id,
      schoolName: school?.name || 'School Campus',
      schoolLatitude: Number(school?.latitude ?? 17.4485),
      schoolLongitude: Number(school?.longitude ?? 78.3908),
      schoolPhone: school?.contact_phone || '+914023114455',
      routeId: trip.route_id,
      routeName: route?.name || 'Assigned Bus Route',
      routeType: route?.route_type || 'MORNING_PICKUP',
      vehicleId: trip.vehicle_id,
      vehiclePlate,
      vehicleCapacity,
      driverName,
      attendantName,
      attendantPhone: attendantProf?.phone_number || '',
      sessionType: trip.session_type,
      status: trip.status,
      scheduledStart: trip.scheduled_start,
      actualStart: trip.actual_start,
      stops: stops.length > 0 ? stops : databaseService.getStopsCache(trip.route_id),
      stopArrivals,
      liveLocation: liveRow
        ? {
            latitude: Number(liveRow.latitude),
            longitude: Number(liveRow.longitude),
            speedKmh: Number(liveRow.speed_kmh),
            heading: Number(liveRow.heading),
            accuracyMeters: Number(liveRow.accuracy_meters),
            batteryPct: Number(liveRow.battery_pct),
            deviceTimestamp: liveRow.device_timestamp,
          }
        : null,
    };

    this.activeTrip = ctx;
    return ctx;
  }

  public async loadTripRoster(tripId: string): Promise<StudentManifestItem[]> {
    if (this.isDemoMode) {
      const roster = demoBusService.getRoster();
      databaseService.saveRosterCache(roster);
      return roster;
    }

    try {
      const { data: rows, error } = await supabase
        .from('trip_students')
        .select(`
          id, student_id, route_stop_id, status,
          students ( id, admission_number, first_name, last_name, grade, section ),
          route_stops ( id, stop_name, sequence_index )
        `)
        .eq('trip_id', tripId);

      if (error || !rows) {
        return databaseService.getRosterCache();
      }

      const today = new Date().toISOString().split('T')[0];
      const studentIds = rows.map((r: any) => r.student_id);

      const { data: handovers } = await supabase
        .from('temporary_handover_records')
        .select('student_id, recipient_name, recipient_phone, pin_hash, status, authorized_date')
        .in('student_id', studentIds)
        .eq('authorized_date', today);

      const handoverMap = new Map<string, any>();
      for (const h of handovers || []) {
        handoverMap.set(h.student_id, h);
      }

      const items: StudentManifestItem[] = rows
        .map((r: any) => {
          const stu = Array.isArray(r.students) ? r.students[0] : r.students;
          const stp = Array.isArray(r.route_stops) ? r.route_stops[0] : r.route_stops;
          const hnd = handoverMap.get(r.student_id);

          return {
            id: r.student_id,
            name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : 'Student',
            admissionNumber: stu?.admission_number || 'N/A',
            grade: stu?.grade ? `Grade ${stu.grade}` : 'Grade',
            section: stu?.section || 'A',
            stopId: r.route_stop_id,
            stopName: stp?.stop_name || 'Assigned Stop',
            stopSequence: Number(stp?.sequence_index ?? 1),
            boardingStatus: r.status,
            primaryGuardianName: 'Primary Parent',
            primaryGuardianPhone: 'Protected',
            authorizedPickups: [],
            temporaryHandover: hnd
              ? {
                  pinHash: hnd.pin_hash,
                  authorizedName: hnd.recipient_name,
                  authorizedPhone: hnd.recipient_phone,
                  validDate: hnd.authorized_date,
                  status: hnd.status,
                }
              : undefined,
          };
        })
        .sort((a, b) => a.stopSequence - b.stopSequence);

      databaseService.saveRosterCache(items);
      return items;
    } catch {
      return databaseService.getRosterCache();
    }
  }

  public async startTrip(tripId: string): Promise<{ success: boolean; message?: string }> {
    if (this.isDemoMode) {
      demoBusService.startTrip();
      this.activeTrip = demoBusService.getTripContext();
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('trips')
        .update({
          status: 'IN_PROGRESS',
          actual_start: new Date().toISOString(),
        })
        .eq('id', tripId);

      if (error) {
        return { success: false, message: error.message };
      }

      if (this.activeTrip && this.activeTrip.id === tripId) {
        this.activeTrip = { ...this.activeTrip, status: 'IN_PROGRESS', actualStart: new Date().toISOString() };
      }
      notificationService
        .dispatchTripPush({
          tripId,
          title: `Bus Departed: ${this.activeTrip?.vehiclePlate || 'School Bus'}`,
          body: `${this.activeTrip?.routeName || 'Your assigned route'} has started. Open live map for ETA.`,
          channel: 'TRANSIT',
          eventType: 'TRIP_STARTED',
        })
        .catch(() => {});
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Unable to start trip' };
    }
  }

  public async recordStopEvent(
    tripId: string,
    stop: RouteStopInfo,
    status: Exclude<StopArrivalStatus, 'PENDING'>,
    coords?: { latitude: number; longitude: number }
  ): Promise<void> {
    let resolvedAddress = stop.stopName;
    if (coords) {
      resolvedAddress = await freeApisService
        .reverseGeocodeNominatim(coords.latitude, coords.longitude)
        .catch(() => stop.stopName);
    }

    if (this.isDemoMode) {
      demoBusService.recordStopEvent(stop.id, status, resolvedAddress);
      return;
    }

    try {
      const { error } = await supabase.rpc('notify_stop_event', {
        p_trip_id: tripId,
        p_route_stop_id: stop.id,
        p_status: status,
        p_latitude: coords?.latitude ?? stop.latitude,
        p_longitude: coords?.longitude ?? stop.longitude,
        p_address: resolvedAddress,
      });

      if (error) throw new Error(error.message);

      const channel = supabase.channel(`trip:${tripId}`);
      await channel.send({
        type: 'broadcast',
        event: 'STOP_UPDATE',
        payload: {
          tripId,
          routeStopId: stop.id,
          stopName: stop.stopName,
          status,
          resolvedAddress,
          reachedAt: new Date().toISOString(),
        },
      });
      if (status === 'APPROACHING' || status === 'ARRIVED') {
        notificationService
          .dispatchTripPush({
            tripId,
            title:
              status === 'ARRIVED'
                ? `Bus Arrived: ${stop.stopName}`
                : `Bus Approaching: ${stop.stopName}`,
            body: `Stop #${stop.sequenceIndex} update (${resolvedAddress}).`,
            channel: 'TRANSIT',
            eventType: `STOP_${status}`,
          })
          .catch(() => {});
      }
    } catch {
      offlineQueue.enqueue('STOP_EVENT', tripId, {
        routeStopId: stop.id,
        status,
        latitude: coords?.latitude ?? stop.latitude,
        longitude: coords?.longitude ?? stop.longitude,
        address: resolvedAddress,
      });
    }
  }

  public async completeTrip(
    tripId: string,
    pendingStudentsCount: number
  ): Promise<{ success: boolean; message: string }> {
    if (pendingStudentsCount > 0) {
      return {
        success: false,
        message: `${pendingStudentsCount} student(s) still marked PENDING. Resolve attendance before completing trip.`,
      };
    }

    if (this.isDemoMode) {
      demoBusService.completeTrip();
      this.activeTrip = demoBusService.getTripContext();
      return { success: true, message: 'Trip completed and custody reconciled.' };
    }

    try {
      const { error } = await supabase
        .from('trips')
        .update({
          status: 'COMPLETED',
          actual_end: new Date().toISOString(),
        })
        .eq('id', tripId);

      if (error) {
        return { success: false, message: error.message };
      }

      await telemetryService.flush(tripId).catch(() => {});
      telemetryService.releaseTripChannel(tripId);
      return { success: true, message: 'Trip completed and archived safely.' };
    } catch (err: any) {
      offlineQueue.enqueue('TRIP_END', tripId, { completedAt: new Date().toISOString() });
      return {
        success: true,
        message: 'Trip closed offline. Completion packet queued for sync.',
      };
    }
  }
}

export const tripService = new TripService();
