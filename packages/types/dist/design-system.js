"use strict";
/**
 * SchoolRide Unified Design System, Brand & Interconnected App <-> Web Seed
 * Single Source of Truth shared between apps/mobile (React Native / Expo) and apps/web (Next.js).
 *
 * Changing colors, fonts, radii, or brand constants here automatically updates both the Android/iOS
 * mobile clients and the SchoolRide Web Control Centre.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCHOOLRIDE_DEMO_SEED = exports.SCHOOLRIDE_BRAND = exports.SCHOOLRIDE_THEME_PRESETS = exports.SCHOOLRIDE_RADII = exports.SCHOOLRIDE_LAYOUT = exports.SCHOOLRIDE_SPACING = exports.SCHOOLRIDE_TYPOGRAPHY = exports.SCHOOLRIDE_COLORS = void 0;
exports.buildSchoolRideCssVariables = buildSchoolRideCssVariables;
exports.SCHOOLRIDE_COLORS = {
    // Backgrounds — Warm Pastel School-Safety Palette
    background: '#FAF7F2', // Soft Warm Ivory
    surface: '#FFFFFF', // Pure Cloud White
    surfaceElevated: '#F4EFE6', // Pastel Sand / Cream
    surfaceHigh: '#EDE6DA', // Warm Sand Elevated
    surfaceHighlight: '#E7DFD2', // Soft Oat
    // Borders
    border: '#E5DDD0',
    borderFocus: '#D97706',
    borderSubtle: '#F0EAE0',
    outlineVariant: '#D5CBB9',
    // Brand & Accents
    primary: '#F6BD41', // Pastel School-Bus Sunflower
    primaryDark: '#D97706', // Warm Amber Focus
    primaryLight: '#B45309', // High-contrast Amber Ink for text/icons on light surfaces
    primarySoft: '#FEF6DC', // Pastel Buttercup fill
    primaryContainerInk: '#92400E', // On-Primary-Container
    // Status & Semantics
    success: '#2E9E76', // Calm Sage-Emerald
    successLight: '#15803D', // High-contrast Sage Ink on light surfaces
    successBackground: '#E3F7EE', // Pastel Mint tint
    onSafe: '#052D15',
    warning: '#E59A24',
    warningBackground: '#FEF3D6', // Pastel Peach-Butter tint
    danger: '#E05263', // Soft Coral-Rose
    dangerLight: '#BE123C', // High-contrast Coral Ink on light surfaces
    dangerBackground: '#FDE8EB', // Pastel Blush tint
    onError: '#3E0415',
    info: '#4B91D6', // Pastel Sky
    infoLight: '#1D64A8', // High-contrast Sky Ink on light surfaces
    infoBackground: '#E6F3FC', // Pastel Sky tint
    lavender: '#8B72CE', // Pastel Lavender
    lavenderBackground: '#F1ECFC', // Pastel Lavender tint
    lavenderInk: '#5B3FA6', // High-contrast Lavender Ink on light surfaces
    // Typography Neutrals (WCAG AA+ Compliant on light pastel surfaces)
    textPrimary: '#1F2937', // Deep Charcoal Slate
    textSecondary: '#526071', // Muted Slate
    textMuted: '#7B8794', // Soft Cool Stone
    textDisabled: '#CBD2D9',
    textInverse: '#1F2937', // High-contrast Ink on Pastel Sunflower primary buttons
    textOnSolid: '#FFFFFF', // White ink on solid saturated buttons/badges
    // Role Badges (Synced across Mobile App & Web Dashboard)
    roleDriver: '#F6BD41',
    roleAttendant: '#4B91D6',
    roleParent: '#2E9E76',
    roleAdmin: '#1F2937',
};
exports.SCHOOLRIDE_TYPOGRAPHY = {
    fontFamily: {
        webSans: 'Plus Jakarta Sans',
        webDisplay: 'Space Grotesk',
        webMono: 'JetBrains Mono',
        mobileSansIos: 'System',
        mobileSansAndroid: 'Roboto',
        mobileMonoIos: 'Menlo',
        mobileMonoAndroid: 'monospace',
    },
    fontSize: {
        caption: 11,
        bodySm: 13,
        body: 15,
        bodyLg: 17,
        titleSm: 18,
        title: 22,
        titleLg: 26,
        display: 32,
        huge: 40,
    },
    lineHeight: {
        caption: 14,
        bodySm: 18,
        body: 22,
        bodyLg: 24,
        titleSm: 24,
        title: 28,
        titleLg: 32,
        display: 38,
        huge: 48,
    },
    fontWeight: {
        normal: '400',
        medium: '500',
        semibold: '600',
        bold: '700',
        heavy: '800',
        black: '900',
    },
};
exports.SCHOOLRIDE_SPACING = {
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    huge: 48,
};
exports.SCHOOLRIDE_LAYOUT = {
    screenPadding: 16,
    cardPadding: 20,
    minTouchTarget: 48,
    inputHeight: 52,
    buttonHeight: 52,
    largeButtonHeight: 64,
};
exports.SCHOOLRIDE_RADII = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
};
exports.SCHOOLRIDE_THEME_PRESETS = {
    'pastel-sunflower': {
        id: 'pastel-sunflower',
        label: 'Warm Pastel School-Safety (App Synced)',
        description: 'Official mobile app ivory, pastel sand & sunflower palette.',
        overrides: {
            primary: exports.SCHOOLRIDE_COLORS.primary,
            primaryDark: exports.SCHOOLRIDE_COLORS.primaryDark,
            primarySoft: exports.SCHOOLRIDE_COLORS.primarySoft,
            background: exports.SCHOOLRIDE_COLORS.background,
            surface: exports.SCHOOLRIDE_COLORS.surface,
            surfaceElevated: exports.SCHOOLRIDE_COLORS.surfaceElevated,
            border: exports.SCHOOLRIDE_COLORS.border,
            textPrimary: exports.SCHOOLRIDE_COLORS.textPrimary,
            fontSans: exports.SCHOOLRIDE_TYPOGRAPHY.fontFamily.webSans,
            fontDisplay: exports.SCHOOLRIDE_TYPOGRAPHY.fontFamily.webDisplay,
            fontMono: exports.SCHOOLRIDE_TYPOGRAPHY.fontFamily.webMono,
        },
    },
    'sunlit-meadow': {
        id: 'sunlit-meadow',
        label: 'Sage Meadow Campus',
        description: 'Calm sage-emerald accent on soft warm ivory surfaces.',
        overrides: {
            primary: '#2E9E76',
            primaryDark: '#15803D',
            primarySoft: '#E3F7EE',
            background: '#F7FAF8',
            surface: '#FFFFFF',
            surfaceElevated: '#ECF5F0',
            border: '#D5E7DD',
            textPrimary: '#1F2937',
        },
    },
    'calm-sky': {
        id: 'calm-sky',
        label: 'Skyline Transit Blue',
        description: 'High-contrast pastel sky blue for multi-campus fleets.',
        overrides: {
            primary: '#4B91D6',
            primaryDark: '#1D64A8',
            primarySoft: '#E6F3FC',
            background: '#F6FAFD',
            surface: '#FFFFFF',
            surfaceElevated: '#EAF2FA',
            border: '#D6E4F2',
            textPrimary: '#1F2937',
        },
    },
};
function buildSchoolRideCssVariables(overrides = {}) {
    const c = exports.SCHOOLRIDE_COLORS;
    const t = exports.SCHOOLRIDE_TYPOGRAPHY;
    const r = exports.SCHOOLRIDE_RADII;
    return {
        '--sr-bg': overrides.background || c.background,
        '--sr-surface': overrides.surface || c.surface,
        '--sr-surface-elevated': overrides.surfaceElevated || c.surfaceElevated,
        '--sr-surface-high': c.surfaceHigh,
        '--sr-surface-highlight': c.surfaceHighlight,
        '--sr-border': overrides.border || c.border,
        '--sr-border-focus': c.borderFocus,
        '--sr-border-subtle': c.borderSubtle,
        '--sr-primary': overrides.primary || c.primary,
        '--sr-primary-dark': overrides.primaryDark || c.primaryDark,
        '--sr-primary-light': c.primaryLight,
        '--sr-primary-soft': overrides.primarySoft || c.primarySoft,
        '--sr-primary-ink': c.primaryContainerInk,
        '--sr-success': c.success,
        '--sr-success-light': c.successLight,
        '--sr-success-bg': c.successBackground,
        '--sr-warning': c.warning,
        '--sr-warning-bg': c.warningBackground,
        '--sr-danger': c.danger,
        '--sr-danger-light': c.dangerLight,
        '--sr-danger-bg': c.dangerBackground,
        '--sr-info': c.info,
        '--sr-info-light': c.infoLight,
        '--sr-info-bg': c.infoBackground,
        '--sr-lavender': c.lavender,
        '--sr-lavender-bg': c.lavenderBackground,
        '--sr-lavender-ink': c.lavenderInk,
        '--sr-text-primary': overrides.textPrimary || c.textPrimary,
        '--sr-text-secondary': c.textSecondary,
        '--sr-text-muted': c.textMuted,
        '--sr-text-inverse': c.textInverse,
        '--sr-text-on-solid': c.textOnSolid,
        '--sr-role-driver': c.roleDriver,
        '--sr-role-attendant': c.roleAttendant,
        '--sr-role-parent': c.roleParent,
        '--sr-role-admin': c.roleAdmin,
        '--sr-font-sans': overrides.fontSans || t.fontFamily.webSans,
        '--sr-font-display': overrides.fontDisplay || t.fontFamily.webDisplay,
        '--sr-font-mono': overrides.fontMono || t.fontFamily.webMono,
        '--sr-radius-sm': `${r.sm}px`,
        '--sr-radius-md': `${r.md}px`,
        '--sr-radius-lg': `${r.lg}px`,
        '--sr-radius-xl': `${r.xl}px`,
    };
}
exports.SCHOOLRIDE_BRAND = {
    name: 'SCHOOLRIDE',
    displayName: 'SchoolRide',
    shortName: 'SR',
    tagline: 'Every Route. Every Fleet. Every Child. Safely Home.',
    headline: 'Unified School Transportation Management & Child Safety Platform',
    legalEntity: 'SchoolRide Mobility Technologies Pvt. Ltd.',
    supportEmail: 'support@schoolride.in',
    contactPhone: '+91 (080) 4567-8900',
    address: 'Outer Ring Road, Bengaluru, Karnataka 560103, India',
    logoBadge: 'School Safety Suite',
    portalTitle: 'SchoolRide Control Centre',
    androidPackage: 'in.schoolride.app',
    supportedLanguages: [
        { code: 'en', label: 'English' },
        { code: 'hi', label: 'हिन्दी (Hindi)' },
        { code: 'te', label: 'తెలుగు (Telugu)' },
    ],
    demoCredentials: [
        {
            role: 'DRIVER',
            title: 'Driver Cabin',
            email: 'driver@schoolride.in',
            phone: '+919877770001',
            shiftPin: '1234',
            assignment: 'Bus TS09UA0001 • Route 101',
        },
        {
            role: 'ATTENDANT',
            title: 'Attendant Terminal',
            email: 'attendant@schoolride.in',
            phone: '+919877770002',
            shiftPin: '2468',
            assignment: 'Route 101 Manifest',
        },
        {
            role: 'PARENT',
            title: 'Parent Portal',
            email: 'parent@schoolride.in',
            phone: '+919876543210',
            shiftPin: '—',
            assignment: 'Aarav & Ananya Sharma • Claim SRT-103-VIHAAN',
        },
    ],
};
/**
 * Canonical Demo Dataset synchronized between apps/mobile/src/services/demo-bus.service.ts
 * and apps/web/src/app/institution/(portal)/data-center/page.tsx
 */
