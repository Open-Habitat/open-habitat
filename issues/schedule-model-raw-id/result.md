# The schedule page names the model

The list, the settings and the runs show the model by the name that the model pickers use. The full id stays in the element's title. A model without a known name keeps its bare id. The button says *Vaihda ajastuksen malli* / *Change this schedule's model* when the schedule has its own model.

## Proof

`scheduled-runs.spec.ts` failed before the change and covers the list, a run and the button. A unit test covers known, listed and unlisted names.

## Decisions for later review

- A refusal and a failed run still name the full id. The same model can come through a subscription and an API key, and there the route is the reason.
