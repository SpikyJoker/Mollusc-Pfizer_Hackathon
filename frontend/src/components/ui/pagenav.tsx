import { Typography } from "@/components/ui/typography";
import * as React from "react";
import { useState, useId } from "react";
import { cn } from "@/lib/utils";

function PageNav({
  className,
  id,
  collapseOnMobile = true,
  ...props
}: React.ComponentProps<"ul"> & { id?: string; collapseOnMobile?: boolean }) {
  // Generate a unique ID for this nav if none provided
  const uniqueId = useId();
  const navId = id || uniqueId;

  const openMobileNav = () => {
    // Only target the mobile nav with matching ID
    const mobileNav = document.querySelector(`[data-pagenav-id="${navId}"]`);
    mobileNav?.classList.toggle("hidden");
    mobileNav?.classList.toggle("flex");
  };

  return (
    <>
      <Typography
        variant="ul"
        data-slot="pagenav"
        className={cn(
          "bg-background text-accent flex-row gap-6 p-2",
          collapseOnMobile ? "hidden md:flex" : "flex",
          className,
        )}
        {...props}
      />
      {collapseOnMobile && (
        <div className={cn("relative md:hidden", className)}>
          <button
            className="p-2 h-16 bg-background text-accent rounded-md"
            aria-label="Open navigation menu"
            data-slot="burger-menu"
            type="button"
            onClick={openMobileNav}
          >
            <svg
              className="w-10"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 -960 960 960"
            >
              <path d="M120-240v-80h720v80zm0-200v-80h720v80zm0-200v-80h720v80z" />
            </svg>
          </button>
          <Typography
            variant="ul"
            className={cn(
              "hidden w-48 flex-col right-0 text-accent absolute gap-2 p-2 bg-background shadow-lg rounded-md items-center",
            )}
            data-slot="pagenav-mobile"
            data-pagenav-id={navId}
          >
            {props.children}
          </Typography>
        </div>
      )}
    </>
  );
}
type PageNavItemProps = {
  lineunder?: boolean;
  dropdown?: React.ReactNode;
};

function PageNavItem({
  className,
  dropdown,
  lineunder = true,
  ...props
}: React.ComponentProps<"li"> & PageNavItemProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const toggleDropdown = () => {
    if (dropdown) {
      setIsDropdownOpen(!isDropdownOpen);
    }
  };

  return (
    <Typography variant="p" asChild>
      <li
        data-slot="pagenav-item"
        className={cn(
          "flex flex-col relative group hover:opacity-90 h-fit w-full md:w-fit",
          className,
        )}
        onClick={toggleDropdown}
      >
        <div className="flex items-center justify-between w-full">
          {props.children}
          {dropdown && (
            <svg
              fill="currentColor"
              className={cn(
                "ml-1 text-accent duration-300 transition-transform h-4 w-4",
                isDropdownOpen ? "rotate-0" : "-rotate-90",
                "group-hover:opacity-80",
              )}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 960 960"
            >
              <path d="M480 616L240 376l56-56 184 184 184-184 56 56z" />
            </svg>
          )}
        </div>

        {lineunder && (
          <div className="h-0.5 bg-accent w-full mt-1 group-hover:opacity-60 " />
        )}

        {dropdown && (
          <div className="md:absolute md:top-0 md:left-0 md:pt-12">
            <Typography
              variant="ul"
              data-slot="pagenav-dropdown"
              className={cn(
                "flex-col gap-3 h-fit w-full md:w-fit bg-background shadow-lg rounded-md p-2 z-10",
                isDropdownOpen
                  ? "flex"
                  : "hidden group-hover:flex group-focus:flex group-focus-within:flex",
              )}
            >
              {dropdown}
            </Typography>
          </div>
        )}
      </li>
    </Typography>
  );
}

function PageNavItemLink({ className, ...props }: React.ComponentProps<"a">) {
  return (
    <a
      data-slot="pagenav-link"
      tabIndex={0}
      className={cn(
        "leading-none transition-transform duration-500 group-hover:translate-x-0.5 hover:translate-x-1 p-1 w-full text-nowrap",
        className,
      )}
      {...props}
    />
  );
}

export { PageNav, PageNavItem, PageNavItemLink };
