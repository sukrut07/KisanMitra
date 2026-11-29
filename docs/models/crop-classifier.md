# Model Card — Crop Classifier Scope

- **Scope**: Active farm crop metadata (`tomato`, `potato`, `pepper`, `onion`, `soybean`, `wheat`, `rice`, `maize`).
- **Status**: Farmer explicitly selects the planted crop during registration/planting; vision graph scopes screening strictly to the farm's declared crop (`tomato`, `potato`, `pepper` supported by `ConCaPlant-d76fe187`).
- **Known limitations**: No standalone zero-context crop species classifier is shipped; unsupported crops return `unsupported_crop` and escalate cleanly to expert review.
