# Screen flow

**Home → Exercise setup → Active session preview → Session summary preview → History**

Home, Exercise, History, and Settings are the bottom tabs. Home links directly to device setup. History contains Progress. Stop navigates from the active design preview to the summary without sending any command or creating a record.

| Screen | Content and actions |
| --- | --- |
| Home | Show Simulation preview status, a Set up exercise action, and an empty recent-session area. |
| Device status | Show the simulated device and its availability. Physical status becomes actionable after the connectivity and firmware gates pass. |
| Exercise setup | Choose thumb, index, and middle fingers and enter a repetition target. Continue opens the active-session design preview with valid settings. |
| Active session | Show the selected fingers, target, static progress, elapsed time, and preview status. Stop opens the summary. In the simulator phase, progress, timing, and stop handling will come from session state. |
| Session summary | Preview duration, repetitions, selected fingers, completion reason, and source. Link to History or Edit setup. Recorded outcomes and save status come with persistence. |
| History and Progress | Show empty states and a missing-session fallback. With persistence, open saved sessions from the list and chart daily session count and completed repetitions, grouped by start date in the phone's local time zone. |
| Account and settings | Show prototype status and planned account and sync capabilities. Login, signup, and password reset validate locally as previews. Connect them to Supabase in the account phase. |

In the simulator phase, leaving or reloading an active session will create or recover an interrupted record. In a future physical session, leaving or losing the connection requires device-side stopping behavior and reconciliation. Physical stop confirmation must come from the device.
