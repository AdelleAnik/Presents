import { addOwnedPresent } from './addOwnedPresent';

test('uses the linked numeric ID even if form data contains another ID', async () => {
  const client = { query: async () => ({ data: { users: [{ user_id: 7 }] } }) };
  const insert = jest.fn();
  await addOwnedPresent(client, insert, { name: 'Book', owner_id: 8 });
  expect(insert).toHaveBeenCalledWith({ variables: { gift: { name: 'Book', owner_id: 7 } } });
});

test.each([[], [{ user_id: 1 }, { user_id: 2 }], [{ user_id: 'text' }]].map(users => [users]))(
  'blocks insert without a unique numeric owner %j', async users => {
    const client = { query: async () => ({ data: { users } }) };
    const insert = jest.fn();
    await expect(addOwnedPresent(client, insert, {})).rejects.toThrow();
    expect(insert).not.toHaveBeenCalled();
  }
);
