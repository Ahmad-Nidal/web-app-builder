import { body, json, route } from "@/lib/server/http";
import { createProject, listProjects } from "@/lib/server/store";

export const GET = route(async () => json({ projects: listProjects() }));

export const POST = route(async (request: Request) => {
  const { name } = await body(request);
  const doc = createProject(typeof name === "string" && name.trim() ? name.trim().slice(0, 80) : "My project");
  return json({ project: doc }, 201);
});
