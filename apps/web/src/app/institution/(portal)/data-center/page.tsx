'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  ArrowRight,
  RefreshCw,
  Users,
  Bus,
  UserCheck,
  MapPin,
  Route as RouteIcon,
  Plus,
  Trash2,
  Copy,
  ClipboardPaste,
  Database,
  Search,
  Sparkles,
  FolderSync,
  Eraser,
  KeyRound,
  Smartphone,
} from 'lucide-react';
import { SCHOOLRIDE_DEMO_SEED } from '@schoolride/types';
import { Header } from '@/components/layout/Header';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';
import {
  SHEET_DEFINITIONS,
  type SheetType,
  type ParsedWorkbookData,
  buildRegistrationToken,
  createEmptyRow,
  normalizeRawRows,
  validateSheetRows,
  parseSpreadsheetFile,
  parseClipboardGrid,
  buildCsvString,
  triggerCsvDownload,
  triggerXlsxDownload,
} from '@/lib/sheet-engine';
import {
  StudentService,
  FleetService,
  DriverService,
  RouteService,
  AttendanceService,
  type StudentItem,
  type VehicleItem,
  type DriverItem,
  type AttendantItem,
  type RouteItem,
} from '@/services';

const SHEET_TABS: {
  type: SheetType;
  icon: React.ComponentType<{ className?: string }>;
  targetHref: string;
  targetLabel: string;
}[] = [
  {
    type: 'students',
    icon: Users,
    targetHref: '/institution/students',
    targetLabel: 'Open Students Table',
  },
  {
    type: 'fleet',
    icon: Bus,
    targetHref: '/institution/fleet',
    targetLabel: 'Open Fleet Table',
  },
  {
    type: 'drivers',
    icon: UserCheck,
    targetHref: '/institution/drivers',
    targetLabel: 'Open Drivers & Crew',
  },
  {
    type: 'routes',
    icon: MapPin,
    targetHref: '/institution/routes',
    targetLabel: 'Open Route Builder',
  },
  {
    type: 'assignments',
    icon: RouteIcon,
    targetHref: '/institution/routes/assign',
    targetLabel: 'Open Route Assignments',
  },
  {
    type: 'custody',
    icon: KeyRound,
    targetHref: '/institution/routes/assign',
    targetLabel: 'Verify Pickup PINs',
  },
];

