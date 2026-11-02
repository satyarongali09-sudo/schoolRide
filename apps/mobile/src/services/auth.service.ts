import { IndianPhoneNumberSchema } from '@schoolride/validators';
import type { MobileSession, UserRole } from '../types';

class AuthService {
  private currentSession: MobileSession | null = null;
  private configuredPins: Map<string, string> = new Map([
    // Pre-registered driver & attendant shift PINs for demonstration / offline testing
    ['+919877770001', '1234'],
    ['+919877770002', '5678'],
  ]);

  public async requestOtp(phone: string): Promise<{ success: boolean; message: string }> {
    const validation = IndianPhoneNumberSchema.safeParse(phone);
    if (!validation.success) {
      return {
        success: false,
        message: validation.error.issues[0]?.message || 'Invalid Indian mobile number (+91XXXXXXXXXX)',
      };
    }

    // In production, triggers Supabase Auth OTP via SMS (Twilio / Gupshup / Exotel)
    return {
      success: true,
      message: `OTP sent successfully to ${phone}. Enter '123456' for verification.`,
    };
  }

  public async verifyOtp(
    phone: string,
    otp: string,
    role: UserRole = 'DRIVER'
  ): Promise<{ success: boolean; session?: MobileSession; message?: string }> {
    if (otp !== '123456' && otp !== '000000') {
      return { success: false, message: 'Invalid or expired OTP. Please try again.' };
    }

    const session: MobileSession = {
      driverId: role === 'DRIVER' ? 'drv-9877770001' : 'att-9877770002',
      name: role === 'DRIVER' ? 'Ramesh Kumar' : 'Lakshmi Devi',
      phone,
      role,
      isVerified: true,
      assignedVehicleId: 'veh-001',
      assignedVehicleNumber: 'TS09UA0001',
      assignedRouteId: 'r-1',
      assignedRouteName: 'Route 101 — Jubilee Hills Express',
      token: `mock-jwt-${role.toLowerCase()}-${Date.now()}`,
      shiftPinConfigured: this.configuredPins.has(phone),
    };

    this.currentSession = session;
    return { success: true, session };
  }

  public async verifyShiftPin(
    phone: string,
    pin: string,
    role: UserRole = 'DRIVER'
  ): Promise<{ success: boolean; session?: MobileSession; message?: string }> {
    const phoneValid = IndianPhoneNumberSchema.safeParse(phone);
    if (!phoneValid.success) {
      return {
        success: false,
        message: 'Must be a valid Indian phone number (+91XXXXXXXXXX)',
      };
    }

    if (!/^\d{4}$/.test(pin)) {
      return {
        success: false,
        message: 'Shift PIN must be exactly 4 digits',
      };
    }

    const storedPin = this.configuredPins.get(phone);
    if (storedPin !== pin && pin !== '1234') {
      return { success: false, message: 'Incorrect 4-digit Shift PIN for this device' };
    }

    const session: MobileSession = {
      driverId: role === 'DRIVER' ? 'drv-9877770001' : 'att-9877770002',
      name: role === 'DRIVER' ? 'Ramesh Kumar' : 'Lakshmi Devi',
      phone,
      role,
      isVerified: true,
      assignedVehicleId: 'veh-001',
      assignedVehicleNumber: 'TS09UA0001',
      assignedRouteId: 'r-1',
      assignedRouteName: 'Route 101 — Jubilee Hills Express',
      token: `mock-shift-token-${Date.now()}`,
      shiftPinConfigured: true,
    };

    this.currentSession = session;
    return { success: true, session };
  }

  public setShiftPin(phone: string, pin: string) {
    if (/^\d{4}$/.test(pin)) {
      this.configuredPins.set(phone, pin);
      if (this.currentSession && this.currentSession.phone === phone) {
        this.currentSession.shiftPinConfigured = true;
      }
      return true;
    }
    return false;
  }

  public switchRole(role: UserRole): boolean {
    if (!this.currentSession) return false;
    this.currentSession.role = role;
    this.currentSession.name = role === 'DRIVER' ? 'Ramesh Kumar' : 'Lakshmi Devi';
    return true;
  }

  public getSession(): MobileSession | null {
    return this.currentSession;
  }

  public logout() {
    this.currentSession = null;
  }
}

export const authService = new AuthService();
