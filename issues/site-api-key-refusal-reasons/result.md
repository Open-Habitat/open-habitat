# The form says what to correct

A refused draft names its field, and separately that Basic cannot be a prefix, that built-in keys use the host, and that the key also stands in a visible field. A failed test says whether the service refused the key (401 or 403), has no such path (404), could not be reached or answered something else.

## Proof

`TestSiteAPIKeyRefusalsNameTheirReason` failed first for every reason. A component test shows the reason in the form.

## Limits

No real service was called.

## Decisions for later review

- **The class of the service's answer now reaches the administrator.** It was one fixed failure before. The status, headers and content still stay in the gateway.
- **An unresolved name, a refused private address and a failed connection read alike,** so the test cannot be used to map the server's network.
