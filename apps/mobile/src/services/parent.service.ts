/**
 * SchoolRide Parent Portal Service
 * Queries children, active trips, stops, live bus location, realtime channels,
 * 30-minute absence cutoff enforcement, single-use handover PIN generation,
 * temporary stop change requests, and school support contacts.
 */

import * as Crypto from 'expo-crypto';
import { supabase } from './supabase';
import { demoBusService } from './demo-bus.service';
import { databaseService } from './database.service';
import { notificationService } from './notification.service';
import type {
  AbsenceRecord,
  ActiveTripContext,
  AppNotificationItem,
  AuthorizedPickupPerson,
  EmergencyContact,
  HandoverPinRecord,
  LiveLocationFix,
  ParentChildView,
  RouteStopInfo,
  StopArrivalStatus,
  TemporaryStopChangeRequest,
  TripSessionType,
} from '../types';

/**
 * Pure 30-minute advance absence cutoff policy validator.
 */
export function validateAbsenceCutoff(
  absenceDateIso: string,
  scheduledDepartureTime = '07:15:00',
  now: Date = new Date()
): { allowed: boolean; message?: string } {
  const todayStr = now.toISOString().split('T')[0];
  if (absenceDateIso < todayStr) {
    return { allowed: false, message: 'Cannot submit absence for a past date.' };
  }
  if (absenceDateIso > todayStr) {
    return { allowed: true };
  }

  const [hh, mm] = scheduledDepartureTime.split(':').map((v) => Number(v));
  const departure = new Date(now);
  departure.setHours(Number.isFinite(hh) ? hh : 7, Number.isFinite(mm) ? mm : 15, 0, 0);

  const diffMinutes = (departure.getTime() - now.getTime()) / (60 * 1000);
  if (diffMinutes < 30) {
    return {
      allowed: false,
      message:
        'Submission deadline passed. Absences must be reported at least 30 minutes before departure. Please call school transport dispatch.',
    };
  }
  return { allowed: true };
}

