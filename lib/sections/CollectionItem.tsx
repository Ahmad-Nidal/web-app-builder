export interface CollectionItemProps {
  id: string;
  item: { id: string; data: Record<string, unknown> } | null;
  titleField?: string;
  textField?: string;
  imageField?: string;
  backHref?: string;
  /** The collection's other fields, shown under the text as "label: value". */
  details?: { key: string; label: string }[];
  /** Site language, for the few fixed words this section shows. */
  lang?: string;
}

const WORDS = {
  en: { back: "← Back", notFound: "This item was not found.", yes: "Yes", no: "No" },
  ar: { back: "→ رجوع", notFound: "لم يتم العثور على هذا العنصر.", yes: "نعم", no: "لا" },
};

export function CollectionItem({ id, item, titleField = "", textField = "", imageField = "", backHref = "", details = [], lang = "en" }: CollectionItemProps) {
  const words = lang.startsWith("ar") ? WORDS.ar : WORDS.en;
  if (!item) {
    return (
      <section data-node={id} className="px-6 py-20 text-center">
        <p className="opacity-60">{words.notFound}</p>
      </section>
    );
  }
  const title = String(item.data[titleField] ?? "");
  const image = imageField ? String(item.data[imageField] ?? "") : "";
  const show = (value: unknown) => (value === true ? words.yes : value === false ? words.no : String(value ?? ""));
  const rows = details.filter((d) => show(item.data[d.key]) !== "");
  return (
    <article data-node={id} className="px-6 py-16">
      <div className="mx-auto max-w-3xl">
        {backHref && (
          <a href={backHref} className="mb-6 inline-block text-sm hover:underline" style={{ color: "var(--c-primary)" }}>
            {words.back}
          </a>
        )}
        <h1 className="mb-6 text-4xl font-bold">{title}</h1>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={title} className="mb-6 max-h-[28rem] w-full object-cover" style={{ borderRadius: "var(--radius)" }} />
        )}
        {textField && <p className="mb-6 whitespace-pre-line text-lg leading-relaxed opacity-90">{String(item.data[textField] ?? "")}</p>}
        {rows.length > 0 && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 border-t border-black/10 pt-6">
            {rows.map((d) => (
              <div key={d.key} className="contents">
                <dt className="font-semibold">{d.label}</dt>
                <dd className="whitespace-pre-line opacity-90">{show(item.data[d.key])}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}
