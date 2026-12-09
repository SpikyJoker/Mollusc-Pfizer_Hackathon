import logo from "@/assets/logo-nobg-notext.png";
import { Link } from "react-router-dom";
import { Layers3, ScanLine, Files } from "lucide-react";
import { PageNav, PageNavItem } from "./ui/pagenav";
import { Typography } from "./ui/typography";

export default function Header({
  area = "scan",
  scanPath = "/",
}: {
  area?: "scan" | "library" | "findings";
  scanPath?: string;
}) {
  return (
    <header className="w-full shrink-0 border-b border-accent-200 bg-background">
      <div className="mx-auto flex w-full items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
        <Link
          to="/"
          aria-label="Mollusc home"
          className="flex shrink-0 items-center gap-2 font-display font-extrabold"
        >
          <img src={logo} alt="" className="w-8 sm:w-12" />
          <Typography variant="h4" asChild>
            <span className="hidden md:inline">Mollusc</span>
          </Typography>
        </Link>
        <nav aria-label="Workspace pages" className="min-w-0">
          <PageNav
            collapseOnMobile={false}
            className="m-0! list-none gap-1 bg-transparent p-0! sm:gap-5 [&>li]:m-0!"
          >
            {(
              [
                { to: "/", label: "Scan", area: "scan", Icon: ScanLine },
                {
                  to: "/collate-findings",
                  label: "Collate findings",
                  area: "library",
                  Icon: Layers3,
                },
                {
                  to: "/findings",
                  label: "View findings",
                  area: "findings",
                  Icon: Files,
                },
              ] as const
            ).map((item) => (
              <PageNavItem key={item.to} lineunder={false}>
                <Typography variant="h4" asChild>
                  <Link
                    to={item.area === "scan" ? scanPath : item.to}
                    aria-current={area === item.area ? "page" : undefined}
                    className="flex min-h-10 items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-1 sm:px-2 transition-colors hover:text-secondary aria-[current=page]:border-secondary aria-[current=page]:text-secondary"
                  >
                    <item.Icon
                      size={18}
                      aria-hidden="true"
                      className="hidden sm:block"
                    />
                    {item.label}
                  </Link>
                </Typography>
              </PageNavItem>
            ))}
          </PageNav>
        </nav>
      </div>
    </header>
  );
}
