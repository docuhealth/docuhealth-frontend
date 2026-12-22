import { screen, within } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { TimeInput } from "@/components/time-input";
import { renderWithProviders } from "@/test/render";

function Time() {
  const [value, setValue] = useState("08:00");
  return <TimeInput id="time" value={value} onChange={setValue} />;
}

// jsdom has no scrolling.
Element.prototype.scrollIntoView = vi.fn();

it("offers every minute of the hour", async () => {
  const { user } = renderWithProviders(<Time />);
  await user.click(screen.getByRole("button", { name: "Choose a time" }));
  const minutes = within(await screen.findByRole("list", { name: "Minute" }));
  expect(minutes.getAllByRole("button")).toHaveLength(60);
  await user.click(minutes.getByRole("button", { name: "07 minute" }));
  expect(screen.getByRole("textbox")).toHaveValue("08:07");
});
