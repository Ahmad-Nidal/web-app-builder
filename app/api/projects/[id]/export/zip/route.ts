// GET: exports the project and downloads it as one ZIP file (without node_modules or .env).
import { route } from "@/lib/server/http";
import { getProject } from "@/lib/server/store";
import { exportZip } from "@/lib/export/write";

export const GET = route(async (_request: Request, ctx: RouteContext<"/api/projects/[id]/export/zip">) => {
  const { id } = await ctx.params;
  getProject(id); // 404 if missing
  const zip = exportZip(id);
  return new Response(new Blob([zip as Uint8Array<ArrayBuffer>]), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${id}.zip"`,
      "Content-Length": String(zip.byteLength),
    },
  });
});
