import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { BRAND_LOGO_URL, BRAND_NAME, BRAND_NAME_UPPER } from "../../../shared/brand";

type HeaderLink = {
  href: string;
  label: string;
};

type PublicSiteHeaderProps = {
  links: HeaderLink[];
  adminHref?: string | null;
};

export default function PublicSiteHeader({ links, adminHref }: PublicSiteHeaderProps) {
  const allLinks = adminHref ? [...links, { href: adminHref, label: "Admin" }] : links;

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/85 backdrop-blur">
      <div className="container flex h-16 items-center justify-between gap-4">
        <a href="/" className="flex items-center gap-3 text-slate-700" aria-label={BRAND_NAME}>
          <img src={BRAND_LOGO_URL} alt={BRAND_NAME} className="h-10 w-auto object-contain sm:h-11" />
          <span className="hidden text-[11px] font-semibold tracking-[0.24em] text-slate-700 lg:inline-block">
            {BRAND_NAME_UPPER}
          </span>
        </a>

        <nav className="hidden items-center gap-6 md:flex">
          {allLinks.map(link => (
            <a key={`${link.href}-${link.label}`} href={link.href} className="text-sm text-muted-foreground hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="rounded-full bg-white/80" aria-label="Abrir navegación">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[85vw] max-w-xs border-l border-black/5 bg-white/95 px-1">
              <SheetHeader className="pt-8">
                <SheetTitle className="text-left text-sm font-semibold tracking-[0.24em] text-slate-700">
                  <span className="flex items-center gap-3">
                    <img src={BRAND_LOGO_URL} alt={BRAND_NAME} className="h-10 w-auto object-contain" />
                    <span>{BRAND_NAME_UPPER}</span>
                  </span>
                </SheetTitle>
                <SheetDescription className="text-left">
                  Navega por el sitio, consulta tours y accede a tu cuenta.
                </SheetDescription>
              </SheetHeader>
              <nav className="mt-4 flex flex-col gap-2 px-4 pb-6">
                {allLinks.map(link => (
                  <SheetClose asChild key={`${link.href}-${link.label}`}>
                    <a
                      href={link.href}
                      className="rounded-2xl border border-black/5 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
                    >
                      {link.label}
                    </a>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
