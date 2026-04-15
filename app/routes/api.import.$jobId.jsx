// app/routes/api.import.$jobId.jsx
// GET /api/import/:jobId — poll the status of an import job

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";

export const loader = async ({ request, params }) => {
  const { session } = await authenticate.admin(request);
  const { jobId } = params;

  if (!jobId) {
    return json({ error: "Job ID required" }, { status: 400 });
  }

  const job = await prisma.importJob.findFirst({
    where: { id: jobId, shop: session.shop },
  });

  if (!job) {
    return json({ error: "Job not found" }, { status: 404 });
  }

  return json({
    jobId: job.id,
    status: job.status,       // pending / running / done / failed
    total: job.total,
    completed: job.completed,
    failed: job.failed,
    errors: job.errors || [],
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
};
