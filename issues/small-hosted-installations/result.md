# Let the customer approve sign-in instead of building it

**Test one provider-owned Entra sign-in application per customer, on a separate server.** The customer approves it in their own directory. Only that directory may sign in. A different key for each server on one shared application would still let every server act as the same application. A central login service would make every site depend on it. Neither is needed for the experiment.

Use the customer's own application if they need independent control or their policy excludes an outside publisher. Keep self-hosted setup unchanged. Microsoft 365 data access is a separate, optional approval and personal connection; a team should be able to get its first answer without it.

**First test, no product changes:** compare the provider app with a customer-owned app in disposable directories. Can an ordinary member sign in with the required verified address after approval? Then prove other tenants and guests stay out, and move accounts, files and conversations to a customer-run server with provider access removed. Email matching alone cannot prove a safe move.

[Research, sources, test plan and six proposed issues](research.md). No live test was run, no follow-up filed and no service proposed for launch.
