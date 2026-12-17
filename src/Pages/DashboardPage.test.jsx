import { CHANGE_CATEGORY } from "../Components/CategoryEditor";
import { useUser } from "@clerk/clerk-react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider } from "@apollo/client/testing";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { gql } from "@apollo/client";
import Homepage, { DELETE_PRESENT } from "./Homepage";
import { ADD_PRESENT, UPDATE_PRESENT } from "../Components/AddItemForm";
import { CLAIM_HANDLE, UPDATE_PROFILE } from "../Components/ProfileTools";
import DashboardPage, { CREATE_PROFILE, MY_DASHBOARD, LEGACY_DASHBOARD } from "./DashboardPage";

vi.mock("@clerk/clerk-react", () => ({ UserButton: Object.assign(({ children }) => <>{children}</>, {
    MenuItems: ({ children }) => <>{children}</>,
    Action: ({ label, onClick }) => <button onClick={onClick}>{label}</button>,
  }), useUser: vi.fn(() => ({ user: null })), useAuth: () => ({}) }));

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../Animations/GiftSpinner", () => ({ default: () => null }));

const profile = { user_id: 7, username: "ana", avatar_url: null, display_name: "Ana", gifts: [1, 2].map(id => ({
  id, category: "Books", name: "Book " + id, price: "20", description: "Fiction",
  image_url: "", url: "https://example.com", category_hidden: false, is_public: id === 1,
})) };

function show(users) {
  const mock = { request: { query: MY_DASHBOARD }, result: { data: { users } } };
  render(<MockedProvider mocks={[mock]} addTypename={false}>
    <MemoryRouter><DashboardPage /></MemoryRouter>
  </MockedProvider>);
}

test("shows the linked profile and count", async () => {
  show([profile]);
  expect(await screen.findByText('@ana')).toHaveClass('public-handle');
  expect(screen.queryByText(/2 gifts/i)).toBeNull();
  fireEvent.click(screen.getByText("Books"));
  expect(screen.getByText("Private", { selector: ".visibility" })).toBeInTheDocument();
  expect(screen.getByText("Public", { selector: ".visibility" })).toBeInTheDocument();
  fireEvent.click(screen.getAllByLabelText("Edit gift")[0]);
  expect(screen.getByLabelText("Show on my public profile")).toBeChecked();
});

test("does not display ambiguous results", async () => {
  show([profile, profile]);
  expect(await screen.findByRole("alert")).toHaveTextContent("Multiple profiles");
  expect(screen.queryByText("Ana")).toBeNull();
});

function renderCategories(mocks) {
  const refetch = vi.fn().mockResolvedValue({});
  render(<MockedProvider mocks={mocks} addTypename={false}>
    <MemoryRouter><Homepage profile={profile} refetch={refetch} /></MemoryRouter>
  </MockedProvider>);
  return refetch;
}

function renderList(mocks) {
  const refetch = renderCategories(mocks);
  fireEvent.click(screen.getByText("Books"));
  return refetch;
}

test.each([
  ["Add gift", "Add a Gift"],
  ["Edit gift", "Edit Gift"],
])("%s closes only when clicking the backdrop", (action, title) => {
  const refetch = renderList([]);
  const originalOverflow = document.body.style.overflow;
  fireEvent.click(screen.getAllByLabelText(action)[0]);
  const form = screen.getByRole("dialog", { name: title });
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.click(form.querySelector('input[name="name"]'));
  fireEvent.click(form);
  expect(form).toBeInTheDocument();
  fireEvent.click(form.parentElement);
  expect(form).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe(originalOverflow);
  expect(refetch).not.toHaveBeenCalled();
});

