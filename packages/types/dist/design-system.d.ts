/**
 * SchoolRide Unified Design System, Brand & Interconnected App <-> Web Seed
 * Single Source of Truth shared between apps/mobile (React Native / Expo) and apps/web (Next.js).
 *
 * Changing colors, fonts, radii, or brand constants here automatically updates both the Android/iOS
 * mobile clients and the SchoolRide Web Control Centre.
 */
export declare const SCHOOLRIDE_COLORS: {
    readonly background: "#FAF7F2";
    readonly surface: "#FFFFFF";
    readonly surfaceElevated: "#F4EFE6";
    readonly surfaceHigh: "#EDE6DA";
    readonly surfaceHighlight: "#E7DFD2";
    readonly border: "#E5DDD0";
    readonly borderFocus: "#D97706";
    readonly borderSubtle: "#F0EAE0";
    readonly outlineVariant: "#D5CBB9";
    readonly primary: "#F6BD41";
    readonly primaryDark: "#D97706";
    readonly primaryLight: "#B45309";
    readonly primarySoft: "#FEF6DC";
    readonly primaryContainerInk: "#92400E";
    readonly success: "#2E9E76";
    readonly successLight: "#15803D";
    readonly successBackground: "#E3F7EE";
    readonly onSafe: "#052D15";
    readonly warning: "#E59A24";
    readonly warningBackground: "#FEF3D6";
    readonly danger: "#E05263";
    readonly dangerLight: "#BE123C";
    readonly dangerBackground: "#FDE8EB";
    readonly onError: "#3E0415";
    readonly info: "#4B91D6";
    readonly infoLight: "#1D64A8";
    readonly infoBackground: "#E6F3FC";
    readonly lavender: "#8B72CE";
    readonly lavenderBackground: "#F1ECFC";
    readonly lavenderInk: "#5B3FA6";
    readonly textPrimary: "#1F2937";
    readonly textSecondary: "#526071";
    readonly textMuted: "#7B8794";
    readonly textDisabled: "#CBD2D9";
    readonly textInverse: "#1F2937";
    readonly textOnSolid: "#FFFFFF";
    readonly roleDriver: "#F6BD41";
    readonly roleAttendant: "#4B91D6";
    readonly roleParent: "#2E9E76";
    readonly roleAdmin: "#1F2937";
};
export type SchoolRideColorKey = keyof typeof SCHOOLRIDE_COLORS;
export declare const SCHOOLRIDE_TYPOGRAPHY: {
    readonly fontFamily: {
        readonly webSans: "Plus Jakarta Sans";
        readonly webDisplay: "Space Grotesk";
        readonly webMono: "JetBrains Mono";
        readonly mobileSansIos: "System";
        readonly mobileSansAndroid: "Roboto";
        readonly mobileMonoIos: "Menlo";
        readonly mobileMonoAndroid: "monospace";
    };
    readonly fontSize: {
        readonly caption: 11;
        readonly bodySm: 13;
        readonly body: 15;
        readonly bodyLg: 17;
        readonly titleSm: 18;
        readonly title: 22;
        readonly titleLg: 26;
        readonly display: 32;
        readonly huge: 40;
    };
    readonly lineHeight: {
        readonly caption: 14;
        readonly bodySm: 18;
        readonly body: 22;
        readonly bodyLg: 24;
        readonly titleSm: 24;
        readonly title: 28;
        readonly titleLg: 32;
        readonly display: 38;
        readonly huge: 48;
    };
    readonly fontWeight: {
        readonly normal: "400";
        readonly medium: "500";
        readonly semibold: "600";
        readonly bold: "700";
        readonly heavy: "800";
        readonly black: "900";
    };
};
export declare const SCHOOLRIDE_SPACING: {
    readonly xxs: 2;
    readonly xs: 4;
    readonly sm: 8;
    readonly md: 12;
    readonly lg: 16;
    readonly xl: 20;
    readonly xxl: 24;
    readonly xxxl: 32;
    readonly huge: 48;
};
export declare const SCHOOLRIDE_LAYOUT: {
    readonly screenPadding: 16;
    readonly cardPadding: 20;
    readonly minTouchTarget: 48;
    readonly inputHeight: 52;
    readonly buttonHeight: 52;
    readonly largeButtonHeight: 64;
};
export declare const SCHOOLRIDE_RADII: {
    readonly xs: 4;
    readonly sm: 8;
    readonly md: 12;
    readonly lg: 16;
    readonly xl: 24;
    readonly full: 9999;
};
export interface SchoolRideThemeOverrides {
    primary?: string;
    primaryDark?: string;
    primarySoft?: string;
    background?: string;
    surface?: string;
    surfaceElevated?: string;
    border?: string;
    textPrimary?: string;
    fontSans?: string;
    fontDisplay?: string;
    fontMono?: string;
}
export declare const SCHOOLRIDE_THEME_PRESETS: Record<string, {
    id: string;
    label: string;
    description: string;
    overrides: SchoolRideThemeOverrides;
}>;
export declare function buildSchoolRideCssVariables(overrides?: SchoolRideThemeOverrides): Record<string, string>;
export declare const SCHOOLRIDE_BRAND: {
    readonly name: "SCHOOLRIDE";
    readonly displayName: "SchoolRide";
    readonly shortName: "SR";
    readonly tagline: "Every Route. Every Fleet. Every Child. Safely Home.";
    readonly headline: "Unified School Transportation Management & Child Safety Platform";
    readonly legalEntity: "SchoolRide Mobility Technologies Pvt. Ltd.";
    readonly supportEmail: "support@schoolride.in";
    readonly contactPhone: "+91 (080) 4567-8900";
    readonly address: "Outer Ring Road, Bengaluru, Karnataka 560103, India";
    readonly logoBadge: "School Safety Suite";
    readonly portalTitle: "SchoolRide Control Centre";
    readonly androidPackage: "in.schoolride.app";
    readonly supportedLanguages: readonly [{
        readonly code: "en";
        readonly label: "English";
    }, {
        readonly code: "hi";
        readonly label: "हिन्दी (Hindi)";
    }, {
        readonly code: "te";
        readonly label: "తెలుగు (Telugu)";
    }];
    readonly demoCredentials: readonly [{
        readonly role: "DRIVER";
        readonly title: "Driver Cabin";
        readonly email: "driver@schoolride.in";
        readonly phone: "+919877770001";
        readonly shiftPin: "1234";
        readonly assignment: "Bus TS09UA0001 • Route 101";
    }, {
        readonly role: "ATTENDANT";
        readonly title: "Attendant Terminal";
        readonly email: "attendant@schoolride.in";
        readonly phone: "+919877770002";
        readonly shiftPin: "2468";
        readonly assignment: "Route 101 Manifest";
    }, {
        readonly role: "PARENT";
        readonly title: "Parent Portal";
        readonly email: "parent@schoolride.in";
        readonly phone: "+919876543210";
        readonly shiftPin: "—";
        readonly assignment: "Aarav & Ananya Sharma • Claim SRT-103-VIHAAN";
    }];
};
/**
 * Canonical Demo Dataset synchronized between apps/mobile/src/services/demo-bus.service.ts
 * and apps/web/src/app/institution/(portal)/data-center/page.tsx
 */
