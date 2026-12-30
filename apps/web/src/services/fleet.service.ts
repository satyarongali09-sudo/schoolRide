import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';
import type { VehicleType, DocumentType } from '@schoolride/types';

export interface VehicleDocument {
  id: string;
  documentType: DocumentType;
  documentNumber: string;
  expiryDate: string; // YYYY-MM-DD
  isExpired: boolean;
}

export interface VehicleItem {
  id: string;
  plateNumber: string;
  vehicleType: VehicleType;
  capacity: number;
  schoolName: string;
  isGrounded: boolean;
  groundingReason?: string;
  ownershipModel?: 'CAPTIVE' | 'LEASED' | 'CONTRACTOR';
  contractorName?: string;
  documents: VehicleDocument[];
}

export interface RegisterVehiclePayload {
  plateNumber: string;
  vehicleType: VehicleType;
  capacity: number;
  fcExpiry: string;
  insuranceExpiry: string;
  ownershipModel?: 'CAPTIVE' | 'LEASED' | 'CONTRACTOR';
}

const STORAGE_KEY = 'schoolride_saved_fleet';

export class FleetService {
  /**
   * Retrieves vehicle fleet with document compliance and automated grounding status
   */
  static async getFleet(): Promise<VehicleItem[]> {
    cleanLegacyMockStorage();
    let loaded: VehicleItem[] = [];

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            // Recompute expiry dynamically in case date crossed midnight
            loaded = parsed.map((v: VehicleItem) => {
              const docs = (v.documents || []).map((d) => ({
                ...d,
                isExpired: Boolean(d.expiryDate && new Date(d.expiryDate) < new Date()),
              }));
              const hasExpired = docs.some((d) => d.isExpired);
              return {
                ...v,
                documents: docs,
                isGrounded: hasExpired,
                groundingReason: hasExpired ? 'Document Expired (Compliance Grounding)' : undefined,
              };
            });
          }
        }
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();
      const { data, error } = await withTimeout(
        supabase
          .from('vehicles')
          .select(`
            id,
            plate_number,
            vehicle_type,
            passenger_capacity,
            status,
            ownership_model,
            schools (
              name
            ),
            vehicle_documents (
              id,
              document_type,
              document_number,
              expiry_date,
              verification_status
            )
          `)
          .order('plate_number', { ascending: true }),
        1500
      );

      if (!error && data && data.length > 0) {
        const dbVehicles: VehicleItem[] = data.map((v: any) => {
          const docs: VehicleDocument[] = (v.vehicle_documents || []).map((d: any) => {
            const isExpired = new Date(d.expiry_date) < new Date();
            return {
              id: d.id,
              documentType: d.document_type as DocumentType,
              documentNumber: d.document_number,
              expiryDate: d.expiry_date,
              isExpired,
            };
          });

          const hasExpiredDoc = docs.some((d) => d.isExpired);
          const isGrounded = v.status === 'GROUNDED' || hasExpiredDoc;

          return {
            id: v.id,
            plateNumber: v.plate_number,
            vehicleType: v.vehicle_type as VehicleType,
            capacity: v.passenger_capacity,
            schoolName: v.schools?.name || 'Your Institution',
            isGrounded,
            groundingReason: hasExpiredDoc
              ? 'Document Expired (Compliance Grounding)'
              : v.status === 'GROUNDED'
              ? 'Grounded by Safety Control'
              : undefined,
            ownershipModel: (v.ownership_model as any) || 'CAPTIVE',
            documents: docs,
          };
        });

        const existingPlates = new Set(dbVehicles.map((d) => d.plateNumber.toUpperCase()));
        const uniqueLocal = loaded.filter((l) => !existingPlates.has(l.plateNumber.toUpperCase()));
        loaded = [...dbVehicles, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[FleetService] Query notice:', err);
    }

    return loaded;
  }

  /**
   * Registers a new vehicle with initial fitness & insurance compliance records
   */
  static async registerVehicle(payload: RegisterVehiclePayload): Promise<VehicleItem> {
    const cleanPlate = payload.plateNumber.trim().toUpperCase().replace(/\s+/g, '-');
    if (!cleanPlate) {
      throw new Error('Vehicle registration plate is required.');
    }

    const now = new Date();
    const isFcExpired = new Date(payload.fcExpiry) < now;
    const isInsExpired = new Date(payload.insuranceExpiry) < now;
    const isGrounded = isFcExpired || isInsExpired;
    const orgName =
      typeof window !== 'undefined'
        ? localStorage.getItem('schoolride_org_name') || 'Your Institution'
        : 'Your Institution';

    const newVehicle: VehicleItem = {
      id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      plateNumber: cleanPlate,
      vehicleType: payload.vehicleType,
      capacity: payload.capacity || 30,
      schoolName: orgName,
      isGrounded,
      groundingReason: isGrounded ? 'Statutory Document Expired' : undefined,
      ownershipModel: payload.ownershipModel || 'CAPTIVE',
      documents: [
        {
          id: `d-${Date.now()}-1`,
          documentType: 'FITNESS_CERTIFICATE',
          documentNumber: `FC-${cleanPlate}`,
          expiryDate: payload.fcExpiry,
          isExpired: isFcExpired,
        },
        {
          id: `d-${Date.now()}-2`,
          documentType: 'INSURANCE',
          documentNumber: `INS-${cleanPlate}`,
          expiryDate: payload.insuranceExpiry,
          isExpired: isInsExpired,
        },
      ],
    };

    try {
      const supabase = createClient();
      const { data: schools } = await withTimeout(
        supabase.from('schools').select('id, organization_id').limit(1),
        1500
      );
      const school = schools?.[0];

      if (school) {
        const { data: insertedVeh } = await supabase
          .from('vehicles')
          .upsert(
            {
              organization_id: school.organization_id,
              school_id: school.id,
              plate_number: cleanPlate,
              vehicle_type: payload.vehicleType,
              passenger_capacity: payload.capacity,
              status: isGrounded ? 'GROUNDED' : 'ACTIVE',
              ownership_model: payload.ownershipModel || 'CAPTIVE',
            },
            { onConflict: 'plate_number' }
          )
          .select('id')
          .maybeSingle();

        if (insertedVeh?.id) {
          newVehicle.id = insertedVeh.id;
          await supabase.from('vehicle_documents').upsert(
            [
              {
                vehicle_id: insertedVeh.id,
                document_type: 'FITNESS_CERTIFICATE',
                document_number: `FC-${cleanPlate}`,
                expiry_date: payload.fcExpiry,
                document_url: 'https://docs.schoolride.in/fleet/fc',
                verification_status: isFcExpired ? 'EXPIRED' : 'VERIFIED',
              },
              {
                vehicle_id: insertedVeh.id,
                document_type: 'INSURANCE',
                document_number: `INS-${cleanPlate}`,
                expiry_date: payload.insuranceExpiry,
                document_url: 'https://docs.schoolride.in/fleet/insurance',
                verification_status: isInsExpired ? 'EXPIRED' : 'VERIFIED',
              },
            ],
            { onConflict: 'vehicle_id,document_type' }
          );
        }
      }
    } catch (err) {
      console.warn('[FleetService] Database registration notice:', err);
    }

    this.bulkUpsertLocal([newVehicle]);
    return newVehicle;
  }

  /**
   * Updates vehicle type, capacity, or ownership model
   */
  static async updateVehicle(vehicle: VehicleItem): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase
          .from('vehicles')
          .update({
            vehicle_type: vehicle.vehicleType,
            passenger_capacity: vehicle.capacity,
            ownership_model: vehicle.ownershipModel || 'CAPTIVE',
          })
          .eq('plate_number', vehicle.plateNumber),
        1500
      );
    } catch (err) {
      console.warn('[FleetService] Vehicle update notice:', err);
    }

    this.bulkUpsertLocal([vehicle]);
  }

  /**
   * Deletes a vehicle by registration plate
   */
  static async deleteVehicle(plateNumber: string): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase.from('vehicles').delete().eq('plate_number', plateNumber),
        1500
      );
    } catch (err) {
      console.warn('[FleetService] Vehicle delete notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const existing: VehicleItem[] = saved ? JSON.parse(saved) : [];
        const filtered = existing.filter(
          (v) => v.plateNumber.toUpperCase() !== plateNumber.toUpperCase()
        );
        this.persistFleet(filtered);
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Renews or adds a statutory document (FC, Insurance, PUC, Permit) and auto-updates grounding
   */
  static async renewDocument(
    plateNumber: string,
    documentType: DocumentType,
    newExpiryDate: string
  ): Promise<VehicleItem | null> {
    const isNowExpired = new Date(newExpiryDate) < new Date();

    try {
      const supabase = createClient();
      const { data: vehData } = await withTimeout(
        supabase.from('vehicles').select('id').eq('plate_number', plateNumber).maybeSingle(),
        1500
      );

      if (vehData?.id) {
        await supabase.from('vehicle_documents').upsert(
          {
            vehicle_id: vehData.id,
            document_type: documentType,
            document_number: `DOC-${plateNumber}-${Date.now().toString().slice(-4)}`,
            expiry_date: newExpiryDate,
            document_url: 'https://docs.schoolride.in/renewed',
            verification_status: isNowExpired ? 'EXPIRED' : 'VERIFIED',
          },
          { onConflict: 'vehicle_id,document_type' }
        );
      }
    } catch (err) {
      console.warn('[FleetService] Supabase document renewal notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const fleet = await this.getFleet();
        const updated = fleet.map((v) => {
          if (v.plateNumber.toUpperCase() !== plateNumber.toUpperCase()) return v;

          const hasDoc = v.documents.some((d) => d.documentType === documentType);
          const updatedDocs: VehicleDocument[] = hasDoc
            ? v.documents.map((d) =>
                d.documentType === documentType
                  ? { ...d, expiryDate: newExpiryDate, isExpired: isNowExpired }
                  : d
              )
            : [
                ...v.documents,
                {
                  id: `d-${Date.now()}`,
                  documentType,
                  documentNumber: `DOC-${plateNumber}-${Date.now().toString().slice(-4)}`,
                  expiryDate: newExpiryDate,
                  isExpired: isNowExpired,
                },
              ];

          const stillGrounded = updatedDocs.some((d) => d.isExpired);
          return {
            ...v,
            isGrounded: stillGrounded,
            groundingReason: stillGrounded ? 'Document Expired (Compliance Grounding)' : undefined,
            documents: updatedDocs,
          };
        });

        this.persistFleet(updated);

        // Sync ungrounded status back to Supabase vehicles table if now valid
        const target = updated.find((v) => v.plateNumber.toUpperCase() === plateNumber.toUpperCase());
        if (target && !target.isGrounded) {
          try {
            const supabase = createClient();
            await supabase
              .from('vehicles')
              .update({ status: 'ACTIVE' })
              .eq('plate_number', plateNumber);
          } catch {
            // Ignore
          }
        }

        return target || null;
      } catch {
        // Fallback
      }
    }

    return null;
  }

  /**
   * Deduplicated bulk local upsert by plateNumber
   */
  static bulkUpsertLocal(incoming: VehicleItem[]): VehicleItem[] {
    if (typeof window === 'undefined') return incoming;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const current: VehicleItem[] = saved ? JSON.parse(saved) : [];
      const byPlate = new Map<string, VehicleItem>();

      current.forEach((v) => {
        if (v?.plateNumber) byPlate.set(v.plateNumber.toUpperCase(), v);
      });
      incoming.forEach((v) => {
        const key = v.plateNumber.toUpperCase();
        const prev = byPlate.get(key);
        byPlate.set(key, { ...prev, ...v, id: prev?.id || v.id });
      });

      const merged = Array.from(byPlate.values());
      this.persistFleet(merged);
      return merged;
    } catch {
      return incoming;
    }
  }

  static persistFleet(fleet: VehicleItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fleet));
      } catch {
        // Fallback
      }
    }
  }
}
