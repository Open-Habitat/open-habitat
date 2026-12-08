# Scheduled-run model selection

Agents can select an available `PROVIDER/MODEL` on create or update. Each launch keeps its own choice even after the schedule is edited, and Ajastukset shows differing choices in the runs panel. The browser does not edit model selections.

## Decisions for later review

- `--model ''` clears an override; omitting the flag on update leaves the choice alone. This preserves the existing optional flag and avoids a second reset command.
- The run records the selection at launch, not the model resolved later by Pi or a model subsequently chosen in the conversation. An inherited choice is shown as the default after a schedule changes to an explicit model. No model is inferred for older or skipped runs. Freezing the account default would change existing behavior, while inferring old choices would risk showing incorrect history.
- The agent socket checks Pi's account-local conversation catalog both at mutation and when starting a run. It does not probe model providers or silently fall back to a different model. A failed native catalog read is distinct from a definite refusal.
