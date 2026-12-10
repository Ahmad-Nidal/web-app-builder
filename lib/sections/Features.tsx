export interface FeaturesProps {
  id: string;
  heading?: string;
  items?: { title: string; text: string }[];
}

export function Features({ id, heading = "", items = [] }: FeaturesProps) {
  return (
    <section data-node={id} className="px-6 py-16">
      <div className="mx-auto max-w-5xl">
        {heading && <h2 className="mb-10 text-center text-3xl font-bold">{heading}</h2>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <div
              key={i}
              className="border border-black/10 border-t-4 p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              style={{ borderRadius: "var(--radius)", borderTopColor: "var(--c-primary)" }}
            >
              <h3 className="mb-2 text-lg font-semibold" style={{ color: "var(--c-primary)" }}>
                {item.title}
              </h3>
              <p className="opacity-80">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
