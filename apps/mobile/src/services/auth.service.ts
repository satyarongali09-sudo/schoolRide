/**
 * SchoolRide Mobile Authentication Service
 * Supports:
 * 1. Phone + SMS OTP (Supabase Auth + Free In-App Demo SMS OTP fallback when cloud SMS is paused/offline)
 * 2. Email + Password (Zero-cost Supabase Auth)
 * 3. Shared-Device 4-Digit Driver Shift PIN (via secure server RPC `verify_driver_shift_pin`)
 * Zero client-side role forgery: all roles resolve authoritatively via RoleResolutionService.
 */

import { supabase } from './supabase';
import { roleResolutionService } from './role-resolution.service';
import { notificationService } from './notification.service';
import { APP_CONFIG } from '../constants/config';
import { formatIndianPhoneNumber } from '../utilities/formatters';
import type { AuthoritativeMembership, MobileRole, MobileSession } from '../types';
import type { Session, User } from '@supabase/supabase-js';

export type OtpDeliveryChannel =
  | 'FREE_SMS_TEXTBELT'
  | 'EXPO_PUSH_NOTIFICATION'
  | 'ANDROID_NOTIFICATION'
  | 'EMAIL_OTP'
  | 'DEMO_FALLBACK';

export interface OtpRequestResult {
  success: boolean;
  message: string;
  demoOtpCode?: string;
  isDemoOtp?: boolean;
  deliveryChannel?: OtpDeliveryChannel;
  accountExists?: boolean;
  roleHint?: MobileRole | 'NEW_PARENT';
  otpPreviewForDevice?: string;
}

