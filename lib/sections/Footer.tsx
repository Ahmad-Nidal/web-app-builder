export interface FooterProps {
  id: string;
  text?: string;
  links?: { label: string; href: string }[];
}

export function Footer({ id, text = "", links = [] }: FooterProps) {
  return (
    <footer data-node={id} className="mt-auto border-t border-black/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm opacity-80">
        <p>{text}</p>
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-5">
            {links.map((link, i) => (
              <li key={i}>
                <a href={link.href || "#"} className="hover:underline">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
