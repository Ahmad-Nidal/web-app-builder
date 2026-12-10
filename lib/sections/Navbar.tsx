export interface NavbarProps {
  id: string;
  brand?: string;
  links?: { label: string; href: string }[];
}

export function Navbar({ id, brand = "", links = [] }: NavbarProps) {
  return (
    <header data-node={id} className="border-b border-black/10">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        {/* A plain link on purpose: this section also renders inside the builder preview and the exported app. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="text-lg font-bold" style={{ color: "var(--c-primary)" }}>
          {brand}
        </a>
        <ul className="flex flex-wrap gap-5 text-sm">
          {links.map((link, i) => (
            <li key={i}>
              <a href={link.href || "#"} className="hover:underline">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
