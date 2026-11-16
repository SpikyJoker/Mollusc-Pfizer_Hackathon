import { AccessRights, PermissionLevel, fetchAccessRightByRole, fetchManageableAccessRights } from "@/components/admin/types/access_rights";
import { Employee } from "@/types/employee";
import { User } from "@/types/user";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";

// Define the permission requirement for admin content
export interface AdminContentAccess {
  requiredPermission: PermissionLevel;
  allowedRoles?: string[]; // Optional specific roles that can access this content
  description?: string;    // Optional description for the permission requirement
}

// Define the return type for the hasAccess function
export interface AccessCheckResult {
  hasAccess: boolean;
  reason?: string;
}

// Define the admin context type
interface AdminContextType {
  // User access information
  userPermission: PermissionLevel | null;
  userAccessRights: AccessRights | null;
  manageablePermissions: AccessRights[];
  isLoading: boolean;
  error: string | null;
  
  // Access control functions
  hasAccess: (requiredAccess: AdminContentAccess) => AccessCheckResult;
  hasAccessToRoute: (path: string) => boolean;
  refreshAccessRights: () => Promise<void>;
  
  // Admin user details
  adminDetails: Employee | null;
}

// Create the context with default values
const AdminContext = createContext<AdminContextType>({
  userPermission: null,
  userAccessRights: null,
  manageablePermissions: [],
  isLoading: true,
  error: null,
  
  hasAccess: () => ({ hasAccess: false }),
  hasAccessToRoute: () => false,
  refreshAccessRights: async () => {},
  
  adminDetails: null
});

// Route to permission mapping
// This helps control which routes require which permission levels
export const routePermissions: Record<string, AdminContentAccess> = {
  "/admin": { requiredPermission: PermissionLevel.SUPPORT },
  "/admin/dashboard": { requiredPermission: PermissionLevel.SUPPORT },
  "/admin/users": { requiredPermission: PermissionLevel.MANAGER },
  "/admin/articles": { requiredPermission: PermissionLevel.WRITER },
  "/admin/documents": { requiredPermission: PermissionLevel.LEGAL },
  "/admin/installations": { requiredPermission: PermissionLevel.SERVICER },
  "/admin/consultations": { requiredPermission: PermissionLevel.SALES },
  "/admin/tickets": { requiredPermission: PermissionLevel.SUPPORT },
  "/admin/settings": { requiredPermission: PermissionLevel.ADMIN },
  "/admin/permissions": { requiredPermission: PermissionLevel.ADMIN },
  "/admin/logs": { requiredPermission: PermissionLevel.ADMIN },
  "/admin/changes": { requiredPermission: PermissionLevel.MANAGER },
};

// Create the provider component
interface AdminProviderProps {
  children: ReactNode;
}

