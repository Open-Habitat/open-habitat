Both installed-host diagnostics now match managed units to their impact and provide a start command (restart if active but unresponsive). Scope includes site-wide units and the committed accounts of admitted people. Cold services and non-retained oneshots may be inactive; their required listeners may not be. An active gateway must answer local HTTPS `/healthz`; iron must accept a local tunnel connection and answer HTTP on its published management listener. Neither probe sends credentials or performs an operator action.

The synthetic outage fixture initially failed to build because the shared observation and report integration were absent. Focused race-enabled Go checks passed for `internal/host`, `internal/cli` and `internal/ironproxy`. The fixture covers stopped and active-but-unresponsive iron, a stopped account socket, legitimately cold services, excluded revoked accounts, and both readiness projections. No installation was touched; a live stop and recovery trial remains.

## Decisions for later review

- Observe the manager’s state for socket-activated paths rather than connecting to them. A health check should not wake the account broker, an agent daemon, or a secrets companion. This proves their listener state, not the success of the next authenticated request.
- Keep live readiness separate from apply/upgrade and repair acceptance. Stopped writers can be intentional inside those transactions; new diagnostics should not change who may start, stop, or repair them.
