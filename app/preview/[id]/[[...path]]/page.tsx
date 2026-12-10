// Live preview of a project page. Renders the same section components that the
// exported app uses, with data from the project's SQLite database.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { FONT_STACKS, matchRoute } from "@/lib/core/routes";
import { getEntry, listEntries } from "@/lib/data/entries";
import { getDraft, getProject, projectDb, projectExists } from "@/lib/server/store";
import { Navbar } from "@/lib/sections/Navbar";
import { Hero } from "@/lib/sections/Hero";
import { Features } from "@/lib/sections/Features";
import { CollectionList } from "@/lib/sections/CollectionList";
import { CollectionItem } from "@/lib/sections/CollectionItem";
import { detailFields } from "@/lib/sections/catalog";
import { Form } from "@/lib/sections/Form";
import { Footer } from "@/lib/sections/Footer";
import { PreviewBridge } from "./PreviewBridge";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function PreviewPage({ params, searchParams }: PageProps<"/preview/[id]/[[...path]]">) {
  await connection();
  const { id, path = [] } = await params;
  const { edit, draft } = await searchParams;
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(id) || !projectExists(id)) notFound();

  // ?draft=... shows the AI proposal saved by /api/projects/[id]/draft, without applying it.
  const doc = (draft && getDraft(id)) || getProject(id);
  const match = matchRoute(doc.pages, "/" + path.join("/"));
  const db = projectDb(id);
  const collection = (cid: unknown) => doc.collections.find((c) => c.id === cid) ?? null;

  const style = {
    "--c-primary": doc.theme.primary,
    "--c-bg": doc.theme.background,
    "--c-text": doc.theme.text,
    "--radius": `${doc.theme.radius}px`,
    background: doc.theme.background,
    color: doc.theme.text,
    fontFamily: FONT_STACKS[doc.theme.font],
  } as React.CSSProperties;

  return (
    <div dir={doc.dir} lang={doc.lang} style={style} className="flex min-h-screen flex-col">
      <PreviewBridge prefix={`/preview/${id}`} edit={edit === "1"} />
      {!match ? (
        <p className="p-10 text-center opacity-60">No page uses this address.</p>
      ) : (
        match.page.sections.map((section) => {
          const s = section.settings as any;
          const col = collection(s.collectionId);
          switch (section.type) {
            case "Navbar":
              return <Navbar key={section.id} id={section.id} {...s} />;
            case "Hero":
              return <Hero key={section.id} id={section.id} {...s} />;
            case "Features":
              return <Features key={section.id} id={section.id} {...s} />;
            case "CollectionList":
              return (
                <CollectionList
                  key={section.id}
                  id={section.id}
                  {...s}
                  lang={doc.lang}
                  items={col && col.publicRead ? listEntries(db, col.id, s.limit || 12) : []}
                />
              );
            case "CollectionItem":
              return (
                <CollectionItem
                  key={section.id}
                  id={section.id}
                  {...s}
                  lang={doc.lang}
                  details={detailFields(col, s)}
                  item={col && col.publicRead && match.params.id ? getEntry(db, col.id, match.params.id) : null}
                />
              );
            case "Form":
              return <Form key={section.id} id={section.id} {...s} collection={col} action={`/api/projects/${id}/submit/${col?.id}`} />;
            case "Footer":
              return <Footer key={section.id} id={section.id} {...s} />;
            default:
              return null;
          }
        })
      )}
    </div>
  );
}
