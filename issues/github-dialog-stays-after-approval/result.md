# Result

The historical one-off was not independently reproduced. The diagnosed failure path is deterministic: the old dialog stopped after any failed attempt read or any failed account read following approval. Bounded retries now cover both observations without repeating the sign-in write. A definitive failure, cancellation, or different attempt still ends polling immediately. Regression cases inject one failed read at each boundary independently. Both passed four repeats each with fourfold browser CPU throttling and up to 250 ms of reply jitter, without extending assertion timeouts.

## Changelog

- A brief connection error while checking GitHub approval no longer ends a sign-in that succeeds.
