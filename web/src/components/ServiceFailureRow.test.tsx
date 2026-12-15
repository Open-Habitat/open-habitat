import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import {
  ServiceFailureRow,
  type ServiceFailureStatus,
} from "./ServiceFailureRow";

it.each<[ServiceFailureStatus, string]>([
  ["handling", "Habitat hoitaa"],
  ["waiting", "Odottaa sinua"],
  ["uncertain", "Tulos epävarma"],
  ["info", "Tiedoksi"],
])(
  "shows the %s status as text without announcing historical rows",
  (status, word) => {
    render(<ServiceFailureRow status={status} message="Example message" />);
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.getByText("Example message")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  },
);

it("announces the message but leaves the supplied action independently operable", async () => {
  const onClick = vi.fn();
  render(
    <ServiceFailureRow
      status="waiting"
      announce="alert"
      message="Sign-in expired."
      detail="Your files are still there."
      action={
        <button type="button" onClick={onClick}>
          Sign in
        </button>
      }
    />,
  );
  const alert = within(screen.getByRole("alert"));
  expect(alert.getByText("Sign-in expired.")).toBeTruthy();
  expect(alert.getByText("Your files are still there.")).toBeTruthy();
  expect(alert.queryByRole("button")).toBeNull();
  const user = userEvent.setup();
  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Sign in" }),
  );
  await user.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
});
