/**
 * SchoolRide Interactive Offline Demo Bus
 * Activated ONLY when the user explicitly enters Offline Interactive Demo mode on the login screen
 * (e.g., when cloud Supabase is paused). Synchronizes Driver trip state, Geofence stop arrivals,
 * Attendant boarding actions, and Parent Live Map + Notifications in real time inside the app.
 */

import type {
  AbsenceRecord,
  ActiveTripContext,
  AppNotificationItem,
  AuthorizedPickupPerson,
  BoardingStatus,
  EmergencyContact,
  HandoverPinRecord,
  LiveLocationFix,
  ParentChildView,
  RouteStopInfo,
  StopArrivalStatus,
  StudentManifestItem,
  TemporaryStopChangeRequest,
  TripStatus,
} from '../types';

export const DEMO_TRIP_ID = '40000000-0000-4000-8000-000000000001';
export const DEMO_ROUTE_ID = 'd0000000-0000-4000-8000-000000000001';
export const DEMO_SCHOOL_ID = 'b0000000-0000-4000-8000-000000000001';

export const DEMO_STOPS: RouteStopInfo[] = [
  {
    id: 'e0000000-0000-4000-8000-000000000001',
    routeId: DEMO_ROUTE_ID,
    sequenceIndex: 1,
    stopName: 'Road No. 10 Junction',
    latitude: 17.4294,
    longitude: 78.4126,
    geofenceRadiusMeters: 80,
    plannedArrivalTime: '07:15:00',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000002',
    routeId: DEMO_ROUTE_ID,
    sequenceIndex: 2,
    stopName: 'Journalist Colony Gate',
    latitude: 17.4352,
    longitude: 78.4048,
    geofenceRadiusMeters: 80,
    plannedArrivalTime: '07:25:00',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000003',
    routeId: DEMO_ROUTE_ID,
    sequenceIndex: 3,
    stopName: 'Road No. 36 Circle',
    latitude: 17.4418,
    longitude: 78.3965,
    geofenceRadiusMeters: 80,
    plannedArrivalTime: '07:38:00',
  },
  {
    id: 'e0000000-0000-4000-8000-000000000004',
    routeId: DEMO_ROUTE_ID,
    sequenceIndex: 4,
    stopName: 'DPS Madhapur Campus Gate 2',
    latitude: 17.4485,
    longitude: 78.3908,
    geofenceRadiusMeters: 150,
    plannedArrivalTime: '07:55:00',
  },
];

type DemoListener = () => void;

class DemoBusService {
  private listeners = new Set<DemoListener>();

  private tripStatus: TripStatus = 'SCHEDULED';
  private actualStart: string | null = null;
  private stopArrivals: Record<string, { routeStopId: string; status: StopArrivalStatus; reachedAt: string; resolvedAddress?: string | null }> = {};
  private liveLocation: LiveLocationFix | null = {
    latitude: 17.4265,
    longitude: 78.4165,
    speedKmh: 0,
    heading: 315,
    accuracyMeters: 5.0,
    batteryPct: 92,
    deviceTimestamp: new Date().toISOString(),
  };

