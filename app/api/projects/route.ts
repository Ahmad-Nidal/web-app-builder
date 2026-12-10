import { body, json, route } from "@/lib/server/http";
import { createProject, listProjects } from "@/lib/server/store";

export const GET = route(async () => json({ projects: listProjects() }));

export const POST = route(async (request: Request) => {
  const { name, description, aiInstructions } = await body(request);
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const doc = createProject(text(name, 80) || "My project", {
    description: text(description, 2000),
    aiInstructions: text(aiInstructions, 4000),
  });
  return json({ project: doc }, 201);
});
