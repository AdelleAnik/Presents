import ThemePicker from "./ThemePicker";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ThemeSettings, { useSettings } from "./ThemeSettings";

function Controls() {
  const { name, mode, status, select } = useSettings();
  return <>
    <output>{name} {mode} {status}</output>
    {["Ocean", "Sage"].map(value =>
      <button key={value} onClick={() => select({ name: value, mode: "Dark" })}>{value}</button>
    )}
  </>;
}

function mount(user) {
  return render(<ThemeSettings user={user}><Controls /></ThemeSettings>);
}

afterEach(() => localStorage.removeItem("presents.theme"));

test("uses the account over the device and refreshes on return", async () => {
  localStorage.setItem("presents.theme", JSON.stringify({ name: "Mocha", mode: "Light" }));
  const user = {
    unsafeMetadata: { presentsTheme: { name: "Sage", mode: "System" } },
    reload: async () => ({ unsafeMetadata: { presentsTheme: { name: "Ocean", mode: "Dark" } } }),
    update: vi.fn(),
  };
  mount(user);
  screen.getByText("Sage System account");
  fireEvent.focus(window);
  await screen.findByText("Ocean Dark account");
  expect(user.update).not.toHaveBeenCalled();
});

test("guests cannot pick themes and old browser choices never transfer to another account", async () => {
  localStorage.setItem("presents.theme", JSON.stringify({ name: "Ocean", mode: "Dark" }));
  const guest = render(<ThemeSettings user={null}><ThemePicker /></ThemeSettings>);
  expect(screen.queryByRole("button", { name: "Themes" })).toBeNull();
  expect(document.documentElement.dataset.palette).toBeUndefined();
  expect(document.documentElement.style.colorScheme).toBe("light");
  guest.unmount();
  const user = { unsafeMetadata: { other: true }, update: vi.fn() };
  mount(user);
  screen.getByText("Princess Light account");
  expect(user.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Ocean"));
  await screen.findByText("Ocean Dark account");
  expect(user.update).toHaveBeenCalledWith({ unsafeMetadata: {
    other: true, presentsTheme: { name: "Ocean", mode: "Dark" },
  } });
  expect(user.update).toHaveBeenCalledTimes(1);
});

test("rejects invalid metadata, queues rapid changes and allows retry", async () => {
  let finish;
  const user = {
    unsafeMetadata: { presentsTheme: { name: "__proto__", mode: "Light" } },
    update: vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockRejectedValueOnce(new Error("offline")),
  };
  mount(user);
  screen.getByText("Princess Light account");
  fireEvent.click(screen.getByText("Ocean"));
  fireEvent.click(screen.getByText("Sage"));
  expect(user.update).toHaveBeenCalledTimes(1);
  finish();
  await screen.findByText("Sage Dark failed");
  fireEvent.click(screen.getByText("Sage"));
  await waitFor(() => screen.getByText("Sage Dark account"));
  expect(user.update).toHaveBeenLastCalledWith({ unsafeMetadata: {
    presentsTheme: { name: "Sage", mode: "Dark" },
  } });
});