  private roster: StudentManifestItem[] = [
    {
      id: '30000000-0000-4000-8000-000000000001',
      name: 'Aarav Sharma',
      admissionNumber: 'DPS-2024-0101',
      grade: 'Grade 4',
      section: 'A',
      stopId: DEMO_STOPS[0].id,
      stopName: DEMO_STOPS[0].stopName,
      stopSequence: 1,
      boardingStatus: 'PENDING',
      primaryGuardianName: 'Sunita Sharma',
      primaryGuardianPhone: '+919876543210',
      authorizedPickups: [
        { id: 'ap-1', fullName: 'Sunita Sharma', relationship: 'Mother', phone: '+919876543210' },
        { id: 'ap-2', fullName: 'Rajesh Sharma', relationship: 'Father', phone: '+919876543211' },
      ],
      temporaryHandover: {
        pin: '7829',
        authorizedName: 'Kavita Verma (Neighbor)',
        authorizedPhone: '+919876543299',
        validDate: new Date().toISOString().split('T')[0],
        status: 'PENDING',
      },
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      name: 'Ananya Sharma',
      admissionNumber: 'DPS-2024-0102',
      grade: 'Grade 2',
      section: 'B',
      stopId: DEMO_STOPS[1].id,
      stopName: DEMO_STOPS[1].stopName,
      stopSequence: 2,
      boardingStatus: 'PENDING',
      primaryGuardianName: 'Sunita Sharma',
      primaryGuardianPhone: '+919876543210',
      authorizedPickups: [
        { id: 'ap-1', fullName: 'Sunita Sharma', relationship: 'Mother', phone: '+919876543210' },
      ],
    },
    {
      id: '30000000-0000-4000-8000-000000000003',
      name: 'Vihaan Reddy',
      admissionNumber: 'DPS-2024-0103',
      grade: 'Grade 5',
      section: 'C',
      stopId: DEMO_STOPS[2].id,
      stopName: DEMO_STOPS[2].stopName,
      stopSequence: 3,
      boardingStatus: 'PENDING',
      primaryGuardianName: 'Suresh Reddy',
      primaryGuardianPhone: '+919876543230',
      authorizedPickups: [
        { id: 'ap-3', fullName: 'Suresh Reddy', relationship: 'Father', phone: '+919876543230' },
      ],
    },
  ];

  private notifications: AppNotificationItem[] = [
    {
      id: 'demo-notif-1',
      title: 'Morning Route Assigned',
      body: 'Bus TS09UA0001 (Route 101 — Jubilee Hills Express) is scheduled for 07:15 AM.',
      category: 'ANNOUNCEMENT',
      sentAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      isRead: false,
    },
  ];

  private absences: AbsenceRecord[] = [];
  private stopChanges: TemporaryStopChangeRequest[] = [];
  private emergencyContacts: EmergencyContact[] = [
    {
      id: 'ec-demo-1',
      studentId: '30000000-0000-4000-8000-000000000001',
      contactName: 'Raghavendra Rao (Grandfather)',
      phoneNumber: '+919849011223',
      relationshipDescription: 'Grandfather — Phone Alert Only',
      priorityOrder: 1,
    },
  ];
  private authorizedPickups: AuthorizedPickupPerson[] = [
    {
      id: 'ap-1',
      studentId: '30000000-0000-4000-8000-000000000001',
      fullName: 'Sunita Sharma',
      phoneNumber: '+919876543210',
      relationshipDescription: 'Mother (Primary)',
      photographUrl: '',
      idProofType: 'Aadhaar Verified',
      isActive: true,
    },
    {
      id: 'ap-2',
      studentId: '30000000-0000-4000-8000-000000000001',
      fullName: 'Rajesh Sharma',
      phoneNumber: '+919876543211',
      relationshipDescription: 'Father',
      photographUrl: '',
      idProofType: 'PAN Verified',
      isActive: true,
    },
  ];

  private handoverPins: HandoverPinRecord[] = [
    {
      id: 'hnd-demo-1',
      studentId: '30000000-0000-4000-8000-000000000001',
      authorizedDate: new Date().toISOString().split('T')[0],
      recipientName: 'Kavita Verma (Neighbor)',
      recipientPhone: '+919876543299',
      pin: '7829',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    },
  ];

  public subscribe(listener: DemoListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((l) => l());
  }

