import { Button } from '@/components/ui/button';
import logo from '@/assets/logo-nobg.png';
import { useAuth } from '@/context/AuthContext';
import { PageNav, PageNavItem, PageNavItemLink } from '@/components/ui/pagenav';
import { useNavigate } from 'react-router-dom';

const Header = () => {
    const {isAuthenticated, isEmployee} = useAuth();
    const navigate = useNavigate();

    return (
    <header className="bg-background text-white p-4 flex justify-start items-center w-full border-b-2 border-border">
        {isAuthenticated && isEmployee ? (
            <Button type='button' variant="outline" className="mr-2" onClick={() => navigate('/admin')}>Admin Dashboard</Button>
        ) : (
        <a href="/" className="text-white">
            <img src={logo} alt="logo" className="w-40 mr-2" aria-label="Logo for Rosla Technologies"/>
        </a>)}
        <PageNav className="ml-auto z-[52]" id="main-header-nav" aria-label = "Main navigation">
            <PageNavItem aria-label = "Home">
                <PageNavItemLink href="/home">Home</PageNavItemLink>
            </PageNavItem>
            <PageNavItem aria-label = "Articles">
                <PageNavItemLink href="/articles">Articles</PageNavItemLink>
            </PageNavItem>
            <PageNavItem aria-label = "Calculator" dropdown={<>
                <PageNavItem aria-label = "Carbon Calculator" lineunder={false}>
                    <PageNavItemLink href="/calculators/carbon-footprint"> Carbon Footprint</PageNavItemLink>
                </PageNavItem>
                <PageNavItem aria-label = "Energy Calculator" lineunder={false}>
                    <PageNavItemLink href="/calculators/energy-usage">Energy Usage</PageNavItemLink>
                </PageNavItem>
                {/* if user is logged in they should be able to navigate to the trends easily */}
                {/* <PageNavItem lineunder={false}>
                    <PageNavItemLink href="/calculators/energy-usage">Installations</PageNavItemLink>
                </PageNavItem> */}
                </>
            }>
                <PageNavItemLink  href="/calculators">Calculators</PageNavItemLink>
            </PageNavItem>
            <PageNavItem aria-label = "Bookings" dropdown={<>
                <PageNavItem aria-label = "Consultations" lineunder={false}>
                    <PageNavItemLink href="/bookings/consultations">Consultations</PageNavItemLink>
                </PageNavItem>
                <PageNavItem aria-label = "Installations" lineunder={false}>
                    <PageNavItemLink href="/bookings/installations">Installations</PageNavItemLink>
                </PageNavItem>
                </>
            }>
                <PageNavItemLink href='/bookings'>Bookings</PageNavItemLink>
            </PageNavItem>
            {isAuthenticated ? (
                <>
                <PageNavItem aria-label = "Account" lineunder={false}>
                    <PageNavItemLink href="/account">
                        <svg className="text-charcoal dark:text-accent"xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 -960 960 960" fill='currentColor'><path d="M234-276q51-39 114-61.5T480-360t132 22.5T726-276q35-41 54.5-93T800-480q0-133-93.5-226.5T480-800t-226.5 93.5T160-480q0 59 19.5 111t54.5 93m246-164q-59 0-99.5-40.5T340-580t40.5-99.5T480-720t99.5 40.5T620-580t-40.5 99.5T480-440m0 360q-83 0-156-31.5T197-197t-85.5-127T80-480t31.5-156T197-763t127-85.5T480-880t156 31.5T763-763t85.5 127T880-480t-31.5 156T763-197t-127 85.5T480-80m0-80q53 0 100-15.5t86-44.5q-39-29-86-44.5T480-280t-100 15.5-86 44.5q39 29 86 44.5T480-160m0-360q26 0 43-17t17-43-17-43-43-17-43 17-17 43 17 43 43 17m0 300"/></svg>
                    </PageNavItemLink>
                </PageNavItem>
                </>
            ) : (
                <>
                <PageNavItem lineunder={false}>
                    <Button type='button' variant="default" onClick={() => navigate('/login')}>Login</Button>
                </PageNavItem>
                <PageNavItem lineunder={false}>
                    <Button type='button' variant="outline" onClick={() => navigate('/register')}>Register</Button>
                </PageNavItem>
                </>
            )}
        </PageNav>
    </header>
    );
}

export default Header;