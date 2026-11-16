import { Employee } from "@/types/employee";
export const AdminContentVariants = {
    home: 'home',
    tickets: 'support-tickets',
    properties: 'properties',
    bookings: 'bookings',
    users: 'users',
    staff: 'staff',
    admin_changes: 'admin-changes',
    articles: 'articles',
    documents: 'documents',
}
export type AdminContentVariantsType = typeof AdminContentVariants;

export interface AdminContentProps {
    variant?: AdminContentVariantsType[keyof AdminContentVariantsType];
    className?: string;
    employeeData: Employee | null;
}
export interface AdminContentComponents {
    className?: string;
    employeeData: Employee | null;
}
