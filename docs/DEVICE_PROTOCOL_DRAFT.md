# Device protocol draft

**Proposed contract. Firmware approval is pending.** Use this as a logical contract for the next simulator phase and discussion with Saleh. The frontend design preview sends no messages. Message encoding, transport, timing, motion parameters, and safety limits require separate agreement before physical integration.

## Proposed messages

| Direction | Message | Proposed fields and behavior |
| --- | --- | --- |
| App → device | `get_status` | Request current capabilities and state. Use on connection or reconnection. |
| App → device | `start_session` | Include request ID, session ID, approved exercise identifier, supported fingers, and repetition goal. The device validates readiness and its own limits before accepting. |
| App → device | `stop_session` | Include request ID and session ID. Repeated stop requests for the same session must be harmless. |
| Device → app | `status` | Report protocol version, device identity, device state (`idle`, `running`, `stopping`, or `fault`), active or last session ID where available, and capabilities including support for measurements. |
| Device → app | `command_result` | Correlate by request ID and report accepted or rejected, with a reason if available. Stop acceptance means the device received and accepted the request. |
| Device → app | `progress` | Report session ID, event sequence, elapsed time in milliseconds, and cumulative completed repetitions. If telemetry is available, label commanded servo targets and measured finger angles separately and specify units and sensor source. |
| Device → app | `session_ended` | Report session ID, event sequence, final counters, and completion reason. Suggested reasons are `goal_reached`, `user_stopped`, `safety_stop`, and `device_fault`. An authoritative device report confirms the session has ended. |
| Device → app | `safety_stop` | Report session ID when applicable, event sequence, and device reason code. Preserve this event in the record even if the final report arrives separately. |

## Session and failure behavior

- Use session IDs and event sequences to deduplicate events. Older progress cannot overwrite newer or final counters. Preserve distinct safety-stop events that arrive out of order for the same session. A repeated start with the same request ID must never restart motion. A new start requires an explicit user action and an idle, eligible device.
- Treat a start or stop timeout as an unknown physical outcome. The app may record `interrupted` for an unconfirmed session and show confirmation as unavailable. A later authoritative report can reconcile the same record. Reconnect by reading state and resolving the previous session, with no automatic start replay.
- Firmware and physical hardware must enforce safety independently of app commands. Saleh must define what the device does on disconnect, timeout, fault, and reset, and how the app can tell that the device reached its approved safe state. Confirm on a hand model before enabling physical mode.
- The app requests exercises within advertised capabilities. Servo movement limits, fault response, and safeguard enforcement belong to the device. Populate measured angle fields only when firmware has an approved sensor source.

## Physical transport gate

Wi-Fi is a candidate pending a real iPhone-to-ESP32 test. Check the intended origin in Safari and Home Screen mode, including connection setup, permission behavior, disconnect, and reconnect. Treat access from hosted HTTPS to unsecured local HTTP or WebSocket endpoints and direct Bluetooth in iPhone Safari as unverified. Agree with Saleh on transport security and device access, message framing, version compatibility, and timeout behavior after the test. Supabase stays outside the device command path.
