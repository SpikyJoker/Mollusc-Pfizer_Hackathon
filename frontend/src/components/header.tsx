import { Button } from "@/components/ui/button";
import logo from "@/assets/logo-nobg-notext.png";
import { useAuth } from "@/context/AuthContext";
import { PageNav, PageNavItem, PageNavItemLink } from "@/components/ui/pagenav";
import { useNavigate } from "react-router-dom";

const Header = () => {
  const navigate = useNavigate();

  return (
    <header className="bg-background text-white p-4 flex justify-start items-center w-full border-b-2 border-border">
      <a href="/" className="text-white">
        <img
          src={logo}
          alt="logo"
          className="w-20 mr-2"
          aria-label="Logo for Mollusc"
        />
      </a>
      <PageNav
        className="ml-auto z-[52]"
        id="main-header-nav"
        aria-label="Main navigation"
      >
        <PageNavItem aria-label="Home">
          <PageNavItemLink onClick={() => navigate("/home")}>
            Home
          </PageNavItemLink>
        </PageNavItem>
      </PageNav>
    </header>
  );
};

export default Header;