test("Cancel closes the gift form on the first click while a field has focus", () => {
  const refetch = renderList([]);
  fireEvent.click(screen.getByLabelText("Add gift"));
  const form = screen.getByRole("dialog", { name: "Add a Gift" });
  const name = within(form).getByRole("textbox", { name: /name/i });
  act(() => name.focus());
  fireEvent.change(name, { target: { value: "Draft gift" } });

  const cancel = within(form).getByRole("button", { name: "Cancel" });
  // Prevent the focus transfer that can dismiss the mobile keyboard before click.
  expect(fireEvent.mouseDown(cancel)).toBe(false);
  expect(name).toHaveFocus();
  fireEvent.click(cancel);

  expect(form).not.toBeInTheDocument();
  expect(refetch).not.toHaveBeenCalled();
});

test("manual entry shows checks immediately and errors only on submit", () => {
  render(<MockedProvider mocks={[]}>
    <MemoryRouter><Homepage profile={profile} refetch={vi.fn()} /></MemoryRouter>
  </MockedProvider>);
  fireEvent.click(screen.getByLabelText("Add gift"));
  const input = name => document.querySelector(`input[name="${name}"]`);
  const add = screen.getByRole("button", { name: "Add" });
  fireEvent.focus(input("price"));
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  fireEvent.change(input("price"), { target: { value: "125" } });
  fireEvent.blur(input("price"));
  fireEvent.change(input("name"), { target: { value: "Test" } });
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  expect(screen.getAllByTestId("CheckCircleRoundedIcon")).toHaveLength(2);
  expect(add).toBeEnabled();
  fireEvent.click(add);
  expect(input("category")).toHaveFocus();
  expect(input("category")).toHaveAccessibleDescription("Please add a category");
  expect(input("url")).not.toBeRequired();
  expect(screen.getAllByTestId("CancelRoundedIcon")).toHaveLength(1);
  fireEvent.change(input("category"), { target: { value: "Books" } });
  expect(screen.queryByText("Please add a category")).toBeNull();
  fireEvent.change(input("url"), { target: { value: "https://example.com" } });
  expect(screen.queryByTestId("CancelRoundedIcon")).toBeNull();
  // A typed link waits for lookup on blur before showing its check.
  expect(screen.getAllByTestId("CheckCircleRoundedIcon")).toHaveLength(3);
});

