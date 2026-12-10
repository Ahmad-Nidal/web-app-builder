import { Editor } from "@/components/editor/Editor";

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  // ?build=1 comes from the new-project form: open the AI chat and draft a first version.
  const { build } = await searchParams;
  return <Editor id={id} build={build === "1"} />;
}
