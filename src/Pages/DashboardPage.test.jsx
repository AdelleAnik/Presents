import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MockedProvider } from "@apollo/client/testing";
import { MemoryRouter } from "react-router-dom";
import { gql } from "@apollo/client";
import Homepage, { DELETE_PRESENT } from "./Homepage";
import { ADD_PRESENT, UPDATE_PRESENT } from "../Components/AddItemForm";
import DashboardPage, { MY_DASHBOARD } from "./DashboardPage";

jest.mock("@clerk/clerk-react", () => ({ UserButton: () => null }));

jest.mock("canvas-confetti", () => jest.fn());
jest.mock("../Animations/GiftSpinner", () => () => null);

const profile = { user_id: 7, username: "ana", display_name: "Ana", gifts: [1, 2].map(id => ({
  id, category: "Books", name: "Book " + id, price: "20", description: "Fiction",
  image_url: "", url: "https://example.com", is_public: id === 1,
})) };

function show(users) {
  const mock = { request: { query: MY_DASHBOARD }, result: { data: { users } } };
  render(<MockedProvider mocks={[mock]} addTypename={false}>
    <MemoryRouter><DashboardPage /></MemoryRouter>
  </MockedProvider>);
}

test("shows the linked profile and count", async () => {
  show([profile]);
  expect(await screen.findByText(/@ana.*2 gifts/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Books"));
  expect(screen.getByText("Private")).toBeInTheDocument();
  expect(screen.getByText("Public")).toBeInTheDocument();
  fireEvent.click(screen.getAllByLabelText("Edit gift")[0]);
  expect(screen.getByLabelText("Show on my public profile")).toBeChecked();
});

test("does not display ambiguous results", async () => {
  show([profile, profile]);
  expect(await screen.findByRole("alert")).toHaveTextContent("Multiple profiles");
  expect(screen.queryByText("Ana")).toBeNull();
});

function renderList(mocks) {
  const refetch = jest.fn().mockResolvedValue({});
  render(<MockedProvider mocks={mocks} addTypename={false}>
    <Homepage profile={profile} refetch={refetch} />
  </MockedProvider>);
  fireEvent.click(screen.getByText("Books"));
  return refetch;
}

test("adds a private gift linked to the current profile", async () => {
  const fields = { category: "Books", name: "New", price: "10", description: "Test", url: "https://example.com", image_url: "" };
  const refetch = renderList([
    { request: { query: gql`query MyProfile { users(limit: 2) { user_id } }` },
      result: { data: { users: [{ user_id: 7 }] } } },
    { request: { query: ADD_PRESENT, variables: { gift: { ...fields, owner_id: 7, is_public: false } } },
      result: { data: { insert_presents: { affected_rows: 1, returning: [] } } } },
  ]);
  fireEvent.click(screen.getByLabelText("Add gift"));
  for (const key of ["name", "price", "description", "url"]) {
    fireEvent.change(document.querySelector('input[name="' + key + '"]'), { target: { value: fields[key] } });
  }
  fireEvent.click(screen.getByText("Add"));
  await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
});

test("changes visibility without sending owner or primary key as edits", async () => {
  const { id, ...changes } = profile.gifts[0];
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
  const confirm = jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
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