  public getTripContext(): ActiveTripContext {
    return {
      id: DEMO_TRIP_ID,
      schoolId: DEMO_SCHOOL_ID,
      schoolName: 'DPS Madhapur Campus',
      schoolLatitude: 17.4485,
      schoolLongitude: 78.3908,
      schoolPhone: '+914023114455',
      routeId: DEMO_ROUTE_ID,
      routeName: 'Route 101 — Jubilee Hills Express',
      routeType: 'MORNING_PICKUP',
      vehicleId: 'c0000000-0000-4000-8000-000000000001',
      vehiclePlate: 'TS09UA0001',
      vehicleCapacity: 42,
      driverName: 'Ramesh Kumar',
      attendantName: 'Lakshmi Devi',
      attendantPhone: '+919877770002',
      sessionType: 'MORNING',
      status: this.tripStatus,
      scheduledStart: new Date().toISOString(),
      actualStart: this.actualStart,
      stops: DEMO_STOPS,
      stopArrivals: { ...this.stopArrivals },
      liveLocation: this.liveLocation ? { ...this.liveLocation } : null,
    };
  }

  public startTrip(): void {
    this.tripStatus = 'IN_PROGRESS';
    this.actualStart = new Date().toISOString();
    this.pushNotification(
      'Bus Departed for Morning Pickup',
      'Bus TS09UA0001 has started Route 101 — Jubilee Hills Express. Live map tracking is now active.',
      'TRANSIT'
    );
    this.emit();
  }

  public completeTrip(): void {
    this.tripStatus = 'COMPLETED';
    this.pushNotification(
      'Morning Trip Completed Safely',
      'Bus TS09UA0001 arrived at DPS Madhapur Campus Gate 2. All students accounted for.',
      'TRANSIT'
    );
    this.emit();
  }

  public updateLiveLocation(fix: LiveLocationFix): void {
    this.liveLocation = { ...fix };
    this.emit();
  }

  public recordStopEvent(stopId: string, status: StopArrivalStatus, address?: string | null): void {
    const stop = DEMO_STOPS.find((s) => s.id === stopId);
    if (!stop) return;
    this.stopArrivals[stopId] = {
      routeStopId: stopId,
      status,
      reachedAt: new Date().toISOString(),
      resolvedAddress: address ?? stop.stopName,
    };

    if (status === 'ARRIVED') {
      this.pushNotification(
        `Bus Arrived at ${stop.stopName}`,
        `Stop #${stop.sequenceIndex} reached (${address || stop.stopName}).`,
        'TRANSIT'
      );
    } else if (status === 'APPROACHING') {
      this.pushNotification(
        `Bus Approaching ${stop.stopName}`,
        `Stop #${stop.sequenceIndex} is approximately 2 minutes away.`,
        'TRANSIT'
      );
    }
    this.emit();
  }

  public updateStudentStatus(studentId: string, status: BoardingStatus): void {
    const target = this.roster.find((s) => s.id === studentId);
    if (!target) return;
    target.boardingStatus = status;

    if (status === 'BOARDED') {
      this.pushNotification(
        `${target.name} Boarded Safely`,
        `${target.name} boarded Bus TS09UA0001 at ${target.stopName}.`,
        'CUSTODY'
      );
    } else if (status === 'DROPPED') {
      this.pushNotification(
        `${target.name} Dropped Safely`,
        `${target.name} was safely dropped off from Bus TS09UA0001.`,
        'CUSTODY'
      );
    } else if (status === 'NO_SHOW') {
      this.pushNotification(
        `${target.name} Marked No-Show`,
        `Bus waited 90s at ${target.stopName}; ${target.name} did not board.`,
        'CUSTODY'
      );
    }
    this.emit();
  }

  public getRoster(): StudentManifestItem[] {
    return this.roster.map((s) => ({ ...s }));
  }

