// app/routes/auth.$.jsx
// Catch-all auth route — handles OAuth initiation + callback

import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  return null;
};