export declare const SCHOOLRIDE_DEMO_SEED: {
    readonly campusName: "DPS Madhapur Demo Campus";
    readonly students: readonly [{
        readonly admission_number: "DPS-2024-0101";
        readonly first_name: "Aarav";
        readonly last_name: "Sharma";
        readonly grade: "4";
        readonly section: "A";
        readonly guardian_name: "Sunita Sharma";
        readonly guardian_phone: "+919876543210";
        readonly registration_token: "SRT-101-AARAV";
    }, {
        readonly admission_number: "DPS-2024-0102";
        readonly first_name: "Ananya";
        readonly last_name: "Sharma";
        readonly grade: "2";
        readonly section: "B";
        readonly guardian_name: "Sunita Sharma";
        readonly guardian_phone: "+919876543210";
        readonly registration_token: "SRT-102-ANANYA";
    }, {
        readonly admission_number: "DPS-2024-0103";
        readonly first_name: "Vihaan";
        readonly last_name: "Reddy";
        readonly grade: "5";
        readonly section: "A";
        readonly guardian_name: "Anil Reddy";
        readonly guardian_phone: "+919876543222";
        readonly registration_token: "SRT-103-VIHAAN";
    }];
    readonly fleet: readonly [{
        readonly plate_number: "TS-09-UA-0001";
        readonly vehicle_type: "BUS";
        readonly passenger_capacity: "42";
        readonly fc_expiry_date: "2027-08-15";
        readonly insurance_expiry_date: "2027-10-20";
        readonly ownership_model: "CAPTIVE";
    }, {
        readonly plate_number: "TS-09-UB-1202";
        readonly vehicle_type: "MINIBUS";
        readonly passenger_capacity: "24";
        readonly fc_expiry_date: "2027-06-30";
        readonly insurance_expiry_date: "2027-09-10";
        readonly ownership_model: "CAPTIVE";
    }];
    readonly drivers: readonly [{
        readonly full_name: "Ramesh Kumar";
        readonly phone_number: "+919877770001";
        readonly role: "DRIVER";
        readonly license_number: "TS-0920150041221";
        readonly license_expiry: "2029-12-31";
        readonly employee_id: "";
        readonly default_shift_pin: "1234";
    }, {
        readonly full_name: "Lakshmi Devi";
        readonly phone_number: "+919877770002";
        readonly role: "ATTENDANT";
        readonly license_number: "";
        readonly license_expiry: "";
        readonly employee_id: "ATT-2026-01";
        readonly default_shift_pin: "2468";
    }];
    readonly routes: readonly [{
        readonly route_code: "RT-101";
        readonly route_name: "Route 101 - Jubilee Hills Morning";
        readonly session_type: "MORNING";
        readonly stop_sequence: "1";
        readonly stop_name: "Road No. 10 Junction";
        readonly scheduled_pickup_time: "07:15";
        readonly latitude: "17.4294";
        readonly longitude: "78.4126";
        readonly geofence_radius_meters: "80";
    }, {
        readonly route_code: "RT-101";
        readonly route_name: "Route 101 - Jubilee Hills Morning";
        readonly session_type: "MORNING";
        readonly stop_sequence: "2";
        readonly stop_name: "Journalist Colony Gate";
        readonly scheduled_pickup_time: "07:25";
        readonly latitude: "17.4352";
        readonly longitude: "78.4048";
        readonly geofence_radius_meters: "80";
    }, {
        readonly route_code: "RT-101";
        readonly route_name: "Route 101 - Jubilee Hills Morning";
        readonly session_type: "MORNING";
        readonly stop_sequence: "3";
        readonly stop_name: "Road No. 36 Circle";
        readonly scheduled_pickup_time: "07:38";
        readonly latitude: "17.4418";
        readonly longitude: "78.3965";
        readonly geofence_radius_meters: "80";
    }, {
        readonly route_code: "RT-101";
        readonly route_name: "Route 101 - Jubilee Hills Morning";
        readonly session_type: "MORNING";
        readonly stop_sequence: "4";
        readonly stop_name: "DPS Madhapur Campus Gate 2";
        readonly scheduled_pickup_time: "07:55";
        readonly latitude: "17.4485";
        readonly longitude: "78.3908";
        readonly geofence_radius_meters: "150";
    }];
    readonly assignments: readonly [{
        readonly admission_number: "DPS-2024-0101";
        readonly morning_route_name: "Route 101 - Jubilee Hills Morning";
        readonly morning_stop_name: "Road No. 10 Junction";
        readonly afternoon_route_name: "";
        readonly afternoon_stop_name: "";
    }, {
        readonly admission_number: "DPS-2024-0102";
        readonly morning_route_name: "Route 101 - Jubilee Hills Morning";
        readonly morning_stop_name: "Journalist Colony Gate";
        readonly afternoon_route_name: "";
        readonly afternoon_stop_name: "";
    }, {
        readonly admission_number: "DPS-2024-0103";
        readonly morning_route_name: "Route 101 - Jubilee Hills Morning";
        readonly morning_stop_name: "Road No. 36 Circle";
        readonly afternoon_route_name: "";
        readonly afternoon_stop_name: "";
    }];
    readonly custody: readonly [{
        readonly admission_number: "DPS-2024-0101";
        readonly recipient_name: "Kavita Verma";
        readonly recipient_phone: "+919876543299";
        readonly relationship: "NEIGHBOR";
        readonly handover_pin: "7829";
        readonly authorized_date: "2026-12-13";
    }, {
        readonly admission_number: "DPS-2024-0103";
        readonly recipient_name: "Raghav Reddy";
        readonly recipient_phone: "+919876543288";
        readonly relationship: "GRANDPARENT";
        readonly handover_pin: "4512";
        readonly authorized_date: "2026-12-13";
    }];
};
//# sourceMappingURL=design-system.d.ts.map