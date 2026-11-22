# SchoolRide Android Application — Notification Architecture & FCM Pipeline

**Document ID:** SR-AND-NOTIF-010  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Senior Mobile Engineer, Cloud Infrastructure Lead, Principal Android Architect  

---

## 1. End-to-End Notification Lifecycle

Push notifications are critical to the SchoolRide parent experience. When an attendant marks a student "BOARDED", or a driver reports an emergency breakdown, parents must receive the alert within seconds.

```mermaid
sequenceDiagram
    autonumber
    actor Attendant as Bus Attendant
    participant App as Attendant Android App
    participant PG as PostgreSQL Core (trip_students)
    participant Hook as Supabase Database Webhook
    participant Edge as Edge Function (event-dispatcher)
    participant FCM as Firebase Cloud Messaging (FCM HTTP v1)
    actor Parent as Parent Android Device

    Attendant->>App: Tap "BOARD" for Aarav Sharma
    App->>PG: POST /trips/{id}/students/{id}/status -> UPDATE status = 'BOARDED'
    PG->>Hook: Trigger trg_trip_students_notify on UPDATE
    Hook->>Edge: POST /functions/v1/event-dispatcher { student_id, trip_id, status: 'BOARDED' }
    
    Edge->>PG: Query parent FCM push tokens from device_push_tokens
    PG-->>Edge: Returns parent tokens [fcm_tok_8821...]
    
    Edge->>FCM: POST https://fcm.googleapis.com/v1/projects/.../messages:send
    FCM->>Parent: High-Priority FCM Push Message
    
    Note over Parent: Android Notification Channel: schoolride_student_transit
    Parent->>Parent: Play audio chime + Display heads-up banner
    Parent->>App: Parent taps notification -> Deep link to Live Map
```

---

## 2. Android Notification Channels & Priority Hierarchy

Under Android 8.0+ (API 26) through Android 15, all push notifications must route through user-visible **Notification Channels**. SchoolRide establishes 4 distinct channels:

| Channel ID | Channel Name | Importance Level | Sound & Vibration | User Override Policy |
| :--- | :--- | :---: | :--- | :--- |
| **`schoolride_emergencies`** | Safety & Emergency Alerts | `IMPORTANCE_HIGH` (Heads-Up) | Custom siren sound (`siren_alert.wav`), continuous dual-pulse vibration. | **MANDATORY.** Cannot be disabled in app settings. Bypasses standard Do Not Disturb where permitted. |
| **`schoolride_student_transit`** | Child Boarding & Arrival | `IMPORTANCE_HIGH` (Heads-Up) | Pleasant soft chime (`chime_boarding.wav`), single tactile haptic buzz. | **MANDATORY.** Critical custody trail; parents cannot turn off boarding or drop-off alerts. |
| **`schoolride_driver_tracking`** | Driver Background Service | `IMPORTANCE_LOW` (Silent) | Silent, zero vibration. Non-dismissible ongoing event. | **SYSTEM REQUIRED.** Active only during commercial driver trips; disappears upon trip completion. |
| **`schoolride_announcements`** | School Circulars & Notices | `IMPORTANCE_DEFAULT` | Standard system notification chime. | **OPT-IN.** Parents can toggle off in notification preferences. |

---

## 3. Mandatory vs. Optional Notification Classification

```mermaid
flowchart TD
    subgraph Notification_Stream["SchoolRide Outbound Alerts"]
        N1["Student Boarded Bus (Stop 3)"]
        N2["Student Dropped Off at School"]
        N3["Vehicle Mechanical Breakdown"]
        N4["Disaster / Monsoon Red Alert Closure"]
        N5["Bus Approaching Stop in 5 Mins"]
        N6["School Transport Fee Notice"]
        N7["Holiday Calendar Announcement"]
    end

    subgraph Mandatory_Pillar["Tier 1: Mandatory Safety Notifications (Unsilenceable)"]
        N1
        N2
        N3
        N4
    end

    subgraph Optional_Pillar["Tier 2: Optional Convenience Notifications (Configurable)"]
        N5
        N6
        N7
    end
```

### Safety Policy:
* **Tier 1 (Mandatory):** Core student custody and emergency notifications cannot be disabled by parents. This prevents scenarios where a parent claims they were never notified that their child boarded a bus or that a bus broke down.
* **Tier 2 (Optional):** Approaching geofence alerts (e.g. 500m bus warning) and school circulars can be muted or configured with custom sound preferences.

---

## 4. FCM Payload Schema & Deep-Linking Engine

Notifications transmit as **Hybrid FCM Messages** containing both a display `notification` block and a structured `data` block to guarantee delivery across all Android execution states:

```json
{
  "message": {
    "token": "dK82_f910Bc72ef891...",
    "android": {
      "priority": "HIGH",
      "notification": {
        "title": "Aarav has boarded Bus 04",
        "body": "Curbside check-in confirmed at Stop 3: Sunrise Apartments at 07:16 AM.",
        "channel_id": "schoolride_student_transit",
        "icon": "ic_notification_bus",
        "color": "#F59E0B",
        "sound": "chime_boarding",
        "click_action": "OPEN_LIVE_MAP"
      }
    },
    "data": {
      "deep_link": "schoolride://trips/c1f7a08b-4a58-4c91-9c12-32a76f62e841/live-map",
      "student_id": "stu_8829-1a",
      "trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
      "event_type": "STUDENT_BOARDED",
      "recorded_at": "2026-11-23T07:16:22Z"
    }
  }
}
```

### Deep-Link Routing Topology (`navigation/deepLinks.ts`)
When the parent taps the notification banner, the deep-link router parses the URI:
* `schoolride://trips/{trip_id}/live-map` -> Mounts `PARENT_LIVE_MAP` centered on the specific bus.
* `schoolride://students/{student_id}/profile` -> Opens `PARENT_STUDENT_PROFILE`.
* `schoolride://notifications` -> Navigates to `SHARED_NOTIFICATIONS`.

---

## 5. App State Handling (Foreground, Background & Killed)

| App Lifecycle State | Notification Behavior | Handler in Code |
| :--- | :--- | :--- |
| **Foreground (Active UI)** | Heads-up banner displayed; in-app toast slides down from top; vibration fires. Audio chime sounds. | Handled via `Notifications.addNotificationReceivedListener`. |
| **Background (Minimized)** | Standard Android notification tray item; heads-up banner appears over other apps. | Handled by Android OS System Notification Tray. |
| **Killed (Process Terminated)**| System displays tray notification. Tapping launches cold app launch; intent extracts `deep_link` and navigates after splash. | Handled via `Notifications.getLastNotificationResponseAsync()`. |
| **Silent Data Messages** | Used for remote cache invalidation (e.g., student roster updated, device revoked). Does not show UI banner. | Handled in background task without waking display. |