class ParentService {
  private isDemoMode = false;
  private realtimeSubCounter = 0;

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  public async getMyChildren(profileId: string): Promise<ParentChildView[]> {
    if (this.isDemoMode) {
      return demoBusService.getParentChildren();
    }

    try {
      const { data: guardian } = await supabase
        .from('guardians')
        .select('id')
        .eq('profile_id', profileId)
        .maybeSingle();

      if (!guardian) return [];

      const { data: links } = await supabase
        .from('student_guardians')
        .select(`
          student_id,
          students (
            id, school_id, admission_number, first_name, last_name, grade, section, status,
            schools ( id, name, contact_phone, latitude, longitude )
          )
        `)
        .eq('guardian_id', guardian.id);

      if (!links || links.length === 0) return [];

      const today = new Date().toISOString().split('T')[0];
      const results: ParentChildView[] = [];

      for (const link of links) {
        const stu: any = Array.isArray(link.students) ? link.students[0] : link.students;
        if (!stu) continue;
        const school: any = Array.isArray(stu.schools) ? stu.schools[0] : stu.schools;

        const { data: assignment } = await supabase
          .from('student_route_assignments')
          .select('morning_route_id, morning_pickup_stop_id, afternoon_route_id, afternoon_drop_stop_id')
          .eq('student_id', stu.id)
          .maybeSingle();

        const routeId = assignment?.morning_route_id || assignment?.afternoon_route_id || null;
        const assignedStopId =
          assignment?.morning_pickup_stop_id || assignment?.afternoon_drop_stop_id || null;

        let routeName = 'Route Pending Assignment';
        let stops: RouteStopInfo[] = [];
        let assignedStop: RouteStopInfo | undefined;

        if (routeId) {
          const { data: routeRow } = await supabase
            .from('routes')
            .select('id, name, route_type')
            .eq('id', routeId)
            .maybeSingle();
          if (routeRow?.name) routeName = routeRow.name;

          const { data: stopRows } = await supabase
            .from('route_stops')
            .select('id, route_id, sequence_index, stop_name, latitude, longitude, geofence_radius_meters, planned_arrival_time')
            .eq('route_id', routeId)
            .order('sequence_index', { ascending: true });

          stops = (stopRows || []).map((s: any) => ({
            id: s.id,
            routeId: s.route_id,
            sequenceIndex: Number(s.sequence_index),
            stopName: s.stop_name,
            latitude: Number(s.latitude),
            longitude: Number(s.longitude),
            geofenceRadiusMeters: Number(s.geofence_radius_meters ?? 50),
            plannedArrivalTime: s.planned_arrival_time,
          }));
          assignedStop = stops.find((s) => s.id === assignedStopId) || stops[0];
        }

        let activeTrip: ActiveTripContext | null = null;
        let boardingStatus: ParentChildView['boardingStatus'] = 'PENDING';
        let markedAt: string | null = null;

        if (routeId) {
          let { data: tripRow } = await supabase
            .from('trips')
            .select(`
              id, school_id, route_id, vehicle_id, session_type, status, scheduled_start, actual_start,
              vehicles ( plate_number, passenger_capacity )
            `)
            .eq('route_id', routeId)
            .eq('trip_date', today)
            .order('scheduled_start', { ascending: true })
            .limit(1)
            .maybeSingle();

          if (!tripRow) {
            const { data: latestActive } = await supabase
              .from('trips')
              .select(`
                id, school_id, route_id, vehicle_id, session_type, status, scheduled_start, actual_start,
                vehicles ( plate_number, passenger_capacity )
              `)
              .eq('route_id', routeId)
              .in('status', ['IN_PROGRESS', 'SCHEDULED'])
              .order('scheduled_start', { ascending: false })
              .limit(1)
              .maybeSingle();
            tripRow = latestActive;
          }

          if (tripRow) {
            const veh: any = Array.isArray(tripRow.vehicles) ? tripRow.vehicles[0] : tripRow.vehicles;
            const { data: arrivalRows } = await supabase
              .from('trip_stop_arrivals')
              .select('route_stop_id, status, reached_at, resolved_address')
              .eq('trip_id', tripRow.id);

            const stopArrivals: ActiveTripContext['stopArrivals'] = {};
            for (const a of arrivalRows || []) {
              stopArrivals[a.route_stop_id] = {
                routeStopId: a.route_stop_id,
                status: a.status,
                reachedAt: a.reached_at,
                resolvedAddress: a.resolved_address,
              };
            }

            const { data: liveRow } = await supabase
              .from('trip_live_location')
              .select('latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp')
              .eq('trip_id', tripRow.id)
              .maybeSingle();

            const { data: tsRow } = await supabase
              .from('trip_students')
              .select('status, marked_at')
              .eq('trip_id', tripRow.id)
              .eq('student_id', stu.id)
              .maybeSingle();

            if (tsRow) {
              boardingStatus = tsRow.status;
              markedAt = tsRow.marked_at;
            }

            let vehiclePlate = veh?.plate_number || 'Assigned Bus';
            let vehicleCapacity = Number(veh?.passenger_capacity ?? 40);
            let driverName = 'Assigned Driver';
            let attendantName = 'Bus Attendant';

            // BUG-029 FIX: Resolve assigned vehicle plate & crew names via scoped read-only RPC
            // without weakening vehicles or profiles RLS policies.
            try {
              const { data: display } = await supabase.rpc('get_assigned_trip_display_info', {
                p_trip_id: tripRow.id,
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

            activeTrip = {
              id: tripRow.id,
              schoolId: tripRow.school_id,
              schoolName: school?.name || 'School Campus',
              schoolLatitude: Number(school?.latitude ?? 17.4485),
              schoolLongitude: Number(school?.longitude ?? 78.3908),
              schoolPhone: school?.contact_phone || '',
              routeId,
              routeName,
              routeType: 'MORNING_PICKUP',
              vehicleId: tripRow.vehicle_id,
              vehiclePlate,
              vehicleCapacity,
              driverName,
              attendantName,
              attendantPhone: school?.contact_phone || '',
              sessionType: tripRow.session_type,
              status: tripRow.status,
              scheduledStart: tripRow.scheduled_start,
              actualStart: tripRow.actual_start,
              stops,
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
          }
        }

        const { data: closure } = await supabase
          .from('emergency_campus_closures')
          .select('official_announcement_text')
          .eq('school_id', stu.school_id)
          .eq('closure_date', today)
          .maybeSingle();

        results.push({
          studentId: stu.id,
          firstName: stu.first_name,
          lastName: stu.last_name,
          fullName: `${stu.first_name} ${stu.last_name}`.trim(),
          admissionNumber: stu.admission_number,
          grade: `Grade ${stu.grade}`,
          section: stu.section,
          schoolId: stu.school_id,
          schoolName: school?.name || 'School Campus',
          schoolContactPhone: school?.contact_phone || '+914023114455',
          schoolLatitude: Number(school?.latitude ?? 17.4485),
          schoolLongitude: Number(school?.longitude ?? 78.3908),
          routeId,
          routeName,
          assignedStopId: assignedStop?.id ?? null,
          assignedStopName: assignedStop?.stopName || 'Main Stop',
          assignedStopSequence: assignedStop?.sequenceIndex ?? 1,
          assignedStopLat: assignedStop?.latitude ?? null,
          assignedStopLng: assignedStop?.longitude ?? null,
          plannedArrivalTime: assignedStop?.plannedArrivalTime ?? null,
          boardingStatus,
          markedAt,
          activeTrip,
          campusClosureBanner: closure?.official_announcement_text ?? null,
        });
      }

      return results;
    } catch {
      return [];
    }
  }

  /**
   * Subscribes parent UI to Realtime bus location, stop arrivals, and boarding status changes,
   * with a resilient 10-second polling fallback when WebSockets drop.
   */
  public subscribeToTripRealtime(
    tripId: string,
    callbacks: {
      onLocation: (fix: LiveLocationFix) => void;
      onStopUpdate: (routeStopId: string, status: StopArrivalStatus, resolvedAddress?: string) => void;
      onRefreshRequired: () => void;
    }
  ): () => void {
    if (this.isDemoMode) {
      return demoBusService.subscribe(() => {
        const trip = demoBusService.getTripContext();
        if (trip.liveLocation) callbacks.onLocation(trip.liveLocation);
        callbacks.onRefreshRequired();
      });
    }

    // BUG-027 FIX (P0 CRASH): Never attach `postgres_changes` callbacks to a reused `trip:${tripId}`
    // channel that may already be subscribed (e.g. Driver->Parent switch or Home+LiveMap mounted together).
    // Always use a unique channel name for `postgres_changes`, and guard `broadcast` listener cleanly.
    const subId = `${++this.realtimeSubCounter}-${Math.random().toString(36).slice(2, 7)}`;
    let lastDeliveredFixKey = '';
    const emitDeduplicatedLocation = (fix: LiveLocationFix) => {
      const key = `${fix.deviceTimestamp}:${fix.latitude.toFixed(6)}:${fix.longitude.toFixed(6)}`;
      if (key === lastDeliveredFixKey) return;
      lastDeliveredFixKey = key;
      callbacks.onLocation(fix);
    };

    const pgChannel = supabase
      .channel(`trip-pg:${tripId}:${subId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trip_live_location', filter: `trip_id=eq.${tripId}` },
        ({ new: row }: any) => {
          if (row?.latitude != null && row?.longitude != null) {
            emitDeduplicatedLocation({
              latitude: Number(row.latitude),
              longitude: Number(row.longitude),
              speedKmh: Number(row.speed_kmh ?? 0),
              heading: Number(row.heading ?? 0),
              accuracyMeters: Number(row.accuracy_meters ?? 5),
              batteryPct: Number(row.battery_pct ?? 90),
              deviceTimestamp: row.device_timestamp || new Date().toISOString(),
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trip_stop_arrivals', filter: `trip_id=eq.${tripId}` },
        ({ new: row }: any) => {
          if (row?.route_stop_id && row?.status) {
            callbacks.onStopUpdate(row.route_stop_id, row.status, row.resolved_address);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'trip_students', filter: `trip_id=eq.${tripId}` },
        () => {
          callbacks.onRefreshRequired();
        }
      )
      .subscribe();

    const broadcastChannel = supabase
      .channel(`trip:${tripId}`)
      .on('broadcast', { event: 'LOCATION_UPDATE' }, ({ payload }) => {
        if (payload?.point) {
          emitDeduplicatedLocation({
            latitude: Number(payload.point.latitude),
            longitude: Number(payload.point.longitude),
            speedKmh: Number(payload.point.speedKmh ?? 0),
            heading: Number(payload.point.heading ?? 0),
            accuracyMeters: Number(payload.point.accuracyMeters ?? 5),
            batteryPct: Number(payload.batteryPct ?? 90),
            deviceTimestamp: payload.point.deviceRecordedAt || new Date().toISOString(),
          });
        }
      })
      .on('broadcast', { event: 'STOP_UPDATE' }, ({ payload }) => {
        if (payload?.routeStopId && payload?.status) {
          callbacks.onStopUpdate(payload.routeStopId, payload.status, payload.resolvedAddress);
          if (payload.status === 'ARRIVED') {
            notificationService.sendLocalNotification(
              `Bus Arrived: ${payload.stopName || 'Stop'}`,
              payload.resolvedAddress || 'School bus has reached the stop.',
              'TRANSIT'
            );
          }
        }
      });

    if (broadcastChannel.state !== 'joined' && broadcastChannel.state !== 'joining') {
      try {
        broadcastChannel.subscribe();
      } catch {
        // Ignore if already subscribed by sibling screen
      }
    }

    const pollTimer = setInterval(async () => {
      try {
        const { data } = await supabase
          .from('trip_live_location')
          .select('latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp')
          .eq('trip_id', tripId)
          .maybeSingle();

        if (data) {
          emitDeduplicatedLocation({
            latitude: Number(data.latitude),
            longitude: Number(data.longitude),
            speedKmh: Number(data.speed_kmh),
            heading: Number(data.heading),
            accuracyMeters: Number(data.accuracy_meters),
            batteryPct: Number(data.battery_pct),
            deviceTimestamp: data.device_timestamp,
          });
        }
      } catch {
        // Fallback polling ignores transient failure
      }
    }, 10000);

    return () => {
      clearInterval(pollTimer);
      try {
        supabase.removeChannel(pgChannel);
      } catch {
        // Safe cleanup
      }
    };
  }

  public async getAbsences(studentId: string): Promise<AbsenceRecord[]> {
    if (this.isDemoMode) {
      return demoBusService.getAbsences(studentId);
    }

    try {
      const { data } = await supabase
        .from('student_absences')
        .select('id, student_id, absence_date, session, reason, created_at')
        .eq('student_id', studentId)
        .order('absence_date', { ascending: false })
        .limit(20);

      return (data || []).map((r: any) => ({
        id: r.id,
        studentId: r.student_id,
        absenceDate: r.absence_date,
        session: r.session,
        reason: r.reason || '',
        createdAt: r.created_at,
      }));
    } catch {
      return [];
    }
  }

  public async submitAbsence(params: {
    studentId: string;
    guardianId: string;
    absenceDate: string;
    session: 'MORNING' | 'AFTERNOON' | 'BOTH';
    reason: string;
    scheduledDepartureTime?: string;
  }): Promise<{ success: boolean; message: string }> {
    const cutoff = validateAbsenceCutoff(params.absenceDate, params.scheduledDepartureTime);
    if (!cutoff.allowed) {
      return { success: false, message: cutoff.message || 'Cutoff passed' };
    }

    if (this.isDemoMode) {
      demoBusService.addAbsence({
        id: `abs-${Date.now()}`,
        studentId: params.studentId,
        absenceDate: params.absenceDate,
        session: params.session,
        reason: params.reason,
        createdAt: new Date().toISOString(),
      });
      return { success: true, message: 'Absence confirmed and synced with bus attendant manifest.' };
    }

    try {
      const { error } = await supabase.from('student_absences').upsert(
        {
          student_id: params.studentId,
          guardian_id: params.guardianId,
          absence_date: params.absenceDate,
          session: params.session,
          reason: params.reason,
        },
        { onConflict: 'student_id,absence_date,session' }
      );

      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, message: 'Absence confirmed and synced with bus attendant.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Unable to submit absence.' };
    }
  }

  public async cancelAbsence(absenceId: string): Promise<boolean> {
    if (this.isDemoMode) {
      demoBusService.removeAbsence(absenceId);
      return true;
    }

    try {
      const { error } = await supabase.from('student_absences').delete().eq('id', absenceId);
      return !error;
    } catch {
      return false;
    }
  }

  public async getHandoverPins(studentId: string): Promise<HandoverPinRecord[]> {
    if (this.isDemoMode) {
      return demoBusService.getHandoverPins(studentId);
    }

    try {
      const { data } = await supabase
        .from('temporary_handover_records')
        .select('id, student_id, authorized_date, recipient_name, recipient_phone, status, created_at')
        .eq('student_id', studentId)
        .order('authorized_date', { ascending: false })
        .limit(10);

      return (data || []).map((r: any) => ({
        id: r.id,
        studentId: r.student_id,
        authorizedDate: r.authorized_date,
        recipientName: r.recipient_name,
        recipientPhone: r.recipient_phone,
        status: r.status,
        createdAt: r.created_at,
      }));
    } catch {
      return [];
    }
  }

  public async generateHandoverPin(params: {
    studentId: string;
    authorizedDate: string;
    recipientName: string;
    recipientPhone: string;
  }): Promise<{ success: boolean; pin?: string; message: string }> {
    const rawBytes = Crypto.getRandomBytes(2);
    const num = ((rawBytes[0] << 8) | rawBytes[1]) % 9000 + 1000;
    const pin = String(num);
    const pinHash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      pin
    );

    if (this.isDemoMode) {
      demoBusService.addHandoverPin({
        id: `hnd-${Date.now()}`,
        studentId: params.studentId,
        authorizedDate: params.authorizedDate,
        recipientName: params.recipientName,
        recipientPhone: params.recipientPhone,
        pin,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      });
      return { success: true, pin, message: 'Single-use 4-digit Handover PIN generated.' };
    }

    try {
      const { error } = await supabase.from('temporary_handover_records').upsert(
        {
          student_id: params.studentId,
          authorized_date: params.authorizedDate,
          recipient_name: params.recipientName,
          recipient_phone: params.recipientPhone,
          pin_hash: pinHash,
          status: 'PENDING',
        },
        { onConflict: 'student_id,authorized_date' }
      );

      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, pin, message: 'Single-use 4-digit Handover PIN generated.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to generate PIN.' };
    }
  }

  public async getAuthorizedPickups(studentId: string): Promise<AuthorizedPickupPerson[]> {
    if (this.isDemoMode) {
      return demoBusService.getAuthorizedPickups(studentId);
    }

    try {
      const { data } = await supabase
        .from('authorized_pickup_persons')
        .select('id, student_id, full_name, phone_number, relationship_description, photograph_url, id_proof_type, is_active')
        .eq('student_id', studentId)
        .eq('is_active', true);

      return (data || []).map((r: any) => ({
        id: r.id,
        studentId: r.student_id,
        fullName: r.full_name,
        phoneNumber: r.phone_number,
        relationshipDescription: r.relationship_description,
        photographUrl: r.photograph_url || '',
        idProofType: r.id_proof_type,
        isActive: r.is_active,
      }));
    } catch {
      return [];
    }
  }

  public async addAuthorizedPickup(params: {
    studentId: string;
    guardianId: string;
    fullName: string;
    phoneNumber: string;
    relationshipDescription: string;
    idProofType?: string;
  }): Promise<{ success: boolean; message: string }> {
    if (this.isDemoMode) {
      demoBusService.addAuthorizedPickup({
        id: `ap-${Date.now()}`,
        studentId: params.studentId,
        fullName: params.fullName,
        phoneNumber: params.phoneNumber,
        relationshipDescription: params.relationshipDescription,
        photographUrl: '',
        idProofType: params.idProofType || 'Government ID',
        isActive: true,
      });
      return { success: true, message: 'Authorized collector added.' };
    }

    try {
      const { error } = await supabase.from('authorized_pickup_persons').insert({
        student_id: params.studentId,
        full_name: params.fullName,
        phone_number: params.phoneNumber,
        relationship_description: params.relationshipDescription,
        photograph_url: 'https://schoolride.in/avatar-placeholder.png',
        id_proof_type: params.idProofType || 'Aadhaar',
        created_by_guardian_id: params.guardianId,
      });
      if (error) return { success: false, message: error.message };
      return { success: true, message: 'Authorized pickup guardian registered.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to add guardian.' };
    }
  }

  public async revokeAuthorizedPickup(id: string): Promise<boolean> {
    if (this.isDemoMode) {
      demoBusService.revokeAuthorizedPickup(id);
      return true;
    }

    try {
      const { error } = await supabase
        .from('authorized_pickup_persons')
        .update({ is_active: false })
        .eq('id', id);
      return !error;
    } catch {
      return false;
    }
  }

  public async getEmergencyContacts(studentId: string): Promise<EmergencyContact[]> {
    if (this.isDemoMode) {
      return demoBusService.getEmergencyContacts(studentId);
    }

    try {
      const { data } = await supabase
        .from('student_emergency_contacts')
        .select('id, student_id, contact_name, phone_number, relationship_description, priority_order')
        .eq('student_id', studentId)
        .order('priority_order', { ascending: true });

      return (data || []).map((r: any) => ({
        id: r.id,
        studentId: r.student_id,
        contactName: r.contact_name,
        phoneNumber: r.phone_number,
        relationshipDescription: r.relationship_description,
        priorityOrder: Number(r.priority_order ?? 1),
      }));
    } catch {
      return [];
    }
  }

  public async addEmergencyContact(params: {
    studentId: string;
    contactName: string;
    phoneNumber: string;
    relationshipDescription: string;
    priorityOrder?: number;
  }): Promise<{ success: boolean; message: string }> {
    if (this.isDemoMode) {
      demoBusService.addEmergencyContact({
        id: `ec-${Date.now()}`,
        studentId: params.studentId,
        contactName: params.contactName,
        phoneNumber: params.phoneNumber,
        relationshipDescription: params.relationshipDescription,
        priorityOrder: params.priorityOrder ?? 1,
      });
      return { success: true, message: 'Emergency contact added (Phone Alert Only — no pickup custody).' };
    }

    try {
      const { error } = await supabase.from('student_emergency_contacts').insert({
        student_id: params.studentId,
        contact_name: params.contactName,
        phone_number: params.phoneNumber,
        relationship_description: params.relationshipDescription,
        priority_order: params.priorityOrder ?? 1,
      });
      if (error) return { success: false, message: error.message };
      return { success: true, message: 'Emergency contact saved.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Unable to save emergency contact.' };
    }
  }

  public async removeEmergencyContact(id: string): Promise<boolean> {
    if (this.isDemoMode) {
      demoBusService.removeEmergencyContact(id);
      return true;
    }

    try {
      const { error } = await supabase.from('student_emergency_contacts').delete().eq('id', id);
      return !error;
    } catch {
      return false;
    }
  }

  public async getTempStopChanges(studentId: string): Promise<TemporaryStopChangeRequest[]> {
    if (this.isDemoMode) {
      return demoBusService.getStopChanges(studentId);
    }

    try {
      const { data } = await supabase
        .from('temporary_stop_changes')
        .select('id, student_id, effective_date, session, original_stop_id, target_stop_id, status, created_at')
        .eq('student_id', studentId)
        .order('effective_date', { ascending: false })
        .limit(10);

      return (data || []).map((r: any) => ({
        id: r.id,
        studentId: r.student_id,
        effectiveDate: r.effective_date,
        session: r.session,
        originalStopId: r.original_stop_id,
        targetStopId: r.target_stop_id,
        status: r.status,
        createdAt: r.created_at,
      }));
    } catch {
      return [];
    }
  }

  public async requestTempStopChange(params: {
    studentId: string;
    guardianId: string;
    effectiveDate: string;
    session: TripSessionType;
    originalStopId: string;
    targetStopId: string;
    targetStopName?: string;
  }): Promise<{ success: boolean; message: string }> {
    if (params.originalStopId === params.targetStopId) {
      return { success: false, message: 'Please choose a different stop along your authorized route.' };
    }

    if (this.isDemoMode) {
      demoBusService.addStopChange({
        id: `tsc-${Date.now()}`,
        studentId: params.studentId,
        effectiveDate: params.effectiveDate,
        session: params.session,
        originalStopId: params.originalStopId,
        targetStopId: params.targetStopId,
        targetStopName: params.targetStopName,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      });
      return { success: true, message: 'Stop change request submitted for school approval.' };
    }

    try {
      const { error } = await supabase.from('temporary_stop_changes').upsert(
        {
          student_id: params.studentId,
          effective_date: params.effectiveDate,
          session: params.session,
          original_stop_id: params.originalStopId,
          target_stop_id: params.targetStopId,
          requested_by_guardian_id: params.guardianId,
          status: 'PENDING',
        },
        { onConflict: 'student_id,effective_date,session' }
      );
      if (error) return { success: false, message: error.message };
      return { success: true, message: 'Temporary stop change request submitted.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Unable to submit stop change.' };
    }
  }

  public async claimStudentWithSrt(
    admissionNumber: string,
    registrationToken: string,
    relationship: 'FATHER' | 'MOTHER' | 'COURT_GUARDIAN' | 'OTHER' = 'MOTHER'
  ): Promise<{ success: boolean; message: string }> {
    if (this.isDemoMode) {
      return {
        success: true,
        message: 'Student linked in demo preview mode.',
      };
    }

    try {
      const { data, error } = await supabase.rpc('claim_student_with_token', {
        p_admission_number: admissionNumber.trim(),
        p_registration_token: registrationToken.trim(),
        p_relationship: relationship,
      });
      if (error) return { success: false, message: error.message };
      if (!data?.success) {
        return { success: false, message: data?.message || 'Invalid admission number or token.' };
      }
      return {
        success: true,
        message: `Linked ${data.student?.first_name || 'student'} successfully!`,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to verify registration token.' };
    }
  }

  public async getNotifications(profileId: string): Promise<AppNotificationItem[]> {
    if (this.isDemoMode) {
      return demoBusService.getNotifications();
    }

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, body, sent_at, delivery_status, metadata')
        .eq('recipient_profile_id', profileId)
        .order('sent_at', { ascending: false })
        .limit(40);

      if (error || !data) return databaseService.getNotificationsCache();

      const items: AppNotificationItem[] = data.map((n: any) => {
        const eventType = String(n.metadata?.event_type || n.metadata?.status || '');
        const category: AppNotificationItem['category'] =
          eventType.includes('SOS') || eventType.includes('EMERGENCY')
            ? 'EMERGENCY'
            : eventType.includes('HANDOVER') || eventType.includes('BOARD')
              ? 'CUSTODY'
              : n.metadata?.route_stop_id
                ? 'TRANSIT'
                : 'ANNOUNCEMENT';
        return {
          id: n.id,
          title: n.title,
          body: n.body,
          category,
          sentAt: n.sent_at,
          isRead: n.delivery_status === 'DELIVERED',
          metadata: n.metadata,
        };
      });

      databaseService.saveNotificationsCache(items);
      return items;
    } catch {
      return databaseService.getNotificationsCache();
    }
  }

  public async markNotificationRead(id: string): Promise<void> {
    if (this.isDemoMode) {
      demoBusService.markNotificationRead(id);
      return;
    }
    try {
      await supabase
        .from('notifications')
        .update({ delivery_status: 'DELIVERED' })
        .eq('id', id);
    } catch {
      // Ignore offline read mark
    }
  }
}

export const parentService = new ParentService();
