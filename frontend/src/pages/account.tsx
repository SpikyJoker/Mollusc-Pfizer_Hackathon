// The goal of this page is to allow a user to manage their account and their usage of the website (consultations, properties, calculator results, etc.)

//mock a user account 
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Container } from "../components/ui/container";
import AccountContentCard from "@/components/account-content-card";
import { AccountContentCardProps } from "@/components/account-content-card";
import { useAuth } from "@/context/AuthContext";
import { PageNav, PageNavItem, PageNavItemLink } from "@/components/ui/pagenav";
import { Typography } from "@/components/ui/typography";
import LoadingSpinner from "@/components/ui/loading-indicator";
import ErrorMessage from "@/components/error-message";
import axios from "axios";
import { AccountData } from "@/types/account";
import { toast } from "sonner"; // Adding toast import
import { Button } from "@/components/ui/button";

const Account = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const selectedClasses = "active";
    const unselectedClasses = "text-muted-foreground opacity-75";
    const { user, isAuthenticated } = useAuth();
    const [accountData, setAccountData] = useState<AccountData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        
        const fetchAccountData = async () => {
            try {
                const userId = user?.user_id;
                
                if (!userId) {
                    setError("User ID not found. Please log in again.");
                    setLoading(false);
                    return;
                }
                
                const response = await axios.get<AccountData>(`http://localhost:8000/account/${userId}`);
                setAccountData(response.data);
            } catch (err) {
                console.error("Error fetching account data:", err);
                setError("Failed to load account data. Please try again later.");
                toast.error("Failed to load account data", {
                    description: "Please try again later."
                });
            } finally {
                setLoading(false);
            }
        };
        
        fetchAccountData();
    }, [isAuthenticated, navigate, user]);

    const pathnameParts = location.pathname.split("/");
    const lastPart = pathnameParts.pop();
    const userSelectedContent = (!lastPart || lastPart === "account")
      ? "account-overview"
      : lastPart;


    if (loading) {
        return (
            <Container className="flex justify-center items-center min-h-[50vh]">
                <LoadingSpinner className="w-16 h-16" />
            </Container>
        );
    }

    if (error) {
        return (
            <Container className="flex gap-4 justify-center items-center min-h-[50vh]">
                <ErrorMessage 
                    message={error}
                    linkText="Return to homepage"
                    linkHref="/"
                />
                <Button 
                    variant="destructive" 
                    onClick={() => {
                        // Clear local storage/session data
                        localStorage.clear();
                        sessionStorage.clear();
                        // Redirect to login
                        window.location.href = '/home';
                    }}
                >
                    Sign Out
                </Button>
            </Container>
        );
    }

    return (
        <Container className="flex flex-col-reverse md:flex-row gap-4 p-2 sm:p-8 items-start">
            <AccountContentCard 
                variant={userSelectedContent as AccountContentCardProps['variant']} 
                className="w-full"
                accountData={accountData}
            />
            <div id="sidebar" className="flex flex-col gap-8 p-2 sm:p-8 md:w-fit w-full items-end">
                <PageNav className="gap-2 w-fit md:flex-col" id="account-sidebar-nav">
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'account-overview' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/account-overview">
                            <Typography variant="h4">Account Overview</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'properties' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/properties">
                            <Typography variant="h4">Properties</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'calculator' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/calculator">
                            <Typography variant="h4">Calculator</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'bookings' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/bookings">
                            <Typography variant="h4">Bookings</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                    {/* <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'newsletter' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/newsletter">
                            <Typography variant="h4">Newsletter</Typography>
                        </PageNavItemLink>
                    </PageNavItem> */}
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'help-and-support' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/help-and-support">
                            <Typography variant="h4">Help and Support</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                    <PageNavItem
                        className={`text-nowrap ${userSelectedContent === 'settings' ? selectedClasses : unselectedClasses}`}
                    >
                        <PageNavItemLink href="/account/settings">
                            <Typography variant="h4">Settings</Typography>
                        </PageNavItemLink>
                    </PageNavItem>
                </PageNav>
            </div>
        </Container>
    );
};

export default Account;