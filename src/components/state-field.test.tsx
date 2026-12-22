import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { StateField } from "@/components/state-field";
import { Input } from "@/components/ui/input";

function Address({ state, country = "Nigeria" }: { state: string; country?: string }) {
  const form = useForm({ defaultValues: { state, country } });
  const values = useWatch({ control: form.control });
  return (
    <form>
      <Input aria-label="Country" {...form.register("country")} />
      <StateField control={form.control} name="state" country={values.country} id="state" />
      <output>{values.state}</output>
    </form>
  );
}

describe("StateField", () => {
  it("is a list in Nigeria, and turns an old name into the API's", async () => {
    render(<Address state="Federal Capital Territory" />);
    expect(screen.getByRole("combobox", { name: /State/ })).toHaveTextContent("FCT (Abuja)");
    expect(await screen.findByRole("status")).toHaveTextContent(/^FCT$/);
  });

  it("is typed for another country, and cleared when it isn't a Nigerian state", async () => {
    const user = userEvent.setup();
    render(<Address state="" country="Ghana" />);
    await user.type(screen.getByRole("textbox", { name: /State/ }), "Ashanti");
    expect(screen.getByRole("status")).toHaveTextContent("Ashanti");

    await user.clear(screen.getByLabelText("Country"));
    await user.type(screen.getByLabelText("Country"), "nigeria");
    expect(screen.getByRole("combobox", { name: /State/ })).toHaveTextContent("Select state");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
