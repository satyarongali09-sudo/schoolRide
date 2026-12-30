# SchoolRide Android — Demo Accounts & Live Supabase Setup

## 1. Restoring the Cloud Supabase Project
Your `SchoolRide` Supabase project (`kgzmxozajbpqkjxpbmtt`) is currently paused (`INACTIVE`) because the organization (`satyarongali09-sudo`) already has 2 active free-tier projects (`MovieGoblin` and `DINEVO`).

Once you pause one of those projects in the Supabase Dashboard and restore `SchoolRide`:
1. Apply all migrations in `supabase/migrations/` (including `20261211000001_mobile_operational_rls_and_stop_events.sql`).
2. Run `supabase/seed_mobile_demo.sql` in the Supabase SQL Editor.

---

## 2. Demo Credentials (Zero-Cost Email/Password + Shift PIN)

| Persona | Email Login | Password | Phone (`+91`) | Shift PIN | Linked Assignment |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **Driver** | `driver@schoolride.in` | `SchoolRide@2026` | `+919877770001` | `1234` | Bus `TS09UA0001`, Route 101 |
| **Attendant** | `attendant@schoolride.in` | `SchoolRide@2026` | `+919877770002` | — | Route 101 Manifest |
| **Parent** | `parent@schoolride.in` | `SchoolRide@2026` | `+919876543210` | — | Aarav Sharma (Stop 1) & Ananya Sharma (Stop 2) |

### Student Registration Tokens (SRT) for Testing "Claim Child"
- `DPS-2024-0103` → Token: `SRT-103-VIHAAN`

---

## 3. Offline Interactive Demo Mode (Works Even While Cloud Supabase Is Paused)
On the login screen (`PhoneOtpScreen`), when running in development/offline preview mode, tap **"Try Offline Interactive Demo"** and pick **Driver**, **Attendant**, or **Parent**.
- Starting the route and toggling **Simulate Route Drive** in the Driver Cabin streams real OSRM road coordinates, triggers geofence stop arrivals, enforces the `> 15 km/h` safety lockout, and updates the Parent Live Map & stop alerts in real time.