export function buildOtpAuthEndpoint(supabaseUrl: string = APP_CONFIG.SUPABASE_URL): string {
  return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/otp-auth`;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  session?: Session | null;
  user?: User | null;
  membership?: AuthoritativeMembership | null;
  isDemoFallback?: boolean;
  demoRole?: MobileRole;
}

interface PendingDemoOtp {
  code: string;
  expiresAtMs: number;
}

const DEMO_OTP_TTL_MS = 5 * 60 * 1000;

/**
 * Resolves a demo role strictly by well-known demo phone number suffix.
 * Any ordinary mobile number defaults safely to PARENT (never grants Driver/Attendant implicitly).
 */
export function resolveDemoOtpRole(formattedPhone: string): MobileRole {
  if (formattedPhone.endsWith('9876543201') || formattedPhone.endsWith('9877770001')) {
    return 'DRIVER';
  }
  if (formattedPhone.endsWith('9876543202') || formattedPhone.endsWith('9877770002')) {
    return 'ATTENDANT';
  }
  return 'PARENT';
}

export function generateSixDigitOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export class AuthService {
  private currentMobileSession: MobileSession | null = null;
  private pendingDemoOtps = new Map<string, PendingDemoOtp>();

  public issueDemoOtp(formattedPhone: string): string {
    const code = generateSixDigitOtp();
    this.pendingDemoOtps.set(formattedPhone, {
      code,
      expiresAtMs: Date.now() + DEMO_OTP_TTL_MS,
    });
    return code;
  }

  public verifyDemoOtpCode(
    formattedPhone: string,
    token: string
  ): { valid: boolean; role?: MobileRole; reason?: string } {
    const record = this.pendingDemoOtps.get(formattedPhone);
    if (!record) {
      return { valid: false, reason: 'No active OTP found for this phone number.' };
    }
    if (Date.now() > record.expiresAtMs) {
      this.pendingDemoOtps.delete(formattedPhone);
      return { valid: false, reason: 'OTP expired. Request a new code.' };
    }
    if (record.code !== token.trim()) {
      return { valid: false, reason: 'Incorrect 6-digit verification code.' };
    }
    this.pendingDemoOtps.delete(formattedPhone);
    return { valid: true, role: resolveDemoOtpRole(formattedPhone) };
  }

  private async activateDemoOtpFallback(formattedPhone: string): Promise<OtpRequestResult> {
    const isDevRuntime = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
    if (!isDevRuntime) {
      return {
        success: false,
        message: 'SMS OTP service is temporarily unavailable. Please sign in with Email & Password.',
      };
    }

    const code = this.issueDemoOtp(formattedPhone);
    try {
      await notificationService.sendLocalNotification(
        'SchoolRide Verification Code',
        `Your 6-digit SchoolRide OTP is ${code} (valid 5 min).`,
        'TRANSIT'
      );
    } catch {
      // Headless / Node environments skip native notification scheduling
    }

    return {
      success: true,
      demoOtpCode: code,
      isDemoOtp: true,
      deliveryChannel: 'DEMO_FALLBACK',
      message: `Offline Demo SMS active. Use code ${code}.`,
    };
  }

  public async requestOtp(
    phoneNumber: string,
    options?: { tryFreeSms?: boolean; forceDemoFallback?: boolean }
  ): Promise<OtpRequestResult> {
    const phoneCheck = formatIndianPhoneNumber(phoneNumber);
    if (!phoneCheck.valid) {
      return {
        success: false,
        message: phoneCheck.error || 'Invalid Indian phone number. Expected +91XXXXXXXXXX',
      };
    }

    const canUseLiveRpc =
      !options?.forceDemoFallback &&
      typeof (supabase as any)?.rpc === 'function';

    if (canUseLiveRpc) {
      try {
        const { data: rpcData, error: rpcErr } = await supabase.rpc('request_phone_otp', {
          p_phone: phoneCheck.formatted,
        });

        if (!rpcErr && rpcData) {
          if (!rpcData.success) {
            return {
              success: false,
              message: String(rpcData.message || 'Unable to generate verification code.'),
            };
          }

          // SECURITY (SEC-001/SEC-004): Never trust client-returned OTP codes, never POST
          // OTPs to third-party SMS/push APIs from mobile clients.
          const deliveryChannel: OtpDeliveryChannel = 'ANDROID_NOTIFICATION';

          return {
            success: true,
            isDemoOtp: false,
            deliveryChannel,
            message: String(
              rpcData.message || 'If eligible, a 6-digit verification code has been dispatched.'
            ),
          };
        }
      } catch {
        // Network offline or RPC unreachable; continue to fallback below
      }
    }

    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: phoneCheck.formatted,
      });

      if (error) {
        return this.activateDemoOtpFallback(phoneCheck.formatted);
      }

      return {
        success: true,
        isDemoOtp: false,
        deliveryChannel: 'FREE_SMS_TEXTBELT',
        message: `OTP sent to ${phoneCheck.formatted}. Enter 6-digit code below.`,
      };
    } catch {
      return this.activateDemoOtpFallback(phoneCheck.formatted);
    }
  }

  public async verifyOtp(
    phoneNumber: string,
    token: string,
    fullName?: string
  ): Promise<AuthResponse> {
    const phoneCheck = formatIndianPhoneNumber(phoneNumber);
    if (!phoneCheck.valid) {
      return {
        success: false,
        message: phoneCheck.error || 'Invalid phone format',
      };
    }

    const trimmedToken = token.trim();
    if (!/^\d{6}$/.test(trimmedToken)) {
      return {
        success: false,
        message: 'Passcode must be exactly 6 digits',
      };
    }

    // Check In-App Free Demo OTP store first if issued for this phone
    if (this.pendingDemoOtps.has(phoneCheck.formatted)) {
      const check = this.verifyDemoOtpCode(phoneCheck.formatted, trimmedToken);
      if (!check.valid) {
        return {
          success: false,
          message: check.reason || 'Invalid or expired demo OTP.',
        };
      }
      return {
        success: true,
        isDemoFallback: true,
        demoRole: check.role || 'PARENT',
        message: 'Verified via Offline Demo SMS Passcode',
      };
    }

    const canUseLiveRpc =
      typeof (supabase as any)?.rpc === 'function' &&
      typeof (supabase as any)?.auth?.signInWithPassword === 'function';

    if (canUseLiveRpc) {
      try {
        const { data: verifyData, error: verifyErr } = await supabase.rpc('verify_phone_otp', {
          p_phone: phoneCheck.formatted,
          p_otp: trimmedToken,
          p_full_name: fullName && fullName.trim().length >= 2 ? fullName.trim() : null,
        });

        if (!verifyErr && verifyData) {
          if (!verifyData.success || !verifyData.email || !verifyData.session_secret) {
            return {
              success: false,
              message: String(verifyData.message || 'Invalid or expired verification code.'),
            };
          }

          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email: String(verifyData.email),
            password: String(verifyData.session_secret),
          });

          if (signInErr || !signInData.user) {
            return {
              success: false,
              message: signInErr?.message || 'Unable to mint verified authentication session.',
            };
          }

          // Immediately restore prior password hash or rotate ephemeral secret
          if (verifyData.challenge_id) {
            Promise.resolve(
              supabase.rpc('complete_phone_otp_exchange', {
                p_challenge_id: String(verifyData.challenge_id),
              })
            ).catch(() => {});
          }

          const membership = await roleResolutionService.resolveUserMembership(signInData.user.id);
          this.hydrateMobileSession(
            membership,
            signInData.session?.access_token || '',
            phoneCheck.formatted
          );

          return {
            success: true,
            session: signInData.session,
            user: signInData.user,
            membership,
            message: 'Phone OTP verified and synced with database.',
          };
        }
      } catch {
        // Network error; fall back to standard Supabase verifyOtp if available
      }
    }

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        phone: phoneCheck.formatted,
        token: trimmedToken,
        type: 'sms',
      });

      if (error || !data.user) {
        return {
          success: false,
          message: error?.message || 'Invalid or expired OTP passcode.',
        };
      }

      const membership = await roleResolutionService.resolveUserMembership(data.user.id);
      this.hydrateMobileSession(membership, data.session?.access_token || '', phoneCheck.formatted);

      return {
        success: true,
        session: data.session,
        user: data.user,
        membership,
        message: 'Authentication successful',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Verification failed. Please check network connection.',
      };
    }
  }

  public async requestEmailOtp(email: string): Promise<OtpRequestResult> {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, message: 'Enter a valid email address.' };
    }

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: { shouldCreateUser: true },
      });
      if (error) {
        return { success: false, message: error.message || 'Unable to send email OTP.' };
      }
      return {
        success: true,
        isDemoOtp: false,
        deliveryChannel: 'EMAIL_OTP',
        message: `Verification code sent to ${trimmedEmail}. Check your inbox.`,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Network error while requesting Email OTP.',
      };
    }
  }

  public async verifyEmailOtp(email: string, token: string): Promise<AuthResponse> {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedToken = token.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, message: 'Enter a valid email address.' };
    }
    if (!/^\d{6,8}$/.test(trimmedToken)) {
      return { success: false, message: 'Enter the numeric verification code from your email.' };
    }

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: trimmedToken,
        type: 'email',
      });

      if (error || !data.user) {
        return { success: false, message: error?.message || 'Invalid or expired email verification code.' };
      }

      const membership = await roleResolutionService.resolveUserMembership(data.user.id);
      this.hydrateMobileSession(membership, data.session?.access_token || '', membership.phoneNumber);

      return {
        success: true,
        session: data.session,
        user: data.user,
        membership,
        message: 'Signed in via Email OTP',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Email verification failed.',
      };
    }
  }

  public async loginWithEmail(email: string, password: string): Promise<AuthResponse> {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, message: 'Enter a valid email address.' };
    }
    if (!password || password.length < 6) {
      return { success: false, message: 'Enter your password (at least 6 characters).' };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error || !data.user) {
        return {
          success: false,
          message: error?.message || 'Invalid email or password.',
        };
      }

      const membership = await roleResolutionService.resolveUserMembership(data.user.id);
      this.hydrateMobileSession(membership, data.session?.access_token || '', membership.phoneNumber);

      return {
        success: true,
        session: data.session,
        user: data.user,
        membership,
        message: 'Signed in successfully',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Unable to connect to authentication server.',
      };
    }
  }

  /**
   * Sends a password reset email link using Supabase Auth (`schoolride://auth/reset`).
   * Always returns a neutral success message to avoid account enumeration.
   */
  public async requestPasswordReset(email: string): Promise<OtpRequestResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return {
        success: false,
        message: 'Enter a valid email address to receive a password reset link.',
      };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: 'schoolride://auth/reset',
      });
      if (error && error.status === 429) {
        return {
          success: false,
          message: 'Too many reset requests. Please wait a minute and try again.',
        };
      }
      return {
        success: true,
        message: 'If an account matches that email, a password reset link has been sent.',
      };
    } catch {
      return {
        success: false,
        message: 'Unable to send password reset email while offline. Check your connection.',
      };
    }
  }

  /**
   * Verifies daily 4-digit Shift PIN using server-side RPC `verify_driver_shift_pin`
   * with 5-attempt lockout enforcement.
   */
  public async verifyShiftPin(phoneNumber: string, pin: string): Promise<AuthResponse> {
    const phoneCheck = formatIndianPhoneNumber(phoneNumber);
    if (!phoneCheck.valid) {
      return { success: false, message: 'Invalid phone format' };
    }

    const trimmedPin = pin.trim();
    if (!/^\d{4}$/.test(trimmedPin)) {
      return { success: false, message: 'Shift PIN must be exactly 4 digits' };
    }

    // Verify an active Supabase JWT session exists for RLS-protected driver operations.
    // Shift PIN is a shared-device quick-unlock factor, NOT a standalone JWT minting mechanism.
    let existingSession: Session | null = null;
    try {
      const { data: sessData } = await supabase.auth.getSession();
      existingSession = sessData?.session ?? null;
    } catch {
      existingSession = null;
    }

    if (!existingSession?.user) {
      return {
        success: false,
        message: 'Sign in with Driver Email & Password first to enable Shift PIN unlock on this device.',
      };
    }

    try {
      const { data, error } = await supabase.rpc('verify_driver_shift_pin', {
        p_phone: phoneCheck.formatted,
        p_pin: trimmedPin,
      });

      if (error) {
        return {
          success: false,
          message: error.message || 'Shift PIN service unavailable.',
        };
      }

      if (!data?.success || !data?.profile_id) {
        return {
          success: false,
          message: data?.message || 'Incorrect 4-digit Shift PIN.',
        };
      }

      if (data.profile_id !== existingSession.user.id) {
        return {
          success: false,
          message: 'Shift PIN does not match the currently signed-in driver account.',
        };
      }

      const membership = await roleResolutionService.resolveUserMembership(existingSession.user.id);
      this.hydrateMobileSession(membership, existingSession.access_token, phoneCheck.formatted);

      return {
        success: true,
        session: existingSession,
        user: existingSession.user,
        membership,
        message: 'Shift PIN verified',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Shift PIN verification network error',
      };
    }
  }

  private hydrateMobileSession(
    membership: AuthoritativeMembership,
    token: string,
    fallbackPhone: string
  ): void {
    this.currentMobileSession = {
      driverId: membership.driver?.id || membership.profileId,
      name: membership.fullName || 'SchoolRide User',
      phone: membership.phoneNumber || fallbackPhone,
      role: membership.activeRole || 'DRIVER',
      isVerified: membership.membershipStatus === 'APPROVED',
      assignedVehicleId: '',
      assignedVehicleNumber: 'TS09UA0001',
      assignedRouteId: '',
      assignedRouteName: 'Assigned Route',
      token,
      shiftPinConfigured: true,
    };
  }

  public setMobileSession(session: MobileSession | null): void {
    this.currentMobileSession = session;
  }

  public getMobileSession(): MobileSession | null {
    return this.currentMobileSession;
  }

  public async getSession(): Promise<Session | null> {
    try {
      const { data } = await supabase.auth.getSession();
      return data.session;
    } catch {
      return null;
    }
  }

  public async logout(): Promise<void> {
    this.currentMobileSession = null;
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('[AuthService] Sign out error:', err);
    }
  }
}

export const authService = new AuthService();