  public getParentChildren(): ParentChildView[] {
    const trip = this.getTripContext();
    return this.roster.slice(0, 2).map((stu, idx) => {
      const stop = DEMO_STOPS[idx] || DEMO_STOPS[0];
      return {
        studentId: stu.id,
        firstName: stu.name.split(' ')[0],
        lastName: stu.name.split(' ')[1] || '',
        fullName: stu.name,
        admissionNumber: stu.admissionNumber,
        grade: stu.grade,
        section: stu.section,
        schoolId: DEMO_SCHOOL_ID,
        schoolName: 'DPS Madhapur Campus',
        schoolContactPhone: '+914023114455',
        schoolLatitude: 17.4485,
        schoolLongitude: 78.3908,
        routeId: DEMO_ROUTE_ID,
        routeName: trip.routeName,
        assignedStopId: stop.id,
        assignedStopName: stop.stopName,
        assignedStopSequence: stop.sequenceIndex,
        assignedStopLat: stop.latitude,
        assignedStopLng: stop.longitude,
        plannedArrivalTime: stop.plannedArrivalTime,
        boardingStatus: stu.boardingStatus,
        markedAt: stu.boardingStatus !== 'PENDING' ? new Date().toISOString() : null,
        activeTrip: trip,
        campusClosureBanner: null,
      };
    });
  }

  public pushNotification(
    title: string,
    body: string,
    category: AppNotificationItem['category']
  ): void {
    this.notifications.unshift({
      id: `demo-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      category,
      sentAt: new Date().toISOString(),
      isRead: false,
    });
  }

  public getNotifications(): AppNotificationItem[] {
    return [...this.notifications];
  }

  public markNotificationRead(id: string): void {
    this.notifications = this.notifications.map((n) =>
      n.id === id ? { ...n, isRead: true } : n
    );
    this.emit();
  }

  public markAllNotificationsRead(): void {
    this.notifications = this.notifications.map((n) => ({ ...n, isRead: true }));
    this.emit();
  }

  public getAbsences(studentId: string): AbsenceRecord[] {
    return this.absences.filter((a) => a.studentId === studentId);
  }

  public addAbsence(record: AbsenceRecord): void {
    this.absences.unshift(record);
    this.emit();
  }

  public removeAbsence(absenceId: string): void {
    this.absences = this.absences.filter((a) => a.id !== absenceId);
    this.emit();
  }

  public getHandoverPins(studentId: string): HandoverPinRecord[] {
    return this.handoverPins.filter((h) => h.studentId === studentId);
  }

  public addHandoverPin(record: HandoverPinRecord): void {
    this.handoverPins = [
      record,
      ...this.handoverPins.filter(
        (h) => !(h.studentId === record.studentId && h.authorizedDate === record.authorizedDate)
      ),
    ];
    const stu = this.roster.find((s) => s.id === record.studentId);
    if (stu && record.pin) {
      stu.temporaryHandover = {
        pin: record.pin,
        authorizedName: record.recipientName,
        authorizedPhone: record.recipientPhone,
        validDate: record.authorizedDate,
        status: 'PENDING',
      };
    }
    this.emit();
  }

  public getAuthorizedPickups(studentId: string): AuthorizedPickupPerson[] {
    return this.authorizedPickups.filter((p) => p.studentId === studentId && p.isActive);
  }

  public addAuthorizedPickup(person: AuthorizedPickupPerson): void {
    this.authorizedPickups.push(person);
    this.emit();
  }

  public revokeAuthorizedPickup(id: string): void {
    this.authorizedPickups = this.authorizedPickups.map((p) =>
      p.id === id ? { ...p, isActive: false } : p
    );
    this.emit();
  }

  public getStopChanges(studentId: string): TemporaryStopChangeRequest[] {
    return this.stopChanges.filter((c) => c.studentId === studentId);
  }

  public addStopChange(req: TemporaryStopChangeRequest): void {
    this.stopChanges.unshift(req);
    this.emit();
  }

  public getEmergencyContacts(studentId: string): EmergencyContact[] {
    return this.emergencyContacts
      .filter((e) => e.studentId === studentId)
      .sort((a, b) => a.priorityOrder - b.priorityOrder);
  }

  public addEmergencyContact(contact: EmergencyContact): void {
    this.emergencyContacts.push(contact);
    this.emit();
  }

  public removeEmergencyContact(id: string): void {
    this.emergencyContacts = this.emergencyContacts.filter((e) => e.id !== id);
    this.emit();
  }
}

export const demoBusService = new DemoBusService();
