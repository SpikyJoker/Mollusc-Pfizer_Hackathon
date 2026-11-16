import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Alert, AlertProps } from '@/components/ui/alert';
import LoadingSpinner from '@/components/ui/loading-indicator';
import { Container } from '@/components/ui/container';
import { AccountData } from '@/types/account';
import {PageNavItem, PageNav, PageNavItemLink} from '@/components/ui/pagenav';
import AdminContent from '@/components/admin/AdminContent';
import { AdminContentComponents, AdminContentVariants } from '@/components/admin/types/AdminContent';
import { Employee } from '@/types/employee';
const Admin = () => {
    //Basic check to see if the user should be able to access the page
    const { user, isAuthenticated, isEmployee } = useAuth();
    if (!isAuthenticated && !isEmployee) {
        window.location.href = '/';
        return <LoadingSpinner />;
    }
    const [authenticationErrorMessage, setAuthenticationErrorMessage] = React.useState<string | undefined>(undefined);
    const location = useLocation();
    const pathnameParts = location.pathname.split("/");
    const lastPart = pathnameParts.pop();
    const [employeeData, setEmployeeData] = React.useState<Employee>({} as Employee);
    const userSelectedContent = (!lastPart || lastPart === "admin")
      ? ""
      : lastPart;

    //Backend call to ensure the user is an employee and also what employee abilities they have
    useEffect(() => {
        const fetchUserData = async () => {
            try {
                const response = await fetch(`http://localhost:8000/users/${user?.user_id}`);
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                // Check if the user is an employee
                if (!data.is_employee) {
                    // Redirect to home page if not an employee
                    window.location.href = '/';
                }
            } catch (error) {
                console.error('Error fetching user data:', error);
                setAuthenticationErrorMessage('Failed to verify user permissions');
            }
        };

        const fetchEmployeeData = async () => {
            let data = {} as Employee;
            try {
                const response = await fetch(`http://localhost:8000/admin/employees/${user?.user_id}`);
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                data = await response.json();
            }
            catch (error) {
                console.error('Error fetching employee data:', error);
                setAuthenticationErrorMessage('Failed to fetch employee data');
            }
            return data
        }
        const initialize = async () => {
            await fetchUserData();
        }
        initialize();
    }, [user?.user_id]);

    
    

    
    return (
        <div className="flex flex-col items-center gap-8 w-full">
            {authenticationErrorMessage? (
                <>
                    <Alert className='w-full' variant="error" title="Error" description={authenticationErrorMessage} />
                    <Button variant="default" onClick={() => window.location.href = '/'}>Return to homepage</Button>
                </>
            ):
            <Container className="flex flex-col md:flex-row gap-4 p-2 sm:p-8 items-end w-full text-accent">
                <div id="sidebar" className="flex flex-col gap-8 p-2 sm:p-8 w-fit items-end mb-auto">
                    <PageNav className="gap-2 w-fit md:flex-col z-[51]" id="account-sidebar-nav">
                        {Object.entries(AdminContentVariants).map(([key, value]) => (
                            <PageNavItem
                                key={key}
                                className={`text-nowrap ${userSelectedContent === key ? '' : 'opacity-80'}`}
                            >
                                <PageNavItemLink href={`/admin/${key}`}>
                                    <Typography variant="h4">{value.charAt(0).toUpperCase() + value.slice(1)}</Typography>
                                </PageNavItemLink>
                            </PageNavItem>
                        ))}
                    </PageNav>
                </div>
                <AdminContent className='w-full' variant={userSelectedContent} employeeData={employeeData}/>
            </Container>
            }
        </div>
    );
}

export default Admin;