import axios from 'axios';

export enum PermissionLevel {
  CUSTOMER = 'CUSTOMER',
  SUPPORT = 'SUPPORT',
  SERVICER = 'SERVICER',
  SALES = 'SALES',
  WRITER = 'WRITER',
  LEGAL = 'LEGAL',
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN'
}

export interface AccessRights {
  role: string;
  level: PermissionLevel;
  canManage: PermissionLevel[];
  description: string;
}

// This is the static (fallback) version of our permission structure
export const StaticAccessRights: Record<string, AccessRights> = {
  SUPPORT: {
    role: 'Support',
    level: PermissionLevel.SUPPORT,
    canManage: [PermissionLevel.CUSTOMER],
    description: 'Customer support staff who can view and manage customer tickets'
  },
  SERVICER: {
    role: 'Servicer',
    level: PermissionLevel.SERVICER,
    canManage: [PermissionLevel.CUSTOMER],
    description: 'Field technician who performs installations and consultations'
  },
  SALES: {
    role: 'Sales',
    level: PermissionLevel.SALES,
    canManage: [PermissionLevel.CUSTOMER],
    description: 'Sales representative who manages customer relationships and quotes'
  },
  WRITER: {
    role: 'Content Writer',
    level: PermissionLevel.WRITER,
    canManage: [],
    description: 'Content writer who manages articles and educational content'
  },
  LEGAL: {
    role: 'Legal',
    level: PermissionLevel.LEGAL,
    canManage: [PermissionLevel.CUSTOMER, PermissionLevel.WRITER, PermissionLevel.SALES, PermissionLevel.SUPPORT, PermissionLevel.SERVICER],
    description: 'Legal team member who oversees terms, conditions, and compliance'
  },
  MANAGER: {
    role: 'Manager',
    level: PermissionLevel.MANAGER,
    canManage: [
      PermissionLevel.CUSTOMER, 
      PermissionLevel.SUPPORT, 
      PermissionLevel.SERVICER, 
      PermissionLevel.SALES,
      PermissionLevel.WRITER
    ],
    description: 'Department manager who oversees team members and operations'
  },
  ADMIN: {
    role: 'Administrator',
    level: PermissionLevel.ADMIN,
    canManage: [
      PermissionLevel.CUSTOMER, 
      PermissionLevel.SUPPORT, 
      PermissionLevel.SERVICER, 
      PermissionLevel.SALES,
      PermissionLevel.WRITER,
      PermissionLevel.LEGAL,
      PermissionLevel.MANAGER
    ],
    description: 'System administrator with full access to all system features'
  }
};

// This is our working permissions object, initially set to the static version
// It will be updated from the API when fetchAccessRights is called
export let AccessRight: Record<string, AccessRights> = { ...StaticAccessRights };

// API functions to fetch access rights from the backend
export const fetchAccessRights = async (): Promise<Record<string, AccessRights>> => {
  try {
    const response = await axios.get('http://localhost:8000/access-rights/');
    AccessRight = response.data;
    return response.data;
  } catch (error) {
    console.error('Error fetching access rights:', error);
    // Fall back to static version if API call fails
    return StaticAccessRights;
  }
};

export const fetchAccessRightByRole = async (role: string): Promise<AccessRights | undefined> => {
  try {
    const response = await axios.get(`http://localhost:8000/access-rights/${role}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching access right for role ${role}:`, error);
    // Fall back to static version if API call fails
    return StaticAccessRights[role.toUpperCase()];
  }
};

export const fetchManageableAccessRights = async (level: PermissionLevel): Promise<AccessRights[]> => {
  try {
    const response = await axios.get(`http://localhost:8000/access-rights/user/${level}/manageable`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching manageable access rights for level ${level}:`, error);
    // Fall back to static calculation
    return getAvailablePermissions(level);
  }
};

// Type alias for AccessRights for backward compatibility with existing code
export type Permission = AccessRights;
export const Permissions = AccessRight;

export const getPermissionByLevel = (level: PermissionLevel): Permission | undefined => {
  return Object.values(AccessRight).find(p => p.level === level);
};

export const getPermissionByRole = (role: string): Permission | undefined => {
  console.log("Fetching permission by role:", role);
  console.log("possible roles:", Object.keys(AccessRight));
  return AccessRight[role];
};

export const canManagePermission = (managerLevel: PermissionLevel, targetLevel: PermissionLevel): boolean => {
  // Users can't change their own permission level
  if (managerLevel === targetLevel) return false;
  
  // Get the permission object for the manager
  const managerPermission = getPermissionByLevel(managerLevel);
  
  // If we can't find the permission, they can't manage anyone
  if (!managerPermission) return false;
  
  // Check if the manager can manage the target permission level
  return managerPermission.canManage.includes(targetLevel);
};

export const getAvailablePermissions = (userLevel: PermissionLevel): Permission[] => {
  const userPermission = getPermissionByLevel(userLevel);
  if (!userPermission) return [];
  
  // Return all permissions that the user can manage
  return Object.values(AccessRight).filter(permission => 
    userPermission.canManage.includes(permission.level)
  );
};

// Initialize permissions from the API when this module is imported
fetchAccessRights().catch(err => 
  console.warn("Failed to initialize access rights from API. Using static definitions.", err)
);