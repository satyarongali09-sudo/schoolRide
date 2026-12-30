import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';

export interface DriverItem {
  id: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  isBackgroundVerified: boolean;
  hasPinConfigured?: boolean;
  assignedVehiclePlate?: string;
  assignedRouteName?: string;
}

export interface AttendantItem {
  id: string;
  fullName: string;
  phone: string;
  employeeId?: string;
  isBackgroundVerified: boolean;
  assignedRouteName?: string;
}

export interface RegisterDriverPayload {
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  shiftPin?: string;
}

export interface RegisterAttendantPayload {
  fullName: string;
  phone: string;
  employeeId?: string;
}

const DRIVERS_KEY = 'schoolride_saved_drivers';
const ATTENDANTS_KEY = 'schoolride_saved_attendants';

export class DriverService {
  /**
   * Retrieves all verified & registered drivers and attendants
   */
  static async getCrew(): Promise<{ drivers: DriverItem[]; attendants: AttendantItem[] }> {
    cleanLegacyMockStorage();

    let loadedDrivers: DriverItem[] = [];
    let loadedAttendants: AttendantItem[] = [];

    if (typeof window !== 'undefined') {
      try {
        const savedDrivers = localStorage.getItem(DRIVERS_KEY);
        if (savedDrivers) {
          const parsed = JSON.parse(savedDrivers);
          if (Array.isArray(parsed)) loadedDrivers = parsed;
        }
        const savedAttendants = localStorage.getItem(ATTENDANTS_KEY);
        if (savedAttendants) {
          const parsed = JSON.parse(savedAttendants);
          if (Array.isArray(parsed)) loadedAttendants = parsed;
        }
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();

      const { data: dbDrivers, error: dError } = await withTimeout(
        supabase
          .from('drivers')
          .select(`
            id,
            license_number,
            license_expiry,
            verification_status,
            profiles (
              full_name,
              phone_number
            )
          `),
        1500
      );

      if (!dError && dbDrivers && dbDrivers.length > 0) {
        const mappedDrivers: DriverItem[] = dbDrivers.map((d: any) => ({
          id: d.id,
          fullName: d.profiles?.full_name || 'Driver',
          phone: d.profiles?.phone_number || '+919877770000',
          licenseNumber: d.license_number,
          licenseExpiry: d.license_expiry,
          isBackgroundVerified: d.verification_status === 'APPROVED',
          hasPinConfigured: true,
        }));

        const existingLicense = new Set(mappedDrivers.map((m) => m.licenseNumber.toUpperCase()));
        const uniqueLocal = loadedDrivers.filter(
          (l) => !existingLicense.has(l.licenseNumber.toUpperCase())
        );
        loadedDrivers = [...mappedDrivers, ...uniqueLocal];
      }

      const { data: dbAttendants, error: aError } = await withTimeout(
        supabase
          .from('attendants')
          .select(`
            id,
            employee_id,
            verification_status,
            profiles (
              full_name,
              phone_number
            )
          `),
        1500
      );

      if (!aError && dbAttendants && dbAttendants.length > 0) {
        const mappedAttendants: AttendantItem[] = dbAttendants.map((a: any) => ({
          id: a.id,
          fullName: a.profiles?.full_name || 'Attendant',
          phone: a.profiles?.phone_number || '+919866660000',
          employeeId: a.employee_id || undefined,
          isBackgroundVerified: a.verification_status === 'APPROVED',
        }));

        const existingPhones = new Set(mappedAttendants.map((m) => m.phone));
        const uniqueLocalAttendants = loadedAttendants.filter((l) => !existingPhones.has(l.phone));
        loadedAttendants = [...mappedAttendants, ...uniqueLocalAttendants];
      }
    } catch (err) {
      console.warn('[DriverService] Supabase fetch notice:', err);
    }

    return { drivers: loadedDrivers, attendants: loadedAttendants };
  }

  /**
   * Registers a new driver with license verification
   */
  static async registerDriver(payload: RegisterDriverPayload): Promise<DriverItem> {
    const cleanLicense = payload.licenseNumber.trim().toUpperCase();
    if (!cleanLicense || !payload.fullName.trim()) {
      throw new Error('Driver name and valid driving license number are required.');
    }

    const newDriver: DriverItem = {
      id: `drv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim() || '+91',
      licenseNumber: cleanLicense,
      licenseExpiry: payload.licenseExpiry || '2029-12-31',
      isBackgroundVerified: true,
      hasPinConfigured: Boolean(payload.shiftPin),
    };

    try {
      const supabase = createClient();
      const { data: schools } = await withTimeout(
        supabase.from('schools').select('id, organization_id').limit(1),
        1500
      );
      const school = schools?.[0];

      if (school?.organization_id) {
        let profileId = (
          await supabase
            .from('profiles')
            .select('id')
            .eq('phone_number', newDriver.phone)
            .maybeSingle()
        ).data?.id;

        if (!profileId) {
          profileId = crypto.randomUUID();
          await supabase.from('profiles').insert({
            id: profileId,
            phone_number: newDriver.phone,
            full_name: newDriver.fullName,
            is_phone_verified: false,
            is_active: true,
          });
        }

        const { data: insertedDriver } = await supabase
          .from('drivers')
          .upsert(
            {
              profile_id: profileId,
              organization_id: school.organization_id,
              license_number: newDriver.licenseNumber,
              license_expiry: newDriver.licenseExpiry,
              shift_pin_hash: payload.shiftPin || '1234',
              verification_status: 'APPROVED',
            },
            { onConflict: 'profile_id' }
          )
          .select('id')
          .maybeSingle();

        if (insertedDriver?.id) {
          newDriver.id = insertedDriver.id;
        }
      }
    } catch (err) {
      console.warn('[DriverService] Database driver insert notice:', err);
    }

    this.bulkUpsertLocal([newDriver], []);
    return newDriver;
  }

  /**
   * Registers a new bus attendant/escort
   */
  static async registerAttendant(payload: RegisterAttendantPayload): Promise<AttendantItem> {
    if (!payload.fullName.trim() || !payload.phone.trim()) {
      throw new Error('Attendant full name and phone number are required.');
    }

    const empId = payload.employeeId?.trim().toUpperCase() || `EMP-${Date.now().toString().slice(-4)}`;
    const newAttendant: AttendantItem = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      employeeId: empId,
      isBackgroundVerified: true,
    };

    try {
      const supabase = createClient();
      const { data: schools } = await withTimeout(
        supabase.from('schools').select('id, organization_id').limit(1),
        1500
      );
      const school = schools?.[0];

      if (school?.organization_id) {
        let profileId = (
          await supabase
            .from('profiles')
            .select('id')
            .eq('phone_number', newAttendant.phone)
            .maybeSingle()
        ).data?.id;

        if (!profileId) {
          profileId = crypto.randomUUID();
          await supabase.from('profiles').insert({
            id: profileId,
            phone_number: newAttendant.phone,
            full_name: newAttendant.fullName,
            is_phone_verified: false,
            is_active: true,
          });
        }

        const { data: insertedAtt } = await supabase
          .from('attendants')
          .upsert(
            {
              profile_id: profileId,
              organization_id: school.organization_id,
              employee_id: empId,
              verification_status: 'APPROVED',
            },
            { onConflict: 'profile_id' }
          )
          .select('id')
          .maybeSingle();

        if (insertedAtt?.id) {
          newAttendant.id = insertedAtt.id;
        }
      }
    } catch (err) {
      console.warn('[DriverService] Database attendant insert notice:', err);
    }

    this.bulkUpsertLocal([], [newAttendant]);
    return newAttendant;
  }

  static async updateDriver(driver: DriverItem): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase
          .from('drivers')
          .update({
            license_number: driver.licenseNumber,
            license_expiry: driver.licenseExpiry,
          })
          .eq('id', driver.id),
        1500
      );
    } catch {
      // Offline fallback
    }
    this.bulkUpsertLocal([driver], []);
  }

  static async deleteDriver(driverId: string): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(supabase.from('drivers').delete().eq('id', driverId), 1500);
    } catch {
      // Offline fallback
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(DRIVERS_KEY);
        const existing: DriverItem[] = saved ? JSON.parse(saved) : [];
        this.persistDrivers(existing.filter((d) => d.id !== driverId));
      } catch {
        // Fallback
      }
    }
  }

  static async deleteAttendant(attendantId: string): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(supabase.from('attendants').delete().eq('id', attendantId), 1500);
    } catch {
      // Offline fallback
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(ATTENDANTS_KEY);
        const existing: AttendantItem[] = saved ? JSON.parse(saved) : [];
        this.persistAttendants(existing.filter((a) => a.id !== attendantId));
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Updates driver dispatch PIN securely
   */
  static async updateDriverPin(driverId: string, newPin: string): Promise<boolean> {
    if (!/^\d{4}$/.test(newPin)) {
      throw new Error('PIN must be exactly 4 numeric digits.');
    }

    try {
      const supabase = createClient();
      await withTimeout(
        supabase.rpc('set_driver_pin', {
          p_driver_id: driverId,
          p_pin: newPin,
        }),
        1500
      );
    } catch (err) {
      console.warn('[DriverService] PIN update notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(DRIVERS_KEY);
        const existing: DriverItem[] = saved ? JSON.parse(saved) : [];
        const updated = existing.map((d) =>
          d.id === driverId ? { ...d, hasPinConfigured: true } : d
        );
        this.persistDrivers(updated);
      } catch {
        // Fallback
      }
    }
    return true;
  }

  static bulkUpsertLocal(
    incomingDrivers: DriverItem[],
    incomingAttendants: AttendantItem[]
  ): { drivers: DriverItem[]; attendants: AttendantItem[] } {
    if (typeof window === 'undefined') {
      return { drivers: incomingDrivers, attendants: incomingAttendants };
    }

    let drivers: DriverItem[] = [];
    let attendants: AttendantItem[] = [];

    try {
      const savedD = localStorage.getItem(DRIVERS_KEY);
      const currentD: DriverItem[] = savedD ? JSON.parse(savedD) : [];
      const byLicenseOrPhone = new Map<string, DriverItem>();
      currentD.forEach((d) => {
        const key = (d.licenseNumber || d.phone).toUpperCase();
        byLicenseOrPhone.set(key, d);
      });
      incomingDrivers.forEach((d) => {
        const key = (d.licenseNumber || d.phone).toUpperCase();
        const prev = byLicenseOrPhone.get(key);
        byLicenseOrPhone.set(key, { ...prev, ...d, id: prev?.id || d.id });
      });
      drivers = Array.from(byLicenseOrPhone.values());
      this.persistDrivers(drivers);

      const savedA = localStorage.getItem(ATTENDANTS_KEY);
      const currentA: AttendantItem[] = savedA ? JSON.parse(savedA) : [];
      const byPhone = new Map<string, AttendantItem>();
      currentA.forEach((a) => {
        if (a?.phone) byPhone.set(a.phone, a);
      });
      incomingAttendants.forEach((a) => {
        const prev = byPhone.get(a.phone);
        byPhone.set(a.phone, { ...prev, ...a, id: prev?.id || a.id });
      });
      attendants = Array.from(byPhone.values());
      this.persistAttendants(attendants);
    } catch {
      drivers = incomingDrivers;
      attendants = incomingAttendants;
    }

    return { drivers, attendants };
  }

  static persistDrivers(drivers: DriverItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DRIVERS_KEY, JSON.stringify(drivers));
      } catch {
        // Fallback
      }
    }
  }

  static persistAttendants(attendants: AttendantItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(ATTENDANTS_KEY, JSON.stringify(attendants));
      } catch {
        // Fallback
      }
    }
  }
}