exports.SCHOOLRIDE_DEMO_SEED = {
    campusName: 'DPS Madhapur Demo Campus',
    students: [
        {
            admission_number: 'DPS-2024-0101',
            first_name: 'Aarav',
            last_name: 'Sharma',
            grade: '4',
            section: 'A',
            guardian_name: 'Sunita Sharma',
            guardian_phone: '+919876543210',
            registration_token: 'SRT-101-AARAV',
        },
        {
            admission_number: 'DPS-2024-0102',
            first_name: 'Ananya',
            last_name: 'Sharma',
            grade: '2',
            section: 'B',
            guardian_name: 'Sunita Sharma',
            guardian_phone: '+919876543210',
            registration_token: 'SRT-102-ANANYA',
        },
        {
            admission_number: 'DPS-2024-0103',
            first_name: 'Vihaan',
            last_name: 'Reddy',
            grade: '5',
            section: 'A',
            guardian_name: 'Anil Reddy',
            guardian_phone: '+919876543222',
            registration_token: 'SRT-103-VIHAAN',
        },
    ],
    fleet: [
        {
            plate_number: 'TS-09-UA-0001',
            vehicle_type: 'BUS',
            passenger_capacity: '42',
            fc_expiry_date: '2027-08-15',
            insurance_expiry_date: '2027-10-20',
            ownership_model: 'CAPTIVE',
        },
        {
            plate_number: 'TS-09-UB-1202',
            vehicle_type: 'MINIBUS',
            passenger_capacity: '24',
            fc_expiry_date: '2027-06-30',
            insurance_expiry_date: '2027-09-10',
            ownership_model: 'CAPTIVE',
        },
    ],
    drivers: [
        {
            full_name: 'Ramesh Kumar',
            phone_number: '+919877770001',
            role: 'DRIVER',
            license_number: 'TS-0920150041221',
            license_expiry: '2029-12-31',
            employee_id: '',
            default_shift_pin: '1234',
        },
        {
            full_name: 'Lakshmi Devi',
            phone_number: '+919877770002',
            role: 'ATTENDANT',
            license_number: '',
            license_expiry: '',
            employee_id: 'ATT-2026-01',
            default_shift_pin: '2468',
        },
    ],
    routes: [
        {
            route_code: 'RT-101',
            route_name: 'Route 101 - Jubilee Hills Morning',
            session_type: 'MORNING',
            stop_sequence: '1',
            stop_name: 'Road No. 10 Junction',
            scheduled_pickup_time: '07:15',
            latitude: '17.4294',
            longitude: '78.4126',
            geofence_radius_meters: '80',
        },
        {
            route_code: 'RT-101',
            route_name: 'Route 101 - Jubilee Hills Morning',
            session_type: 'MORNING',
            stop_sequence: '2',
            stop_name: 'Journalist Colony Gate',
            scheduled_pickup_time: '07:25',
            latitude: '17.4352',
            longitude: '78.4048',
            geofence_radius_meters: '80',
        },
        {
            route_code: 'RT-101',
            route_name: 'Route 101 - Jubilee Hills Morning',
            session_type: 'MORNING',
            stop_sequence: '3',
            stop_name: 'Road No. 36 Circle',
            scheduled_pickup_time: '07:38',
            latitude: '17.4418',
            longitude: '78.3965',
            geofence_radius_meters: '80',
        },
        {
            route_code: 'RT-101',
            route_name: 'Route 101 - Jubilee Hills Morning',
            session_type: 'MORNING',
            stop_sequence: '4',
            stop_name: 'DPS Madhapur Campus Gate 2',
            scheduled_pickup_time: '07:55',
            latitude: '17.4485',
            longitude: '78.3908',
            geofence_radius_meters: '150',
        },
    ],
    assignments: [
        {
            admission_number: 'DPS-2024-0101',
            morning_route_name: 'Route 101 - Jubilee Hills Morning',
            morning_stop_name: 'Road No. 10 Junction',
            afternoon_route_name: '',
            afternoon_stop_name: '',
        },
        {
            admission_number: 'DPS-2024-0102',
            morning_route_name: 'Route 101 - Jubilee Hills Morning',
            morning_stop_name: 'Journalist Colony Gate',
            afternoon_route_name: '',
            afternoon_stop_name: '',
        },
        {
            admission_number: 'DPS-2024-0103',
            morning_route_name: 'Route 101 - Jubilee Hills Morning',
            morning_stop_name: 'Road No. 36 Circle',
            afternoon_route_name: '',
            afternoon_stop_name: '',
        },
    ],
    custody: [
        {
            admission_number: 'DPS-2024-0101',
            recipient_name: 'Kavita Verma',
            recipient_phone: '+919876543299',
            relationship: 'NEIGHBOR',
            handover_pin: '7829',
            authorized_date: '2026-12-13',
        },
        {
            admission_number: 'DPS-2024-0103',
            recipient_name: 'Raghav Reddy',
            recipient_phone: '+919876543288',
            relationship: 'GRANDPARENT',
            handover_pin: '4512',
            authorized_date: '2026-12-13',
        },
    ],
};
