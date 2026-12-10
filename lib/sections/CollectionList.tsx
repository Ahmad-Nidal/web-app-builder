export interface CollectionListProps {
  id: string;
  heading?: string;
  items: { id: string; data: Record<string, unknown> }[];
  titleField?: string;
  textField?: string;
  imageField?: string;
  detailPath?: string;
  /** Site language, for the fixed "nothing here yet" text. */
  lang?: string;
}

export function CollectionList({ id, heading = "", items, titleField = "", textField = "", imageField = "", detailPath = "", lang = "en" }: CollectionListProps) {
  return (
    <section data-node={id} className="px-6 py-16">
      <div className="mx-auto max-w-5xl">
        {heading && <h2 className="mb-10 text-center text-3xl font-bold">{heading}</h2>}
        {items.length === 0 ? (
          <p className="text-center opacity-60">{lang.startsWith("ar") ? "لا يوجد شيء هنا بعد." : "Nothing here yet."}</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const title = String(item.data[titleField] ?? "");
              const image = imageField ? String(item.data[imageField] ?? "") : "";
              const card = (
                <>
                  {image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={title} className="mb-4 h-44 w-full object-cover" style={{ borderRadius: "var(--radius)" }} />
                  )}
                  <h3 className="mb-2 text-lg font-semibold">{title}</h3>
                  {textField && <p className="line-clamp-3 opacity-80">{String(item.data[textField] ?? "")}</p>}
                </>
              );
              return (
                <li key={item.id} className="border border-black/10 p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg" style={{ borderRadius: "var(--radius)" }}>
                  {detailPath ? (
                    <a href={`${detailPath.replace(/\/$/, "")}/${item.id}`} className="block hover:opacity-80">
                      {card}
                    </a>
                  ) : (
                    card
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