export function AdminProvider({ children }: AdminProviderProps) {
  const { user, isAuthenticated, isEmployee } = useAuth();
  const [userPermission, setUserPermission] = useState<PermissionLevel | null>(null);
  const [userAccessRights, setUserAccessRights] = useState<AccessRights | null>(null);
  const [manageablePermissions, setManageablePermissions] = useState<AccessRights[]>([]);
  const [adminDetails, setAdminDetails] = useState<Employee | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const location = useLocation();
  const navigate = useNavigate();

  // Fetch user's access rights on initial load and when user changes
  useEffect(() => {
    const loadAccessRights = async () => {
      // Reset state first
      setIsLoading(true);
      setError(null);

      // Only proceed if user is authenticated and is an employee
      if (!isAuthenticated || !isEmployee || !user) {
        setUserPermission(null);
        setUserAccessRights(null);
        setManageablePermissions([]);
        setAdminDetails(null);
        setIsLoading(false);
        return;
      }

      try {
        // Fetch admin details from backend
        const adminResponse = await axios.get(`http://localhost:8000/admin/details/${user.user_id}`);
        const adminData = adminResponse.data;
        
        // Set the admin details
        setAdminDetails(adminData);
        
        // Determine the user's permission level from the role
        if (adminData.role) {
          // Get detailed access rights for this role
          const accessRights = await fetchAccessRightByRole(adminData.role);
          
          if (accessRights) {
            setUserPermission(accessRights.level);
            setUserAccessRights(accessRights);
            
            // Get permissions this user can manage
            const manageable = await fetchManageableAccessRights(accessRights.level);
            setManageablePermissions(manageable);
          } else {
            throw new Error(`No access rights defined for role: ${adminData.role}`);
          }
        } else {
          // Default to CUSTOMER level if no role is assigned
          setUserPermission(PermissionLevel.CUSTOMER);
          setUserAccessRights(null);
          setManageablePermissions([]);
        }
      } catch (err) {
        console.error("Error fetching admin access rights:", err);
        setError("Failed to load access rights. Please try again.");
        
        // Fallback to basic employee access if API fails
        if (isEmployee) {
          setUserPermission(PermissionLevel.SUPPORT);
        } else {
          setUserPermission(PermissionLevel.CUSTOMER);
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadAccessRights();
  }, [user, isAuthenticated, isEmployee]);

  // Check current route on location change
  useEffect(() => {
    if (!isLoading && userPermission) {
      // Check if the current route requires permissions the user doesn't have
      const currentPath = location.pathname;
      
      // If we're in any admin route, check permissions
      if (currentPath.startsWith("/admin")) {
        let hasRouteAccess = false;
        
        // Find the most specific matching route permission
        const matchingRoutes = Object.keys(routePermissions)
          .filter(route => currentPath.startsWith(route))
          .sort((a, b) => b.length - a.length); // Sort by length, longest (most specific) first
          
        if (matchingRoutes.length > 0) {
          const accessReq = routePermissions[matchingRoutes[0]];
          const accessCheck = hasAccess(accessReq);
          hasRouteAccess = accessCheck.hasAccess;
          
          if (!hasRouteAccess) {
            // Redirect to admin dashboard or login if no access
            console.warn(`Access denied to ${currentPath}: ${accessCheck.reason}`);
            navigate('/admin/dashboard');
          }
        } else {
          // If no specific route permissions found, allow access
          // You might want to change this to deny by default
          hasRouteAccess = true;
        }
      }
    }
  }, [location, userPermission, isLoading]);

  // Function to check if user has access to specific admin content
  const hasAccess = (requiredAccess: AdminContentAccess): AccessCheckResult => {
    // Not authenticated or not an employee
    if (!isAuthenticated || !isEmployee) {
      return { 
        hasAccess: false, 
        reason: 'User is not authenticated or not an employee' 
      };
    }
    
    // Still loading permissions
    if (isLoading) {
      return { 
        hasAccess: false, 
        reason: 'Still loading permissions' 
      };
    }
    
    // No permission level set
    if (!userPermission) {
      return { 
        hasAccess: false, 
        reason: 'User has no permission level assigned' 
      };
    }
    
    // Allow access if user has ADMIN permission (highest level)
    if (userPermission === PermissionLevel.ADMIN) {
      return { hasAccess: true };
    }
    
    // If specific roles are required, check user's role
    if (requiredAccess.allowedRoles && requiredAccess.allowedRoles.length > 0) {
      if (!adminDetails?.position || !requiredAccess.allowedRoles.includes(adminDetails.position)) {
        return {
          hasAccess: false,
          reason: `User's role is not in the allowed roles list: ${requiredAccess.allowedRoles.join(', ')}`
        };
      }
    }
    
    // Permission level check
    const permissionLevels = Object.values(PermissionLevel);
    const requiredLevel = permissionLevels.indexOf(requiredAccess.requiredPermission);
    const userLevel = permissionLevels.indexOf(userPermission);
    
    // Higher index means higher permission in the PermissionLevel enum
    if (userLevel >= requiredLevel) {
      return { hasAccess: true };
    }
    
    return {
      hasAccess: false,
      reason: `User's permission level (${userPermission}) is lower than required (${requiredAccess.requiredPermission})`
    };
  };

  // Function to check route access
  const hasAccessToRoute = (path: string): boolean => {
    if (!path.startsWith('/admin')) {
      return true; // Non-admin routes are allowed
    }
    
    // Find the most specific matching route
    const matchingRoutes = Object.keys(routePermissions)
      .filter(route => path.startsWith(route))
      .sort((a, b) => b.length - a.length);
      
    if (matchingRoutes.length > 0) {
      const routeAccess = routePermissions[matchingRoutes[0]];
      return hasAccess(routeAccess).hasAccess;
    }
    
    // If no specific route found, allow by default (or you could deny by default)
    return true;
  };

  // Function to refresh access rights (useful after role changes)
  const refreshAccessRights = async (): Promise<void> => {
    setIsLoading(true);
    try {
      if (user && isEmployee && adminDetails?.position) {
        // Re-fetch access rights for current role
        const accessRights = await fetchAccessRightByRole(adminDetails.position);
        if (accessRights) {
          setUserPermission(accessRights.level);
          setUserAccessRights(accessRights);
          
          // Update manageable permissions
          const manageable = await fetchManageableAccessRights(accessRights.level);
          setManageablePermissions(manageable);
        }
      }
    } catch (err) {
      console.error("Error refreshing access rights:", err);
      setError("Failed to refresh access rights");
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <AdminContext.Provider 
      value={{
        userPermission,
        userAccessRights,
        manageablePermissions,
        isLoading,
        error,
        hasAccess,
        hasAccessToRoute,
        refreshAccessRights,
        adminDetails
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

// Custom hook to use the admin context
export const useAdmin = () => useContext(AdminContext);

// Higher-Order Component for protecting admin components
export function withAdminAccess<P extends object>(
  Component: React.ComponentType<P>,
  accessRequirement: AdminContentAccess
) {
  return (props: P) => {
    const { hasAccess, isLoading } = useAdmin();
    const accessResult = hasAccess(accessRequirement);
    
    if (isLoading) {
      return <div>Loading access rights...</div>;
    }
    
    if (!accessResult.hasAccess) {
      return (
        <div className="p-4 text-center">
          <h3>Access Denied</h3>
          <p>{accessResult.reason || "You don't have permission to view this content."}</p>
        </div>
      );
    }
    
    return <Component {...props} />;
  };
}
