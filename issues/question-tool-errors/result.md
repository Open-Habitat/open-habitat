An `open` call may carry a model-invented `entry_key`: it is ignored and Pi assigns the real key. Harmless extra properties are not persisted. Refusals from the extension are marked as tool errors; validation names the field and gives a corrected call shape.

The extension regression failed before the change, then passed for an invented key, extra fields, and a refused call with a blank question. The shared-conversation observation is not a new live trial.

## Decisions for later review

Ignore fields that cannot affect the operation rather than require an exact top-level field set. Keep bounds and validation for values that the tool actually uses.
