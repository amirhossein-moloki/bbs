import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SuggestInput } from "@/components/ui/suggest-input";

interface Item {
  id: string;
  name: string;
}

function Harness({
  getSuggestions,
  onSubmit,
  initialValue = "",
}: {
  getSuggestions: (q: string) => Promise<Item[]>;
  onSubmit?: () => void;
  initialValue?: string;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <SuggestInput
        label="نویسنده"
        value={value}
        onValueChange={setValue}
        getSuggestions={getSuggestions}
        itemLabel={(item) => item.name}
      />
      <button type="submit">ثبت</button>
    </form>
  );
}

const dostoevsky: Item[] = [{ id: "1", name: "فئودور داستایفسکی" }];
const pushkin: Item[] = [{ id: "2", name: "الکساندر پوشکین" }];

describe("SuggestInput", () => {
  it("shows a no-results message that keeps free text possible", async () => {
    const user = userEvent.setup();
    render(<Harness getSuggestions={async () => []} />);
    const input = screen.getByRole("combobox", { name: "نویسنده" });

    await user.type(input, "ناشناس");

    expect(
      await screen.findByText("نتیجه‌ای پیدا نشد؛ می‌توانید متن را دستی وارد کنید."),
    ).toBeInTheDocument();
    expect(input).toHaveValue("ناشناس");
  });

  it("selects the first match with Enter instead of submitting the form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const getSuggestions = vi.fn(async () => dostoevsky);
    render(<Harness getSuggestions={getSuggestions} onSubmit={onSubmit} />);
    const input = screen.getByRole("combobox", { name: "نویسنده" });

    await user.type(input, "داس");
    const option = await screen.findByRole("option", { name: "فئودور داستایفسکی" });
    expect(option).toBeInTheDocument();

    await user.keyboard("{Enter}");

    await waitFor(() => expect(input).toHaveValue("فئودور داستایفسکی"));
    expect(getSuggestions).toHaveBeenCalledWith("داس");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("picks a suggestion with the mouse", async () => {
    const user = userEvent.setup();
    render(<Harness getSuggestions={async () => pushkin} />);
    const input = screen.getByRole("combobox", { name: "نویسنده" });

    await user.type(input, "پوش");
    await user.click(await screen.findByRole("option", { name: "الکساندر پوشکین" }));

    await waitFor(() => expect(input).toHaveValue("الکساندر پوشکین"));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("searches on focus when the field already has a value", async () => {
    const user = userEvent.setup();
    const getSuggestions = vi.fn(async () => pushkin);
    render(<Harness getSuggestions={getSuggestions} initialValue="پوشکین" />);
    const input = screen.getByRole("combobox", { name: "نویسنده" });

    await user.click(input);

    await screen.findByRole("option", { name: "الکساندر پوشکین" });
    expect(getSuggestions).toHaveBeenCalledWith("پوشکین");
  });
});