test("autofill shows checks and waits for Add before flagging category", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ name: "Coffee machine", price: "113.98" }),
  }));
  try {
    render(<MockedProvider mocks={[]}>
      <MemoryRouter><Homepage profile={profile} refetch={vi.fn()} /></MemoryRouter>
    </MockedProvider>);
    fireEvent.click(screen.getByLabelText("Add gift"));
    const add = screen.getByRole("button", { name: "Add" });
    expect(add).toBeEnabled();
    expect(screen.queryByText("Please add a category")).toBeNull();
    fireEvent.paste(screen.getByLabelText(/Product link/), {
      clipboardData: { getData: () => "https://example.com/product" },
    });
    await screen.findByDisplayValue("Coffee machine");
    expect(screen.getAllByTestId("CheckCircleRoundedIcon")).toHaveLength(3);
    expect(screen.queryByText("Please add a category")).toBeNull();
    fireEvent.click(add);
    const category = screen.getByRole("combobox", { name: /Category/ });
    expect(category).toHaveAttribute("aria-invalid", "true");
    expect(category).toHaveFocus();
    expect(add).toBeEnabled();
    fireEvent.change(category, { target: { value: "Kitchen" } });
    expect(screen.queryByText("Please add a category")).toBeNull();
    expect(add).toBeEnabled();
    fireEvent.change(category, { target: { value: "   " } });
    expect(category).toHaveAccessibleDescription("Please add a category");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("editing validates a supplied link and allows removing price and link", async () => {
  const { id, category_hidden, ...changes } = profile.gifts[0];
  const refetch = renderList([{
    request: { query: UPDATE_PRESENT, variables: { id, changes: { ...changes, url: "", price: "" } } },
    result: { data: { update_presents_by_pk: { id } } },
  }]);
  fireEvent.click(screen.getAllByLabelText("Edit gift")[0]);
  const update = screen.getByText("Update");
  const link = document.querySelector('input[name="url"]');
  fireEvent.change(link, { target: { value: "https://" } });
  fireEvent.blur(link);
  expect(link).toHaveAttribute("aria-invalid", "false");
  fireEvent.click(update);
  expect(link).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(link, { target: { value: "" } });
  expect(update).toBeEnabled();
  fireEvent.change(document.querySelector('input[name="price"]'), { target: { value: " " } });
  fireEvent.blur(document.querySelector('input[name="price"]'));
  fireEvent.click(update);
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
});

test("saves a gift with only a name and the current category", async () => {
  const gift = { owner_id: 7, is_public: false, category: "Books", name: "A handwritten letter",
    price: "", url: "", description: "", image_url: "" };
  const refetch = renderList([
    { request: { query: gql`query MyProfile { users(limit: 2) { user_id } }` },
      result: { data: { users: [{ user_id: 7 }] } } },
    { request: { query: ADD_PRESENT, variables: { gift } },
      result: { data: { insert_presents: { affected_rows: 1, returning: [] } } } },
  ]);
  fireEvent.click(screen.getByLabelText("Add gift"));
  fireEvent.change(document.querySelector('input[name="name"]'), { target: { value: gift.name } });
  fireEvent.click(screen.getByText("Add"));
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
});

test("rejects invalid CAD amounts and incomplete store domains", () => {
  renderList([]);
  fireEvent.click(screen.getAllByLabelText("Edit gift")[0]);
  const price = document.querySelector('input[name="price"]');
  const url = document.querySelector('input[name="url"]');
  fireEvent.change(url, { target: { value: "https://store" } });
  for (const value of ["free", "-5", "1.239", "1,2.3"]) {
    fireEvent.change(price, { target: { value } });
    fireEvent.click(screen.getByText("Update"));
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(url).toHaveAttribute("aria-invalid", "true");
  }
  fireEvent.change(price, { target: { value: "0" } });
  expect(price).toHaveAttribute("aria-invalid", "false");
});

test("adds a private gift linked to the current profile and normalizes decimal commas", async () => {
  const fields = { category: "Books", name: "New", price: "10.25", description: "Test", url: "https://example.com", image_url: "" };
  const refetch = renderList([
    { request: { query: gql`query MyProfile { users(limit: 2) { user_id } }` },
      result: { data: { users: [{ user_id: 7 }] } } },
    { request: { query: ADD_PRESENT, variables: { gift: { ...fields, owner_id: 7, is_public: false } } },
      result: { data: { insert_presents: { affected_rows: 1, returning: [] } } } },
  ]);
  fireEvent.click(screen.getByLabelText("Add gift"));
  for (const key of ["name", "price", "description", "url"]) {
    fireEvent.change(document.querySelector('input[name="' + key + '"]'), { target: { value: key === "price" ? "10,25" : fields[key] } });
  }
  fireEvent.click(screen.getByText("Add"));
  await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
});

test("changes visibility without sending owner or primary key as edits", async () => {
  const { id, category_hidden, ...changes } = profile.gifts[0];
  const refetch = renderList([{
    request: { query: UPDATE_PRESENT, variables: { id, changes: { ...changes, is_public: false } } },
    result: { data: { update_presents_by_pk: { id } } },
  }]);
  fireEvent.click(screen.getAllByLabelText("Edit gift")[0]);
  fireEvent.click(screen.getByLabelText("Show on my public profile"));
  fireEvent.click(screen.getByText("Update"));
  await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
});

test("deletes only the confirmed gift", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const refetch = renderList([{
    request: { query: DELETE_PRESENT, variables: { id: 2 } },
    result: { data: { delete_presents_by_pk: { id: 2 } } },
  }]);
  fireEvent.click(screen.getAllByLabelText("Delete gift")[0]);
  fireEvent.click(screen.getAllByLabelText("Delete gift")[1]);
  confirm.mockRestore();
  await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
});

