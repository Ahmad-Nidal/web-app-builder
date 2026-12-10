export interface CollectionItemProps {
  id: string;
  item: { id: string; data: Record<string, unknown> } | null;
  titleField?: string;
  textField?: string;
  imageField?: string;
  backHref?: string;
}

export function CollectionItem({ id, item, titleField = "", textField = "", imageField = "", backHref = "" }: CollectionItemProps) {
  if (!item) {
    return (
      <section data-node={id} className="px-6 py-20 text-center">
        <p className="opacity-60">This item was not found.</p>
      </section>
    );
  }
  const title = String(item.data[titleField] ?? "");
  const image = imageField ? String(item.data[imageField] ?? "") : "";
  return (
    <article data-node={id} className="px-6 py-16">
      <div className="mx-auto max-w-3xl">
        {backHref && (
          <a href={backHref} className="mb-6 inline-block text-sm hover:underline" style={{ color: "var(--c-primary)" }}>
            ← Back
          </a>
        )}
        <h1 className="mb-6 text-4xl font-bold">{title}</h1>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={title} className="mb-6 max-h-[28rem] w-full object-cover" style={{ borderRadius: "var(--radius)" }} />
        )}
        {textField && <p className="whitespace-pre-line text-lg leading-relaxed opacity-90">{String(item.data[textField] ?? "")}</p>}
      </div>
    </article>
  );
}
