import { MediaImage } from "../../_shared";
import type { CvDocument } from "../data/cv-document";

const contactLinkClass =
  "inline-flex min-h-11 items-center text-sm font-medium wrap-anywhere underline-offset-4 hover:underline focus-visible:underline print:min-h-0";

/**
 * The CV's header: the name as the page's heading, the headline, then the location, the email
 * address and the web links, with the person's photo beside them when there is a usable one. In
 * print a link's own address follows its label, since paper cannot be clicked, and the photo is
 * sized for paper. A photo whose file cannot be loaded leaves nothing in its place.
 */
export function CvHeader({ header }: { readonly header: CvDocument["header"] }) {
  const hasContacts = header.location !== null || header.email !== null || header.links.length > 0;
  return (
    <header className="flex items-start gap-5 sm:gap-8 print:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-6 print:gap-3">
        <div className="flex flex-col gap-3 print:gap-1">
          <h1 className="type-title">{header.name}</h1>
          <p className="type-lead">{header.headline}</p>
        </div>
        {hasContacts ? (
          <ul
            aria-label="Contacts"
            className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 print:flex-row print:flex-wrap print:gap-x-6"
          >
            {header.location === null ? null : (
              <li className="flex min-h-11 items-center text-sm text-muted-foreground print:min-h-0">
                {header.location}
              </li>
            )}
            {header.email === null ? null : (
              <li>
                <a href={header.email.href} className={contactLinkClass}>
                  {header.email.address}
                </a>
              </li>
            )}
            {header.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} rel="me noopener" className={contactLinkClass}>
                  {link.label}
                  <span className="hidden font-normal text-muted-foreground print:inline">
                    &nbsp;{link.url}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {header.photo === null ? null : (
        <MediaImage
          image={header.photo}
          preload
          sizes="(min-width: 768px) 10.5rem, (min-width: 640px) 9rem, 6.5rem"
          slot="cv-photo"
          className="h-auto w-26 shrink-0 rounded-xl bg-muted object-cover sm:w-36 md:w-42 print:w-31"
        />
      )}
    </header>
  );
}