test("keeps the draft and reports a rejected insert without exposing server data", async () => {
  const gift = { category: "Skincare", name: "Cream", price: "25", description: "30ml",
    url: "https://a.co/d/example", image_url: "", owner_id: 7, is_public: false };
  const refetch = renderList([
    { request: { query: gql`query MyProfile { users(limit: 2) { user_id } }` },
      result: { data: { users: [{ user_id: 7 }] } } },
    { request: { query: ADD_PRESENT, variables: { gift } },
      result: { errors: [{ message: "private details", extensions: { code: "permission-error" } }] } },
  ]);
  fireEvent.click(screen.getByLabelText("Add gift"));
  for (const key of ["category", "name", "price", "description", "url"]) {
    fireEvent.change(document.querySelector('input[name="' + key + '"]'), { target: { value: gift[key] } });
  }
  fireEvent.click(screen.getByText("Add"));
  expect(await screen.findByRole("alert")).toHaveTextContent("permission-error");
  expect(screen.getByRole("alert")).not.toHaveTextContent("private details");
  expect(screen.getByDisplayValue("Cream")).toBeInTheDocument();
  expect(refetch).not.toHaveBeenCalled();
});

const dashboardResult = users => ({
  request: { query: MY_DASHBOARD },
  result: { data: { users } },
});

test("confirms a name-based username before creating a new list and handles collisions", async () => {
  vi.mocked(useUser).mockReturnValue({ user: { fullName: "Ana Lu\u00edsa" } });
  const variables = { username: "analuisa", displayName: "Ana Lu\u00edsa" };
  const insert = vi.fn(() => ({ data: { insert_users: { affected_rows: 1 } } }));
  render(<MockedProvider addTypename={false} mocks={[
    dashboardResult([]),
    { request: { query: CREATE_PROFILE, variables },
      result: { errors: [{ message: "duplicate", extensions: { code: "constraint-violation" } }] } },
    dashboardResult([]),
    { request: { query: CREATE_PROFILE, variables: { username: "ana2", displayName: "Ana" } }, result: insert },
    dashboardResult([{ ...profile, username: "ana2", gifts: [] }]),
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  expect(await screen.findByLabelText("Username")).toHaveValue("analuisa");
  fireEvent.click(screen.getByText("Create my list"));
  await screen.findByText(/username is taken/);
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "Ana2" } });
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Ana" } });
  fireEvent.click(screen.getByText("Create my list"));
  await screen.findByText(/@ana2/);
  expect(insert).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Books")).toBeNull();
});

test("keeps the profile editor open after a username collision", async () => {
  const changes = { username: "taken", display_name: "Ana" };
  render(<MockedProvider addTypename={false} mocks={[
    dashboardResult([profile]),
    { request: { query: UPDATE_PROFILE, variables: { id: 7, changes } },
      result: { errors: [{ message: "duplicate", extensions: { code: "constraint-violation" } }] } },
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Edit public profile" }));
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "Taken" } });
  fireEvent.click(screen.getByText("Save profile"));
  expect(await screen.findByText(/username is taken/)).toBeInTheDocument();
  expect(screen.getByDisplayValue("taken")).toBeInTheDocument();
});

test("updates the share link when the username changes", async () => {
  const changes = { username: "flora", display_name: "Ana" };
  render(<MockedProvider addTypename={false} mocks={[
    dashboardResult([{ ...profile, avatar_url: "https://example.com/avatar.jpg" }]),
    { request: { query: UPDATE_PROFILE, variables: { id: 7, changes } },
      result: { data: { update_users: { affected_rows: 1 } } } },
    dashboardResult([{ ...profile, ...changes }]),
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Edit public profile" }));
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "flora" } });
  expect(screen.queryByLabelText(/photo/i)).toBeNull();
  fireEvent.click(screen.getByText("Save profile"));
  await screen.findByText(/@flora/);
  expect(screen.getByText("@flora")).toHaveAttribute("href", "/u/flora");
  fireEvent.click(screen.getByRole("button", { name: "Share public profile" }));
  const whatsapp = new URL(screen.getByText("WhatsApp").closest("a").href);
  expect(whatsapp.origin).toBe("https://wa.me");
  expect(whatsapp.searchParams.get("text")).toBe(window.location.origin + "/u/flora");
  fireEvent.click(screen.getByText("Copy link"));
  expect(await screen.findByText(window.location.origin + "/u/flora")).toBeInTheDocument();
});

