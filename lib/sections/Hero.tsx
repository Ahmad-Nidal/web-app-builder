export interface HeroProps {
  id: string;
  heading?: string;
  subheading?: string;
  buttonLabel?: string;
  buttonHref?: string;
  imageUrl?: string;
  imageAlt?: string;
  align?: "center" | "start";
}

export function Hero({ id, heading = "", subheading = "", buttonLabel = "", buttonHref = "", imageUrl = "", imageAlt = "", align = "center" }: HeroProps) {
  const centered = align === "center";
  return (
    <section
      data-node={id}
      className="px-6 py-20 md:py-28"
      style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--c-primary) 10%, var(--c-bg)) 0%, var(--c-bg) 100%)" }}
    >
      <div className={`mx-auto flex max-w-5xl flex-col gap-10 ${imageUrl && !centered ? "md:flex-row md:items-center" : ""}`}>
        <div className={`flex flex-1 flex-col gap-5 ${centered ? "items-center text-center" : "items-start text-start"}`}>
          <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-6xl">{heading}</h1>
          {subheading && <p className="max-w-2xl text-lg opacity-80">{subheading}</p>}
          {buttonLabel && (
            <a
              href={buttonHref || "#"}
              className="inline-block px-7 py-3 font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
              style={{ background: "var(--c-primary)", borderRadius: "var(--radius)", boxShadow: "0 10px 24px -10px var(--c-primary)" }}
            >
              {buttonLabel}
            </a>
          )}
        </div>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={imageAlt} className={`w-full flex-1 object-cover shadow-xl ${centered ? "max-h-96" : "max-h-80"}`} style={{ borderRadius: "var(--radius)" }} />
        )}
      </div>
    </section>
  );
}
