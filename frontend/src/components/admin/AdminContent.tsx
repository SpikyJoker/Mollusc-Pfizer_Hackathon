import AdminHome from "./AdminHome";
import BookingManagement from "./bookings/BookingManagement";
import StaffManagement from "./staff/StaffManagement";
import TicketManagement from "./tickets/TicketManagement";
import UserManagement from "./users/UserManagement";
import AdminChanges from "./admin_changes/AdminChanges";
import Properties from "./properties/Properties";
import { AdminContentProps } from "./types/AdminContent";
import AdminArticles from "./articles/AdminArticles";
import AdminDocuments from "./documents/AdminDocuments";

const AdminContent = ({ variant, className, employeeData }: AdminContentProps) => {
    switch (variant) {
        case 'tickets':
            return <TicketManagement employeeData={employeeData} className={className} />;
        case 'properties':
            return <Properties employeeData={employeeData} className={className} />;
        case 'bookings':
            return <BookingManagement employeeData={employeeData} className={className} />;
        case 'users':
            return <UserManagement employeeData={employeeData} className={className} />;
        case 'newsletter':
            // Placeholder for newsletter management
            return <div className={className}>Newsletter Management</div>;
        case 'staff':
            return <StaffManagement employeeData={employeeData} className={className} />;
        case 'admin_changes':
            return <AdminChanges employeeData={employeeData} className={className} />;
        case 'articles':
            return <AdminArticles employeeData={employeeData} className={className} />;
        case 'documents':
            return <AdminDocuments employeeData={employeeData} className={className} />;
        default: // 'home'
            // Fallback to home if no variant is provided or if the variant is not recognized
            return <AdminHome employeeData={employeeData} className={className} />;
    }

}
export default AdminContent;