test("combines search, visibility and price order and restores categories", async () => {
  show([{ ...profile, gifts: profile.gifts.map((gift, i) => ({ ...gift, price: i ? "8" : "120" })) }]);
  fireEvent.change(await screen.findByLabelText("Search gifts"), { target: { value: "FICTION" } });
  fireEvent.click(screen.getByRole("button", { name: "List view" }));
  expect(screen.getByText("Book 1").closest("section")).toHaveClass("list-view");
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Sort by price" }));
  fireEvent.click(screen.getByRole("option", { name: "Low to high" }));
  expect(screen.getByLabelText("Sort by price").closest(".gift-filter")).toHaveClass("active");
  expect(screen.getAllByText(/^Book [12]$/)[0]).toHaveTextContent("Book 2");
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Visibility" }));
  fireEvent.click(screen.getByRole("option", { name: "Private" }));
  expect(screen.queryByText("Book 1")).toBeNull();
  expect(screen.getByText("Book 2")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search gifts"), { target: { value: "absent" } });
  expect(screen.getByText(/No matches/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Clear filters"));
  expect(screen.getByText("2 items")).toBeInTheDocument();
});

function HistoryControls() {
  const navigate = useNavigate();
  const location = useLocation();
  return <>
    <output data-testid="url">{location.pathname}{location.search}</output>
    <button onClick={() => navigate(-1)}>Browser back</button>
    <button onClick={() => navigate(1)}>Browser forward</button>
  </>;
}

test("Back returns to the dashboard before login and Forward restores the category", () => {
  render(<MockedProvider><MemoryRouter initialEntries={["/sign-in", "/dashboard"]}>
    <HistoryControls /><Homepage profile={profile} />
  </MemoryRouter></MockedProvider>);
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Books"));
  expect(screen.getByTestId("url")).toHaveTextContent("/dashboard?category=Books");
  fireEvent.change(screen.getByLabelText("Search gifts"), { target: { value: "fiction" } });
  fireEvent.click(screen.getByText("Browser back"));
  expect(screen.getByTestId("url").textContent).toBe("/dashboard");
  expect(screen.getByText("2 items")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Browser forward"));
  expect(screen.getByText("Book 1")).toBeInTheDocument();
  fireEvent.click(screen.getByText("← Categories"));
  expect(screen.getByTestId("url").textContent).toBe("/dashboard");
});

test("a direct public category link keeps the profile and unrelated parameters", () => {
  const user = { ...profile, display_name: "Ana Silva", gifts: [{ ...profile.gifts[0], category: "Café & Tea" }] };
  render(<MockedProvider><MemoryRouter initialEntries={["/u/ana?ref=share&category=Caf%C3%A9+%26+Tea"]}>
    <HistoryControls /><Homepage profile={user} readOnly />
  </MemoryRouter></MockedProvider>);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("🎁 Ana’s wishlist");
  expect(screen.getByText("Book 1")).toBeInTheDocument();
  fireEvent.click(screen.getByText("← Categories"));
  expect(screen.getByTestId("url").textContent).toBe("/u/ana?ref=share");
  fireEvent.click(screen.getByText("Café & Tea"));
  expect(screen.getByTestId("url").textContent).toBe("/u/ana?ref=share&category=Caf%C3%A9+%26+Tea");
});

const generated = { ...profile, username: "wish-0123456789abcdef", display_name: "Gift lover" };

test("suggests the Google name privately until the owner confirms", async () => {
  vi.mocked(useUser).mockReturnValue({ user: { fullName: "Ana Lima" } });
  const changes = { username: "analima", display_name: "Ana Lima" };
  const save = vi.fn(() => ({ data: { update_users: { affected_rows: 1 } } }));
  render(<MockedProvider addTypename={false} mocks={[
    dashboardResult([generated]),
    { request: { query: UPDATE_PROFILE, variables: { id: 7, changes } }, result: save },
    dashboardResult([{ ...generated, ...changes }]),
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  expect(await screen.findByLabelText("Display name")).toHaveValue("Ana Lima");
  expect(screen.getByLabelText("Username")).toHaveValue("analima");
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Draft" } });
  fireEvent.click(screen.getByText("Cancel"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Edit public profile" }));
  expect(screen.getByLabelText("Display name")).toHaveValue("Ana Lima");
  fireEvent.click(screen.getByText("Save profile"));
  await screen.findByText(/@analima/);
  expect(save).toHaveBeenCalledTimes(1);
});

test("uses linked Google details if the Clerk name is empty", async () => {
  vi.mocked(useUser).mockReturnValue({ user: { externalAccounts: [
    { provider: "google", firstName: "Ana", lastName: "Lima" },
  ] } });
  show([generated]);
  expect(await screen.findByLabelText("Display name")).toHaveValue("Ana Lima");
});

test("leaves customized names alone", async () => {
  vi.mocked(useUser).mockReturnValue({ user: { fullName: "Ana Lima" } });
  show([{ ...profile, display_name: "Aninha" }]);
  fireEvent.click(await screen.findByRole("button", { name: "Edit public profile" }));
  expect(screen.getByLabelText("Display name")).toHaveValue("Aninha");
});

afterEach(() => vi.mocked(useUser).mockReset());

test.each([false, true])("replaces a legacy link with the saved name (taken: %s)", async taken => {
  const owner = { ...generated, display_name: "Adelle Anik" };
  const username = taken ? "adelleanik2" : "adelleanik";
  const request = name => ({ query: CLAIM_HANDLE, variables: {
    id: owner.user_id, previous: owner.username, username: name,
  } });
  render(<MockedProvider addTypename={false} mocks={[
    dashboardResult([owner]),
    ...(taken ? [{ request: request("adelleanik"), result: { errors: [
      { message: "duplicate", extensions: { code: "constraint-violation" } },
    ] } }] : []),
    { request: request(username), result: { data: { update_users: { affected_rows: 1 } } } },
    dashboardResult([{ ...owner, username }]),
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  expect(await screen.findByText("@" + username)).toHaveAttribute("href", "/u/" + username);
  fireEvent.click(screen.getByRole("button", { name: "Share public profile" }));
  fireEvent.click(screen.getByText("Copy link"));
  await screen.findByText(window.location.origin + "/u/" + username);
  fireEvent.click(screen.getByRole("button", { name: "Edit public profile" }));
  expect(screen.getByLabelText("Username")).toHaveValue(username);
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "New Name" } });
  expect(screen.getByLabelText("Username")).toHaveValue("newname");
});

test("reuses a photo across category navigation and releases it on leaving the list", async () => {
  const image_url = "/api/photo?id=" + "a".repeat(24) + "-" + "b".repeat(32);
  const fetchPhoto = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["photo"]) });
  const revoke = vi.fn();
  const original = URL;
  vi.stubGlobal("URL", class extends original {
    static createObjectURL() { return "blob:gift"; }
    static revokeObjectURL = revoke;
  });
  vi.stubGlobal("fetch", fetchPhoto);
  try {
    const { unmount } = render(<MockedProvider mocks={[]}>
      <MemoryRouter><Homepage profile={{ ...profile, gifts: [{ ...profile.gifts[0], image_url }] }} /></MemoryRouter>
    </MockedProvider>);
    const photo = () => document.querySelector('img[src="blob:gift"]');
    await waitFor(() => expect(photo()).toBeInTheDocument());
    fireEvent.click(screen.getByText("Books"));
    expect(photo()).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Categories/));
    expect(photo()).toBeInTheDocument();
    expect(fetchPhoto).toHaveBeenCalledTimes(1);
    expect(revoke).not.toHaveBeenCalled();
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:gift");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("renames only the selected category without changing gift visibility", async () => {
  const refetch = renderCategories([{
    request: { query: CHANGE_CATEGORY, variables: {
      where: { category: { _eq: "Books" }, id: { _in: [1, 2] } },
      changes: { category: "Stories" },
    } },
    result: { data: { update_presents: { affected_rows: 2 } } },
  }]);
  fireEvent.click(screen.getByLabelText("Rename Books"));
  const input = screen.getByLabelText("Category name");
  fireEvent.change(input, { target: { value: "  " } });
  fireEvent.click(screen.getByText("Save"));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a category name");
  fireEvent.change(input, { target: { value: " Stories " } });
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("prevents merging categories and allows canceling in list view", async () => {
  show([{ ...profile, gifts: [...profile.gifts, { ...profile.gifts[0], id: 3, category: "Art" }] }]);
  fireEvent.click(await screen.findByLabelText("List view"));
  fireEvent.click(screen.getByLabelText("Rename Books"));
  fireEvent.change(screen.getByLabelText("Category name"), { target: { value: " art " } });
  fireEvent.click(screen.getByText("Save"));
  expect(screen.getByRole("alert")).toHaveTextContent("already exists");
  fireEvent.click(screen.getByText("Cancel"));
  expect(screen.getByText("Books")).toBeInTheDocument();
});

test.each([false, true])("toggles category visibility independently of individual gifts (hidden: %s)", async hidden => {
  const refetch = vi.fn().mockResolvedValue({});
  const owner = { ...profile, gifts: profile.gifts.map(item => ({ ...item, category_hidden: hidden })) };
  render(<MockedProvider addTypename={false} mocks={[{
    request: { query: CHANGE_CATEGORY, variables: {
      where: { category: { _eq: "Books" }, id: { _in: [1, 2] } },
      changes: { category_hidden: !hidden },
    } },
    result: { data: { update_presents: { affected_rows: 2 } } },
  }]}><MemoryRouter><Homepage profile={owner} refetch={refetch} /></MemoryRouter></MockedProvider>);
  const action = hidden ? "Show" : "Hide";
  fireEvent.click(screen.getByLabelText(action + " Books"));
  expect(refetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(action + " category"));
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
});

test("keeps the dashboard usable before category permissions are installed", async () => {
  render(<MockedProvider addTypename={false} mocks={[
    { request: { query: MY_DASHBOARD }, result: { errors: [
      { message: "field category_hidden not found", extensions: { code: "validation-failed" } },
    ] } },
    { request: { query: LEGACY_DASHBOARD }, result: { data: { users: [profile] } } },
  ]}><MemoryRouter><DashboardPage /></MemoryRouter></MockedProvider>);
  fireEvent.click(await screen.findByLabelText("Hide Books"));
  expect(await screen.findByText("Category visibility is not available yet.")).toBeInTheDocument();
});

test("explains missing category visibility write access without exposing request details", async () => {
  const refresh = renderCategories([{
    request: { query: CHANGE_CATEGORY, variables: {
      where: { category: { _eq: "Books" }, id: { _in: [1, 2] } },
      changes: { category_hidden: true },
    } },
    result: { errors: [{
      message: "field 'category_hidden' not found in type: 'presents_set_input' private-details",
      extensions: { code: "validation-failed" },
    }] },
  }]);
  fireEvent.click(screen.getByLabelText("Hide Books"));
  fireEvent.click(screen.getByText("Hide category"));
  const warning = await screen.findByRole("alert");
  expect(warning).toHaveTextContent("UPDATE permission for presents.category_hidden");
  expect(warning).not.toHaveTextContent("private-details");
  expect(refresh).not.toHaveBeenCalled();
});
