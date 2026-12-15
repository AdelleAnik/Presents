import { render, screen } from "@testing-library/react";
import { MockedProvider } from "@apollo/client/testing";
import { MemoryRouter } from "react-router-dom";
import DashboardPage, { MY_DASHBOARD } from "./DashboardPage";

jest.mock("@clerk/clerk-react", () => ({ UserButton: () => null }));

const profile = { user_id: 7, username: "ana", display_name: "Ana", gifts: [{ id: 1 }, { id: 2 }] };

function show(users) {
  const mock = { request: { query: MY_DASHBOARD }, result: { data: { users } } };
  render(<MockedProvider mocks={[mock]} addTypename={false}>
    <MemoryRouter><DashboardPage /></MemoryRouter>
  </MockedProvider>);
}

test("shows the linked profile and count", async () => {
  show([profile]);
  expect(await screen.findByText(/@ana.*2 gifts/)).toBeInTheDocument();
});

test("does not display ambiguous results", async () => {
  show([profile, profile]);
  expect(await screen.findByRole("alert")).toHaveTextContent("Multiple profiles");
  expect(screen.queryByText("Ana")).toBeNull();
});
