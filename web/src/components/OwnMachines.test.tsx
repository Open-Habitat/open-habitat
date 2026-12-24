// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { Check, OwnMachines } from "../app/ownMachines";
import { type OwnMachineActions, OwnMachinesPage } from "./OwnMachines";

afterEach(cleanup);

const actions: OwnMachineActions = {
  connect: vi.fn(),
  disconnect: vi.fn(),
  addMachine: vi.fn(),
  renew: vi.fn(),
  recheck: vi.fn(),
  remove: vi.fn(),
  copy: async () => true,
};

const checks: Record<string, Check> = {
  example: { machine: "example", result: "no_ssh" },
};

function data(online: boolean): OwnMachines {
  return {
    schema_version: 1,
    web_identity_id: "example",
    tailscale: { state: "on" },
    peers: [],
    machines: [
      {
        name: "example",
        user: "user",
        address: "192.0.2.1",
        expires: "",
        expired: false,
        in_tailnet: true,
        online,
        host_key: "",
        connection_open: false,
      },
    ],
    ssh_include: true,
    remove_command: "",
    windows_remove_command: "",
    windows_admin_remove_command: "",
  };
}

test("an older SSH check does not say the machine is online after an offline observation", () => {
  const { rerender } = render(
    <OwnMachinesPage data={data(true)} checks={checks} actions={actions} />,
  );
  expect(screen.getByTestId("own-machine-asleep").textContent).toContain(
    "SSH ei vastaa",
  );
  rerender(
    <OwnMachinesPage data={data(false)} checks={checks} actions={actions} />,
  );
  const row = screen.getByTestId("own-machine-asleep");
  expect(row.getAttribute("data-service-status")).toBe("info");
  expect(row.textContent).toContain("Koneeseen example ei saatu yhteyttä.");
  expect(row.textContent).not.toContain("on verkossa");
});

test("a site pause leaves removal, not setup or connection actions", () => {
  render(
    <OwnMachinesPage
      data={{
        ...data(false),
        tailscale: { state: "site_paused" },
        ssh_include: false,
        remove_command: "remove the synthetic SSH entry",
      }}
      checks={checks}
      actions={actions}
    />,
  );
  expect(screen.getByTestId("own-machine-cut")).toHaveProperty("open", true);
  expect(screen.getByText("remove the synthetic SSH entry")).toBeTruthy();
  expect(screen.getByTestId("own-machine-remove")).toBeTruthy();
  for (const id of ["add", "include", "start"]) {
    expect(screen.queryByTestId(`own-machines-${id}`)).toBeNull();
  }
  expect(screen.queryByTestId("own-machine-renew")).toBeNull();
});
