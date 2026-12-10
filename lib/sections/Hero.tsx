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
    <section data-node={id} className="px-6 py-20">
      <div className={`mx-auto flex max-w-5xl flex-col gap-10 ${imageUrl && !centered ? "md:flex-row md:items-center" : ""}`}>
        <div className={`flex flex-1 flex-col gap-5 ${centered ? "items-center text-center" : "items-start text-start"}`}>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">{heading}</h1>
          {subheading && <p className="max-w-2xl text-lg opacity-80">{subheading}</p>}
          {buttonLabel && (
            <a
              href={buttonHref || "#"}
              className="inline-block px-6 py-3 font-semibold text-white"
              style={{ background: "var(--c-primary)", borderRadius: "var(--radius)" }}
            >
              {buttonLabel}
            </a>
          )}
        </div>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={imageAlt} className={`w-full flex-1 object-cover ${centered ? "max-h-96" : "max-h-80"}`} style={{ borderRadius: "var(--radius)" }} />
        )}
      </div>
    </section>
  );
}
