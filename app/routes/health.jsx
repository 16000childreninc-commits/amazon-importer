// app/routes/health.jsx
// Health check endpoint for Railway / load balancers

export const loader = () => {
  return new Response(
    JSON.stringify({
      status: "ok",
      timestamp: new Date().toISOString(),
      app: "amazon-importer",
    }),
    {
      headers: { "Content-Type": "application/json" },
    }
  );
};
