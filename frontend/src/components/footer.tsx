import { Typography } from "@/components/ui/typography";
import logo from "@/assets/logo-nobg-notext.png";

import { PageNavItem, PageNavItemLink } from "@/components/ui/pagenav";

const Footer = () => {
  return (
    <footer
      className="bg-accent text-background 
    dark:bg-background-darker dark:text-accent 
    p-4 justify-start items-center w-full grid grid-cols-2 sm:grid-rows-3 md:grid-rows-2"
      style={{ gridTemplateColumns: "0.5fr 1fr", gridTemplateRows: "1fr 1fr" }}
    >
      <img
        src={logo}
        alt="logo"
        className="hidden sm:inline-block col-start-1 row-start-1 w-24 rounded-sm"
      />
      {/* <div className="col-start-1 col-span-2 sm:col-span-1 sm:col-start-2 row-start-1 flex-col flex w-full sm:w-fit ml-auto justify-start items-center">
        <Typography variant="h2" className="text-2xl">Certifications</Typography>
        <div className="flex flex-row justify-start items-center gap-2">
          <a
            className="bg-white text-black h-16"
            href="/placeholderAccreditation"
          >
            Placeholder for admin to add to
          </a>
        </div>
      </div> */}
      <Typography
        variant="h4"
        className="col-span-2 md:col-start-1 md:row-start-2"
      >
        © 2025 All rights reserved, Mollusc
      </Typography>
      <nav className="grid gap-4 col-start-1 col-span-2 md:col-start-2 row-start-2">
        <Typography
          variant="ul"
          className="flex flex-wrap justify-center md:justify-end items-center w-full gap-4"
        >
          <PageNavItem lineunder={false}>
            <PageNavItemLink href="/Contact">Cookie Policy</PageNavItemLink>
          </PageNavItem>
          <PageNavItem lineunder={false}>
            <PageNavItemLink href="/Legal?document=terms-and-conditions">
              Terms & conditions
            </PageNavItemLink>
          </PageNavItem>
          <PageNavItem lineunder={false}>
            <PageNavItemLink href="/Legal?document=privacy-policy">
              Privacy Policy
            </PageNavItemLink>
          </PageNavItem>
          <PageNavItem lineunder={false}>
            <PageNavItemLink href="/Legal">All Legal Documents</PageNavItemLink>
          </PageNavItem>
          <PageNavItem lineunder={false}>
            <PageNavItemLink href="/Contact">Contact us</PageNavItemLink>
          </PageNavItem>
        </Typography>
      </nav>
    </footer>
  );
};

export default Footer;