export default function DataCenterPage() {
  const [selectedSheet, setSelectedSheet] = useState<SheetType>('students');
  const [rows, setRows] = useState<Record<string, string>[]>([createEmptyRow('students')]);
  const [fileName, setFileName] = useState<string>('');
  const [workbookData, setWorkbookData] = useState<ParsedWorkbookData | null>(null);
  const [activeWorksheet, setActiveWorksheet] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [rowFilter, setRowFilter] = useState<'ALL' | 'VALID' | 'ERRORS'>('ALL');
  const [tableSearch, setTableSearch] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [syncResult, setSyncResult] = useState<{
    success: boolean;
    count: number;
    skipped: number;
    message: string;
    mode?: string;
  } | null>(null);

  const [liveCounts, setLiveCounts] = useState<Record<SheetType, number>>({
    students: 0,
    fleet: 0,
    drivers: 0,
    routes: 0,
    assignments: 0,
    custody: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshLiveCounts = useCallback(async () => {
    try {
      const [students, fleet, crew, routes, assignments] = await Promise.all([
        StudentService.getStudents(),
        FleetService.getFleet(),
        DriverService.getCrew(),
        RouteService.getRoutes('ALL'),
        AttendanceService.getAssignments(),
      ]);
      const custody = AttendanceService.getCustodyHandovers();

      setLiveCounts({
        students: students.length,
        fleet: fleet.length,
        drivers: crew.drivers.length + crew.attendants.length,
        routes: routes.length,
        assignments: assignments.filter((a) => a.morningRouteId || a.afternoonRouteId).length,
        custody: custody.length,
      });
    } catch {
      // Ignore count fetch error
    }
  }, []);

  useEffect(() => {
    refreshLiveCounts();
  }, [refreshLiveCounts]);

  const sheetDef = SHEET_DEFINITIONS[selectedSheet];
  const currentTabMeta = SHEET_TABS.find((t) => t.type === selectedSheet) || SHEET_TABS[0];

  const validation = useMemo(
    () => validateSheetRows(selectedSheet, rows),
    [selectedSheet, rows]
  );

  // Also track per-raw-row validation without stripping blank newly-added rows
  const displayValidation = useMemo(() => {
    // Map each row index directly so blank new rows remain editable in table
    const nonEmptyIndices: number[] = [];
    const nonEmptyRows: Record<string, string>[] = [];
    rows.forEach((r, idx) => {
      if (Object.values(r).some((v) => String(v || '').trim() !== '')) {
        nonEmptyIndices.push(idx);
        nonEmptyRows.push(r);
      }
    });

    const res = validateSheetRows(selectedSheet, nonEmptyRows);
    const cellErrorByDisplayIdx: Record<number, Record<string, string>> = {};
    const validDisplaySet = new Set<number>();

    nonEmptyIndices.forEach((origIdx, compactIdx) => {
      if (res.cellErrors[compactIdx]) {
        cellErrorByDisplayIdx[origIdx] = res.cellErrors[compactIdx];
      } else {
        validDisplaySet.add(origIdx);
      }
    });

    return {
      ...res,
      cellErrorByDisplayIdx,
      validDisplaySet,
      nonEmptyCount: nonEmptyRows.length,
    };
  }, [selectedSheet, rows]);

  const filteredRowIndices = useMemo(() => {
    const query = tableSearch.trim().toLowerCase();
    return rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row, idx }) => {
        const isBlank = !Object.values(row).some((v) => String(v || '').trim() !== '');
        const hasErr = Boolean(displayValidation.cellErrorByDisplayIdx[idx]);
        const isValid = displayValidation.validDisplaySet.has(idx);

        if (rowFilter === 'VALID' && !isValid) return false;
        if (rowFilter === 'ERRORS' && (!hasErr || isBlank)) return false;

        if (query) {
          return Object.values(row).some((val) => String(val || '').toLowerCase().includes(query));
        }
        return true;
      })
      .map((x) => x.idx);
  }, [rows, rowFilter, tableSearch, displayValidation]);

  const switchSheet = (next: SheetType) => {
    setSelectedSheet(next);
    setRows([createEmptyRow(next)]);
    setFileName('');
    setWorkbookData(null);
    setActiveWorksheet('');
    setSyncResult(null);
    setRowFilter('ALL');
    setTableSearch('');
  };

  const processUploadedFile = async (uploaded: File) => {
    setParsing(true);
    setSyncResult(null);
    setFileName(uploaded.name);

    try {
      const parsed = await parseSpreadsheetFile(uploaded);
      setWorkbookData(parsed);
      setActiveWorksheet(parsed.activeSheetName);
      const rawSheetRows = parsed.rowsBySheet[parsed.activeSheetName] || [];
      const normalized = normalizeRawRows(selectedSheet, rawSheetRows);
      setRows(normalized.length > 0 ? normalized : [createEmptyRow(selectedSheet)]);
      setToast({
        type: 'success',
        message: `Loaded ${normalized.length} row(s) from "${uploaded.name}" (${parsed.activeSheetName}). You can edit any cell directly before syncing.`,
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: `Failed to parse "${uploaded.name}": ${err.message || 'Unsupported format'}`,
      });
    } finally {
      setParsing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploaded = e.target.files?.[0];
    e.target.value = '';
    if (uploaded) processUploadedFile(uploaded);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) processUploadedFile(dropped);
  };

  const handleWorksheetSwitch = (sheetName: string) => {
    if (!workbookData) return;
    setActiveWorksheet(sheetName);
    const raw = workbookData.rowsBySheet[sheetName] || [];
    const normalized = normalizeRawRows(selectedSheet, raw);
    setRows(normalized.length > 0 ? normalized : [createEmptyRow(selectedSheet)]);
    setSyncResult(null);
  };

  const handleCellChange = (rowIdx: number, key: string, value: string) => {
    setRows((prev) =>
      prev.map((row, idx) => (idx === rowIdx ? { ...row, [key]: value } : row))
    );
  };

  const handleAddRow = (afterIdx?: number) => {
    const blank = createEmptyRow(selectedSheet);
    if (afterIdx === undefined) {
      setRows((prev) => [...prev, blank]);
    } else {
      setRows((prev) => [...prev.slice(0, afterIdx + 1), blank, ...prev.slice(afterIdx + 1)]);
    }
  };

  const handleDuplicateRow = (rowIdx: number) => {
    setRows((prev) => {
      const target = { ...prev[rowIdx] };
      return [...prev.slice(0, rowIdx + 1), target, ...prev.slice(rowIdx + 1)];
    });
  };

  const handleDeleteRow = (rowIdx: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== rowIdx);
      return next.length > 0 ? next : [createEmptyRow(selectedSheet)];
    });
  };

  const handleClearTable = () => {
    setRows([createEmptyRow(selectedSheet)]);
    setFileName('');
    setWorkbookData(null);
    setSyncResult(null);
  };

  const handleLoadMobileAppDemoPack = async () => {
    try {
      const studentItems: StudentItem[] = SCHOOLRIDE_DEMO_SEED.students.map((s) => ({
        id: `stu-${s.admission_number}`,
        admissionNumber: s.admission_number,
        firstName: s.first_name,
        lastName: s.last_name,
        grade: s.grade,
        section: s.section,
        primaryGuardianName: s.guardian_name,
        primaryGuardianPhone: s.guardian_phone,
        registrationToken: s.registration_token,
        status: 'ACTIVE',
      }));
      StudentService.bulkUpsertLocal(studentItems);

      const now = new Date();
      const fleetItems: VehicleItem[] = SCHOOLRIDE_DEMO_SEED.fleet.map((v) => {
        const fcExp = new Date(v.fc_expiry_date) < now;
        const insExp = new Date(v.insurance_expiry_date) < now;
        const grounded = fcExp || insExp;
        return {
          id: `v-${v.plate_number}`,
          plateNumber: v.plate_number,
          vehicleType: v.vehicle_type,
          capacity: parseInt(v.passenger_capacity, 10) || 40,
          schoolName: SCHOOLRIDE_DEMO_SEED.campusName,
          isGrounded: grounded,
          groundingReason: grounded ? 'Document Expired (Compliance Grounding)' : undefined,
          ownershipModel: v.ownership_model,
          documents: [
            {
              id: `d-fc-${v.plate_number}`,
              documentType: 'FITNESS_CERTIFICATE',
              documentNumber: `FC-${v.plate_number}`,
              expiryDate: v.fc_expiry_date,
              isExpired: fcExp,
            },
            {
              id: `d-ins-${v.plate_number}`,
              documentType: 'INSURANCE',
              documentNumber: `INS-${v.plate_number}`,
              expiryDate: v.insurance_expiry_date,
              isExpired: insExp,
            },
          ],
        };
      });
      FleetService.bulkUpsertLocal(fleetItems);

      const drivers: DriverItem[] = [];
      const attendants: AttendantItem[] = [];
      SCHOOLRIDE_DEMO_SEED.drivers.forEach((d) => {
        if (d.role === 'ATTENDANT') {
          attendants.push({
            id: `att-${d.phone_number}`,
            fullName: d.full_name,
            phone: d.phone_number,
            employeeId: d.employee_id || 'ATT-101',
            isBackgroundVerified: true,
          });
        } else {
          drivers.push({
            id: `drv-${d.phone_number}`,
            fullName: d.full_name,
            phone: d.phone_number,
            licenseNumber: d.license_number,
            licenseExpiry: d.license_expiry || '2029-12-31',
            isBackgroundVerified: true,
            hasPinConfigured: true,
          });
        }
      });
      DriverService.bulkUpsertLocal(drivers, attendants);

      const groupedRoutes = new Map<string, RouteItem>();
      SCHOOLRIDE_DEMO_SEED.routes.forEach((r) => {
        const key = `${r.route_name.toLowerCase()}::${r.session_type}`;
        if (!groupedRoutes.has(key)) {
          groupedRoutes.set(key, {
            id: `rt-${r.route_code}-${r.session_type.toLowerCase()}`,
            name: r.route_name,
            sessionType: r.session_type,
            assignedVehicle: 'TS-09-UA-0001',
            assignedDriver: 'Rajesh Sharma',
            stops: [],
          });
        }
        const rt = groupedRoutes.get(key)!;
        rt.stops.push({
          id: `st-${r.route_code}-${r.stop_sequence}`,
          name: r.stop_name,
          latitude: parseFloat(r.latitude),
          longitude: parseFloat(r.longitude),
          geofenceRadiusMeters: parseInt(r.geofence_radius_meters, 10) || 100,
          plannedArrivalTime: r.scheduled_pickup_time,
          sequenceIndex: parseInt(r.stop_sequence, 10) || rt.stops.length + 1,
        });
      });
      RouteService.bulkUpsertLocal(Array.from(groupedRoutes.values()));

      await AttendanceService.bulkAssignByNames(
        SCHOOLRIDE_DEMO_SEED.assignments.map((a) => ({
          admission_number: a.admission_number,
          morning_route_name: a.morning_route_name,
          morning_stop_name: a.morning_stop_name,
          afternoon_route_name: a.afternoon_route_name,
          afternoon_stop_name: a.afternoon_stop_name,
        }))
      );

      AttendanceService.bulkUpsertCustodyLocal(
        SCHOOLRIDE_DEMO_SEED.custody.map((c, i) => ({
          id: `cus-demo-${i + 1}`,
          admissionNumber: c.admission_number,
          recipientName: c.recipient_name,
          recipientPhone: c.recipient_phone,
          relationship: c.relationship,
          handoverPin: c.handover_pin,
          authorizedDate: c.authorized_date,
          status: 'ACTIVE',
        }))
      );

      const activeSeed =
        SCHOOLRIDE_DEMO_SEED[selectedSheet].map((r) => ({ ...r } as Record<string, string>));
      setRows(activeSeed);
      setFileName('schoolride_mobile_app_demo_pack');
      setSyncResult(null);
      await refreshLiveCounts();
      setToast({
        type: 'success',
        message:
          'Loaded interconnected Mobile App Demo Pack across all 6 sheets (Route 101, Bus TS-09-UA-0001, SRT-103-VIHAAN, Handover PIN 7829).',
      });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to load demo pack.' });
    }
  };

  const handleLoadSamples = () => {
    setRows(sheetDef.sampleRows.map((r) => ({ ...r })));
    setFileName('sample_template_preview');
    setSyncResult(null);
    setToast({
      type: 'info',
      message: `Loaded ${sheetDef.sampleRows.length} sample ${sheetDef.shortLabel} rows into the editable grid. Edit or click "Sync Valid Rows to Campus".`,
    });
  };

  const handleLoadLiveCampusData = async () => {
    try {
      let loaded: Record<string, string>[] = [];
      if (selectedSheet === 'students') {
        const list = await StudentService.getStudents();
        loaded = list.map((s) => ({
          admission_number: s.admissionNumber,
          first_name: s.firstName,
          last_name: s.lastName,
          grade: s.grade,
          section: s.section,
          guardian_name: s.primaryGuardianName,
          guardian_phone: s.primaryGuardianPhone,
          registration_token:
            s.registrationToken || buildRegistrationToken(s.admissionNumber, s.firstName),
        }));
      } else if (selectedSheet === 'fleet') {
        const list = await FleetService.getFleet();
        loaded = list.map((v) => {
          const fc = v.documents.find((d) => d.documentType === 'FITNESS_CERTIFICATE');
          const ins = v.documents.find((d) => d.documentType === 'INSURANCE');
          return {
            plate_number: v.plateNumber,
            vehicle_type: v.vehicleType,
            passenger_capacity: String(v.capacity),
            fc_expiry_date: fc?.expiryDate || '2027-12-31',
            insurance_expiry_date: ins?.expiryDate || '2027-12-31',
            ownership_model: v.ownershipModel || 'CAPTIVE',
          };
        });
      } else if (selectedSheet === 'drivers') {
        const { drivers, attendants } = await DriverService.getCrew();
        loaded = [
          ...drivers.map((d) => ({
            full_name: d.fullName,
            phone_number: d.phone,
            role: 'DRIVER',
            license_number: d.licenseNumber,
            license_expiry: d.licenseExpiry,
            employee_id: '',
            default_shift_pin: '1234',
          })),
          ...attendants.map((a) => ({
            full_name: a.fullName,
            phone_number: a.phone,
            role: 'ATTENDANT',
            license_number: '',
            license_expiry: '',
            employee_id: a.employeeId || '',
            default_shift_pin: '1234',
          })),
        ];
      } else if (selectedSheet === 'routes') {
        const list = await RouteService.getRoutes('ALL');
        loaded = list.flatMap((r, rIdx) =>
          (r.stops || []).map((st) => ({
            route_code: `RT-${String(rIdx + 1).padStart(2, '0')}`,
            route_name: r.name,
            session_type: r.sessionType,
            stop_sequence: String(st.sequenceIndex),
            stop_name: st.name,
            scheduled_pickup_time: st.plannedArrivalTime,
            latitude: String(st.latitude),
            longitude: String(st.longitude),
            geofence_radius_meters: String(st.geofenceRadiusMeters),
          }))
        );
      } else if (selectedSheet === 'assignments') {
        const [assignments, routes] = await Promise.all([
          AttendanceService.getAssignments(),
          RouteService.getRoutes('ALL'),
        ]);
        loaded = assignments.map((a) => {
          const mr = routes.find((r) => r.id === a.morningRouteId);
          const ms = mr?.stops.find((s) => s.id === a.morningStopId);
          const ar = routes.find((r) => r.id === a.afternoonRouteId);
          const as = ar?.stops.find((s) => s.id === a.afternoonStopId);
          return {
            admission_number: a.admissionNumber,
            morning_route_name: mr?.name || '',
            morning_stop_name: ms?.name || '',
            afternoon_route_name: ar?.name || '',
            afternoon_stop_name: as?.name || '',
          };
        });
      } else if (selectedSheet === 'custody') {
        const list = AttendanceService.getCustodyHandovers();
        loaded = list.map((c) => ({
          admission_number: c.admissionNumber,
          recipient_name: c.recipientName,
          recipient_phone: c.recipientPhone,
          relationship: c.relationship,
          handover_pin: c.handoverPin,
          authorized_date: c.authorizedDate,
        }));
      }

      if (loaded.length === 0) {
        setToast({
          type: 'info',
          message: `No existing ${sheetDef.shortLabel} records found yet. Load sample rows or start typing directly in the table.`,
        });
        return;
      }

      setRows(loaded);
      setFileName('live_campus_records');
      setSyncResult(null);
      setToast({
        type: 'success',
        message: `Loaded ${loaded.length} existing ${sheetDef.shortLabel} record(s) into the grid for bulk editing.`,
      });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Could not load live records.' });
    }
  };

  const handlePasteFromClipboard = async (rawText?: string) => {
    const content = rawText ?? pasteText;
    if (!content.trim()) return;
    const parsed = parseClipboardGrid(content, selectedSheet);
    if (parsed.length === 0) {
      setToast({ type: 'error', message: 'No rows detected in pasted text.' });
      return;
    }

    setRows((prev) => {
      const hasOnlyBlank =
        prev.length === 1 && !Object.values(prev[0]).some((v) => String(v || '').trim() !== '');
      return hasOnlyBlank ? parsed : [...prev, ...parsed];
    });
    setPasteText('');
    setShowPasteBox(false);
    setToast({
      type: 'success',
      message: `Pasted ${parsed.length} row(s) into the ${sheetDef.shortLabel} table.`,
    });
  };

  const handleTableKeyPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const text = e.clipboardData.getData('text');
    // Only intercept multi-cell tab/newline spreadsheet pastes when not pasting a single field
    if (text && (text.includes('\t') || text.includes('\n'))) {
      e.preventDefault();
      handlePasteFromClipboard(text);
    }
  };

  const syncValidRowsToClientCache = async (validRows: Record<string, string>[]) => {
    if (selectedSheet === 'students') {
      const items: StudentItem[] = validRows.map((r) => ({
        id: `stu-${r.admission_number}`,
        admissionNumber: r.admission_number,
        firstName: r.first_name,
        lastName: r.last_name || '',
        grade: r.grade,
        section: r.section || 'A',
        primaryGuardianName: r.guardian_name || 'Parent / Guardian',
        primaryGuardianPhone: r.guardian_phone,
        registrationToken:
          r.registration_token || buildRegistrationToken(r.admission_number, r.first_name),
        status: 'ACTIVE',
      }));
      StudentService.bulkUpsertLocal(items);
    } else if (selectedSheet === 'fleet') {
      const now = new Date();
      const orgName =
        typeof window !== 'undefined'
          ? localStorage.getItem('schoolride_org_name') || 'Your Institution'
          : 'Your Institution';

      const items: VehicleItem[] = validRows.map((r) => {
        const fcExpiry = r.fc_expiry_date || '2027-12-31';
        const insExpiry = r.insurance_expiry_date || fcExpiry;
        const fcExpired = new Date(fcExpiry) < now;
        const insExpired = new Date(insExpiry) < now;
        const isGrounded = fcExpired || insExpired;

        return {
          id: `v-${r.plate_number}`,
          plateNumber: r.plate_number,
          vehicleType: (r.vehicle_type as any) || 'BUS',
          capacity: parseInt(r.passenger_capacity, 10) || 30,
          schoolName: orgName,
          isGrounded,
          groundingReason: isGrounded ? 'Document Expired (Compliance Grounding)' : undefined,
          ownershipModel: (r.ownership_model as any) || 'CAPTIVE',
          documents: [
            {
              id: `d-fc-${r.plate_number}`,
              documentType: 'FITNESS_CERTIFICATE',
              documentNumber: `FC-${r.plate_number}`,
              expiryDate: fcExpiry,
              isExpired: fcExpired,
            },
            {
              id: `d-ins-${r.plate_number}`,
              documentType: 'INSURANCE',
              documentNumber: `INS-${r.plate_number}`,
              expiryDate: insExpiry,
              isExpired: insExpired,
            },
          ],
        };
      });
      FleetService.bulkUpsertLocal(items);
    } else if (selectedSheet === 'drivers') {
      const drivers: DriverItem[] = [];
      const attendants: AttendantItem[] = [];
      validRows.forEach((r) => {
        if (r.role === 'ATTENDANT') {
          attendants.push({
            id: `att-${r.phone_number}`,
            fullName: r.full_name,
            phone: r.phone_number,
            employeeId: r.employee_id || `ATT-${r.phone_number.slice(-4)}`,
            isBackgroundVerified: true,
          });
        } else {
          drivers.push({
            id: `drv-${r.phone_number}`,
            fullName: r.full_name,
            phone: r.phone_number,
            licenseNumber: r.license_number,
            licenseExpiry: r.license_expiry || '2029-12-31',
            isBackgroundVerified: true,
            hasPinConfigured: Boolean(r.default_shift_pin),
          });
        }
      });
      DriverService.bulkUpsertLocal(drivers, attendants);
    } else if (selectedSheet === 'routes') {
      const grouped = new Map<string, RouteItem>();
      validRows.forEach((r) => {
        const sessionType = r.session_type === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';
        const key = `${r.route_name.toLowerCase()}::${sessionType}`;
        if (!grouped.has(key)) {
          grouped.set(key, {
            id: `rt-${r.route_code || Date.now()}-${sessionType.toLowerCase()}`,
            name: r.route_name,
            sessionType,
            assignedVehicle: 'Unassigned Vehicle',
            assignedDriver: 'Unassigned Driver',
            stops: [],
          });
        }
        const target = grouped.get(key)!;
        const idx = target.stops.length;
        target.stops.push({
          id: `st-${r.route_code}-${sessionType}-${r.stop_sequence || idx + 1}`,
          name: r.stop_name,
          latitude: parseFloat(r.latitude) || 17.4485 + idx * 0.0035,
          longitude: parseFloat(r.longitude) || 78.3908 + idx * 0.0035,
          geofenceRadiusMeters: parseInt(r.geofence_radius_meters, 10) || 100,
          plannedArrivalTime: r.scheduled_pickup_time || '07:30',
          sequenceIndex: parseInt(r.stop_sequence, 10) || idx + 1,
        });
      });

      const routesToSave = Array.from(grouped.values()).map((rt) => ({
        ...rt,
        stops: rt.stops
          .sort((a, b) => a.sequenceIndex - b.sequenceIndex)
          .map((s, i) => ({ ...s, sequenceIndex: i + 1 })),
      }));
      RouteService.bulkUpsertLocal(routesToSave);
    } else if (selectedSheet === 'assignments') {
      await AttendanceService.bulkAssignByNames(
        validRows.map((r) => ({
          admission_number: r.admission_number,
          morning_route_name: r.morning_route_name,
          morning_stop_name: r.morning_stop_name,
          afternoon_route_name: r.afternoon_route_name,
          afternoon_stop_name: r.afternoon_stop_name,
        }))
      );
    } else if (selectedSheet === 'custody') {
      AttendanceService.bulkUpsertCustodyLocal(
        validRows.map((r, idx) => ({
          id: `cus-${r.admission_number}-${r.authorized_date || idx}`,
          admissionNumber: r.admission_number,
          recipientName: r.recipient_name,
          recipientPhone: r.recipient_phone,
          relationship: r.relationship || 'GUARDIAN',
          handoverPin: r.handover_pin,
          authorizedDate: r.authorized_date || new Date().toISOString().split('T')[0],
          status: 'ACTIVE',
        }))
      );
    }
  };

  const handleCommitToDatabase = async () => {
    if (validation.validCount === 0) {
      setToast({
        type: 'error',
        message: 'Add or fix at least 1 valid row before syncing to campus.',
      });
      return;
    }

    setCommitting(true);
    setSyncResult(null);

    try {
      const res = await fetch('/api/v1/institution/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sheetType: selectedSheet,
          rows: validation.validRows,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Batch synchronization failed.');
      }

      await syncValidRowsToClientCache(validation.validRows);
      await refreshLiveCounts();

      setSyncResult({
        success: true,
        count: validation.validCount,
        skipped: validation.invalidCount,
        mode: data.mode,
        message:
          validation.invalidCount > 0
            ? `Synced ${validation.validCount} valid ${sheetDef.shortLabel} row(s). ${validation.invalidCount} row(s) with errors remain in the editor for fixing.`
            : data.message ||
              `Successfully synchronized ${validation.validCount} ${sheetDef.shortLabel} row(s) across dashboard & database.`,
      });
    } catch (err: any) {
      setSyncResult({
        success: false,
        count: 0,
        skipped: validation.invalidCount,
        message: err.message || 'Database synchronization failed.',
      });
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans">
      <Header
        title="Sheet Data Hub (6-in-1 Bulk Editor)"
        subtitle="Upload CSV/Excel sheets, load Mobile App demo data, or edit tables with live SRT tokens & Custody PIN sync"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLoadMobileAppDemoPack}
              className="px-3 py-1.5 rounded-lg bg-[#FEF6DF] hover:bg-[#FDEBC2] text-[#9A6E04] border border-[#F3CF7A] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#D69E2E]" />
              <span>Load Mobile App Demo Pack (All 6 Sheets)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  `${sheetDef.filename}_template.csv`,
                  buildCsvString(selectedSheet, sheetDef.sampleRows)
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>CSV Template</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerXlsxDownload(
                  `${sheetDef.filename}_template.xlsx`,
                  sheetDef.shortLabel,
                  selectedSheet,
                  sheetDef.sampleRows
                )
              }
              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600" />
              <span>Excel Template</span>
            </button>
          </div>
        }
      />

      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* 6 Sheet Switcher Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {SHEET_TABS.map((tab) => {
            const Icon = tab.icon;
            const def = SHEET_DEFINITIONS[tab.type];
            const active = selectedSheet === tab.type;
            return (
              <button
                key={tab.type}
                type="button"
                onClick={() => switchSheet(tab.type)}
                className={`p-3.5 rounded-2xl border text-left transition-colors flex items-start justify-between gap-2 ${
                  active
                    ? 'bg-slate-950 border-slate-950 text-white shadow-md'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold block truncate">{def.label}</span>
                    <span
                      className={`text-[10px] block truncate ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {liveCounts[tab.type]} live in campus
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Upload Dropzone + Quick Sheet Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`lg:col-span-8 p-6 rounded-2xl border-2 border-dashed transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 bg-white ${
              isDragging
                ? 'border-amber-500 bg-amber-50/50'
                : 'border-slate-300 hover:border-amber-400'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                {parsing ? (
                  <RefreshCw className="w-6 h-6 animate-spin" />
                ) : (
                  <UploadCloud className="w-6 h-6" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Drop <span className="font-mono text-amber-700">.CSV</span> or{' '}
                  <span className="font-mono text-amber-700">.XLSX</span> file for{' '}
                  {sheetDef.shortLabel}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{sheetDef.description}</p>
                {fileName && (
                  <p className="text-[11px] font-mono text-emerald-700 font-semibold mt-1">
                    Active source: {fileName}
                    {activeWorksheet && activeWorksheet !== 'CSV' ? ` [Sheet: ${activeWorksheet}]` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Browse File</span>
              </button>
            </div>
          </div>

          {/* Right Quick Actions Card */}
          <div className="lg:col-span-4 p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between gap-3">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Quick Table Actions</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={handleLoadSamples}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-left transition flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">Load Samples</span>
              </button>
              <button
                type="button"
                onClick={handleLoadLiveCampusData}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-left transition flex items-center gap-1.5"
              >
                <FolderSync className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">Edit Live Data</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-left transition flex items-center gap-1.5"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">Paste Grid</span>
              </button>
              <button
                type="button"
                onClick={handleClearTable}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-semibold text-left transition flex items-center gap-1.5"
              >
                <Eraser className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Reset Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-sheet Excel selector when applicable */}
        {workbookData && workbookData.sheetNames.length > 1 && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-blue-900">
              Excel workbook contains {workbookData.sheetNames.length} sheets. Select worksheet to map into{' '}
              {sheetDef.shortLabel}:
            </span>
            <select
              value={activeWorksheet}
              onChange={(e) => handleWorksheetSwitch(e.target.value)}
              className="bg-white border border-blue-300 rounded-lg px-3 py-1.5 font-semibold text-slate-900"
            >
              {workbookData.sheetNames.map((name) => (
                <option key={name} value={name}>
                  {name} ({workbookData.rowsBySheet[name]?.length || 0} rows)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Clipboard Paste Drawer */}
        {showPasteBox && (
          <div className="p-4 rounded-2xl bg-white border border-amber-300 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Paste rows directly from Excel or Google Sheets (Tab-separated or CSV)
              </span>
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="text-xs text-slate-500 hover:text-slate-900 font-semibold"
              >
                Close
              </button>
            </div>
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Paste rows matching: ${sheetDef.columns.map((c) => c.key).join(', ')}`}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handlePasteFromClipboard()}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Insert Pasted Rows
              </button>
            </div>
          </div>
        )}

        {/* Sync Summary & Validation KPI Bar */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[10px] text-slate-500 uppercase font-mono block">Rows</span>
              <span className="text-lg font-black text-slate-900 font-mono tabular-nums">
                {displayValidation.nonEmptyCount}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <span className="text-[10px] text-emerald-700 uppercase font-mono block">Valid</span>
              <span className="text-lg font-black text-emerald-700 font-mono tabular-nums">
                {validation.validCount}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-center">
              <span className="text-[10px] text-rose-700 uppercase font-mono block">Errors</span>
              <span className="text-lg font-black text-rose-700 font-mono tabular-nums">
                {validation.invalidCount}
              </span>
            </div>

            <div className="h-8 w-px bg-slate-200 hidden sm:block" />

            {/* Filter Pills */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {(['ALL', 'VALID', 'ERRORS'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setRowFilter(f)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    rowFilter === f
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'VALID' ? 'Valid' : 'Errors'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  `${sheetDef.filename}_export.csv`,
                  buildCsvString(selectedSheet, validation.normalizedRows)
                )
              }
              disabled={displayValidation.nonEmptyCount === 0}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 transition"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                triggerXlsxDownload(
                  `${sheetDef.filename}_export.xlsx`,
                  sheetDef.shortLabel,
                  selectedSheet,
                  validation.normalizedRows
                )
              }
              disabled={displayValidation.nonEmptyCount === 0}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 transition"
            >
              Export Excel
            </button>
            <button
              type="button"
              onClick={handleCommitToDatabase}
              disabled={committing || validation.validCount === 0}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {committing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  <span>Sync {validation.validCount} Valid Row(s)</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Commit Result Banner */}
        {syncResult && (
          <div
            className={`p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-3 border ${
              syncResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {syncResult.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <div>
                <span className="font-bold block">{syncResult.message}</span>
                {syncResult.mode === 'local_sync' && (
                  <span className="text-[11px] text-emerald-800">
                    All records are immediately active across the campus dashboard tables.
                  </span>
                )}
              </div>
            </div>

            {syncResult.success && (
              <Link
                href={currentTabMeta.targetHref}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                <span>{currentTabMeta.targetLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        )}

        {/* Interactive Editable Spreadsheet Table */}
        <div
          onPaste={handleTableKeyPaste}
          className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                Interactive {sheetDef.shortLabel} Spreadsheet
              </span>
              <span className="text-[11px] text-slate-500">
                Type directly into cells or press Ctrl+V to paste from Excel
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Filter rows..."
                  className="bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => handleAddRow()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100/90 text-slate-600 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 w-10 text-center">#</th>
                  <th className="px-3 py-2.5 w-24">Status</th>
                  {sheetDef.columns.map((col) => (
                    <th key={col.key} className={`px-2.5 py-2.5 ${col.width || 'min-w-[130px]'}`}>
                      {col.label}
                      {col.required && <span className="text-rose-500 ml-0.5">*</span>}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right w-28">Row Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRowIndices.map((rowIdx) => {
                  const row = rows[rowIdx];
                  const rowErrors = displayValidation.cellErrorByDisplayIdx[rowIdx] || {};
                  const isBlank = !Object.values(row).some((v) => String(v || '').trim() !== '');
                  const hasErrors = Object.keys(rowErrors).length > 0;

                  return (
                    <tr
                      key={rowIdx}
                      className={
                        hasErrors
                          ? 'bg-rose-50/35 hover:bg-rose-50/60'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-3 py-2 text-center font-mono text-slate-400">
                        {rowIdx + 1}
                      </td>
                      <td className="px-3 py-2">
                        {isBlank ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                            BLANK
                          </span>
                        ) : hasErrors ? (
                          <span
                            title={Object.values(rowErrors).join(' • ')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>ERROR</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>VALID</span>
                          </span>
                        )}
                      </td>

                      {sheetDef.columns.map((col) => {
                        const cellErr = !isBlank ? rowErrors[col.key] : undefined;
                        const val = row[col.key] ?? '';

                        return (
                          <td key={col.key} className="px-1.5 py-1.5 align-top">
                            {col.type === 'select' && col.options ? (
                              <select
                                value={val || col.options[0]}
                                onChange={(e) =>
                                  handleCellChange(rowIdx, col.key, e.target.value)
                                }
                                className={`w-full rounded-lg px-2 py-1.5 text-xs font-medium border bg-white focus:outline-none focus:ring-2 ${
                                  cellErr
                                    ? 'border-rose-400 focus:ring-rose-400 bg-rose-50'
                                    : 'border-slate-200 focus:ring-amber-500'
                                }`}
                              >
                                {col.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={col.type === 'date' ? 'date' : 'text'}
                                value={val}
                                placeholder={col.placeholder || ''}
                                onChange={(e) =>
                                  handleCellChange(rowIdx, col.key, e.target.value)
                                }
                                className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono border bg-white focus:outline-none focus:ring-2 ${
                                  cellErr
                                    ? 'border-rose-400 focus:ring-rose-400 bg-rose-50 text-rose-900'
                                    : 'border-slate-200 focus:ring-amber-500 text-slate-800'
                                }`}
                              />
                            )}
                            {cellErr && (
                              <span className="block text-[10px] text-rose-600 font-medium mt-0.5 leading-tight px-1">
                                {cellErr}
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAddRow(rowIdx)}
                            title="Insert row below"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200/70 transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateRow(rowIdx)}
                            title="Duplicate row"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200/70 transition"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(rowIdx)}
                            title="Delete row"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Validation Summary Drawer when errors exist */}
        {validation.rowErrors.length > 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
            <div className="flex items-center gap-2 text-rose-900 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>
                {validation.rowErrors.length} Cell Issue(s) Detected — Fix highlighted cells directly in the table above
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] font-mono text-rose-800">
              {validation.rowErrors.slice(0, 12).map((err, i) => (
                <div key={i} className="truncate">
                  <span className="font-bold">Row {err.rowNumber}</span> [{err.field}]: {err.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
