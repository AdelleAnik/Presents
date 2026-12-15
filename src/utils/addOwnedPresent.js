import { gql } from '@apollo/client';

// Hasura restricts users.select to the signed-in Clerk account.
const MY_PROFILE = gql`
  query MyProfile {
    users(limit: 2) { user_id }
  }
`;

export async function addOwnedPresent(client, addPresent, fields) {
  const { data } = await client.query({ query: MY_PROFILE, fetchPolicy: 'no-cache' });
  const profiles = data?.users;
  if (profiles?.length !== 1 || !Number.isInteger(profiles[0]?.user_id)) {
    throw new Error('Expected one linked profile');
  }
  return addPresent({ variables: { gift: { ...fields, owner_id: profiles[0].user_id } } });
}
