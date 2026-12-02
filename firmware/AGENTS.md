# Working on firmware

- Saleh owns the firmware and can develop it independently of the frontend. Confirm the exact ESP32 board, connected hardware and available tools before choosing an environment or board configuration.
- Review the [device protocol draft](../docs/DEVICE_PROTOCOL_DRAFT.md) before implementing communication. Alzuber and Saleh may revise it together. Transport is open and Wi-Fi is one candidate.
- Enforce approved movement limits and fault handling locally. Safety must work independently of the application, internet and Supabase. Never resume motion automatically after reconnection, reset or a safety fault.
- Coordinate physical E-stop operation and event reporting with Musa and Berk. Use only approved bench conditions and limits. Keep all physical movement tests on the articulated hand model. Do not invent safety thresholds or force limits.
- Label commanded servo positions separately from independently measured finger angles. Identify the sensor and units for each measurement. Electrical current is an electrical measurement and cannot directly measure mechanical force.
- Record simulations, firmware-only tests and physical hand-model runs separately. For bench results, identify the actual board, fixture, firmware revision, procedure and observed outcome.
