import { useEffect, useMemo } from "react";
import { LoadDiagnostic } from "./loadDiagnostic";

type Catalog = {
  snapshot_id?: string;
  agents: readonly { agent_id: string }[];
};

// A creation reply is not a catalog observation. Track only how long its
// placeholder has outlived that reply; identities never leave this tab.
export class CreationDiagnostic {
  private born = new Map<string, number>();
  private catalog?: Catalog;
  private observations = 0;
  private abandoned = false;
  private csrf?: string;
  private timer?: ReturnType<typeof setTimeout>;
  private diagnostic = new LoadDiagnostic();

  observe(ids: readonly string[], catalog: Catalog | undefined, csrf?: string) {
    this.csrf = csrf;
    if (
      catalog?.snapshot_id &&
      catalog.snapshot_id !== this.catalog?.snapshot_id &&
      this.born.size
    )
      this.observations++;
    this.catalog = catalog;
    const present = new Set(ids);
    for (const [id, at] of this.born) {
      if (present.has(id)) continue;
      this.born.delete(id);
      // Starting another creation or dismissing one is not evidence that
      // the catalog caught up. Never log that disappearance as recovery.
      if (
        performance.now() - at >= 5000 &&
        !catalog?.agents.some((a) => a.agent_id === id)
      )
        this.abandoned = true;
    }
    for (const id of present) {
      if (!this.born.has(id)) this.born.set(id, performance.now());
    }
    this.check();
  }

  private check = () => {
    const now = performance.now();
    const aged = [...this.born.values()].filter((at) => now - at >= 5000);
    if (aged.length) {
      // For a catalog episode, attempts counts accepted snapshots since
      // tracking began. A held/rejected read is zero, not a render or timer tick.
      this.diagnostic.failed(
        "snapshot",
        "catalog_missing",
        0,
        "live",
        now - Math.min(...aged),
        this.csrf,
        { missing: aged.length, observations: this.observations },
      );
    } else {
      if (this.abandoned) this.diagnostic.clear();
      else if (this.csrf)
        this.diagnostic.recovered(this.csrf, this.observations);
      this.abandoned = false;
    }
    if (!this.born.size) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.observations = 0;
    } else if (this.timer === undefined) {
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.check();
      }, 1000);
    }
  };

  dispose() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.born.clear();
    this.catalog = undefined;
    this.observations = 0;
    this.abandoned = false;
    this.diagnostic.clear();
  }
}

export function useCreationDiagnostic(
  identity: string | undefined,
  ids: readonly string[],
  catalog: Catalog | undefined,
  csrf?: string,
) {
  const diagnostic = useMemo(
    () => (identity ? new CreationDiagnostic() : undefined),
    [identity],
  );
  useEffect(() => () => diagnostic?.dispose(), [diagnostic]);
  useEffect(
    () => diagnostic?.observe(ids, catalog, csrf),
    [diagnostic, ids, catalog, csrf],
  );
}
