import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  LucideSearch, 
  LucidePlus, 
  LucideEdit, 
  LucideShield, 
  LucideCheck, 
  LucideX,
  LucideAlertTriangle
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { Alert } from '@/components/ui/alert';
import { 
  PermissionLevel, 
  canManagePermission, 
  getPermissionByLevel, 
  getPermissionByRole, 
  getAvailablePermissions,
  AccessRights,  
  
} from '@/components/admin/types/access_rights';
import { AdminContentProps } from '../types/AdminContent';
import { Employee as EmployeeBase, EmployeeStatus } from '@/types/employee';
import { User } from '@/types/user';
import { ChangeType } from '@/types/admin-change';
interface Employee extends EmployeeBase {
  user: User | null;
}

const StaffManagement: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [currentUserPermission, setCurrentUserPermission] = useState<PermissionLevel>(PermissionLevel.CUSTOMER);

  // Fetch employees data
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setLoading(true);
        // Get employees from the API
        const response = await axios.get('http://localhost:8000/admin/employees/');
        setEmployees(response.data);
        setFilteredEmployees(response.data);
        
        // Set the current user's permission level
        if (currentUser) {
          // Find the current user in the employees list
          const currentEmployee = response.data.find(
            (emp: Employee) => emp.user && emp.user.user_id === currentUser.user_id
          );
          
          if (currentEmployee) {
            // Get the permission level from the access rights
            const permission = getPermissionByRole(currentEmployee.access_rights);
            if (permission) {
              setCurrentUserPermission(permission.level);
              console.log(`Current user permission set to: ${permission.level}`);
            } else {
              console.warn(`Could not determine permission level for role: ${currentEmployee.access_rights}`);
            }
          } else {
            console.warn(`Current user (${currentUser.user_id}) not found in employees list`);
          }
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error fetching employees:', error);
        setChangeError('Failed to load employee data');
        setLoading(false);
      }
    };
    
    fetchEmployees();
  }, [currentUser]);
  
  // Filter employees based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredEmployees(employees);
      return;
    }
    
    const searchLower = searchTerm.toLowerCase();
    const filtered = employees.filter(employee => {
      const user = employee.user;
      if (!user) return false;
      
      return (
        user.first_name.toLowerCase().includes(searchLower) ||
        user.last_name.toLowerCase().includes(searchLower) ||
        user.email.toLowerCase().includes(searchLower) ||
        employee.position.toLowerCase().includes(searchLower) ||
        employee.access_rights.toLowerCase().includes(searchLower)
      );
    });
    
    setFilteredEmployees(filtered);
  }, [employees, searchTerm]);

  // Open the permission modal
  const openPermissionModal = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsPermissionModalOpen(true);
  };
  
  // Open the edit modal
  const openEditModal = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsEditModalOpen(true);
  };
  
  // Close modals
  const closePermissionModal = () => {
    setIsPermissionModalOpen(false);
    setSelectedEmployee(null);
  };
  
  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedEmployee(null);
  };
  
  // Update employee permission
  const updateEmployeePermission = async (newRole: string) => {
    if (!selectedEmployee || !currentUser) return;
    
    try {
      console.log ('Updating employee permission...', newRole);
      const oldRole = selectedEmployee.access_rights;
      const newPermission = getPermissionByRole(newRole);
      const oldPermission = getPermissionByRole(oldRole);
      console.log('Current user permission level:', currentUserPermission);
      console.log('New permission level:', newPermission);
      console.log('Old permission level:', oldPermission);
      
      if (!newPermission || !oldPermission) {
        setChangeError('Invalid permission role');
        setTimeout(() => setChangeSuccess(null), 3000);
        return;
      }
      
      // Check if current user has permission to update to this role
      const canUpdate = canManagePermission(currentUserPermission, newPermission.level);
      if (!canUpdate) {
        setChangeError('You do not have permission to assign this role');
        return;
      }
      
      // Make API call to update employee permissions
      await axios.put(`http://localhost:8000/admin/employees/${selectedEmployee.employee_id}/permissions`, {
        access_rights: newRole
      });
      
      // For development, update state directly
      const updatedEmployees = employees.map(employee => 
        employee.employee_id === selectedEmployee.employee_id
          ? { ...employee, access_rights: newRole }
          : employee
      );
      
      setEmployees(updatedEmployees);
      
      // Log admin change
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'Employees',
        record_id: selectedEmployee.employee_id,
        new_value: JSON.stringify({ access_rights: newRole }),
        old_value: JSON.stringify({ access_rights: oldRole }),
      });
      
      setChangeSuccess(`${selectedEmployee.user?.first_name}'s role updated to ${newPermission.role}`);
      closePermissionModal();
      
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating employee permission:', error);
      setChangeError('Failed to update employee permissions');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  
  // Update employee details
  const updateEmployeeDetails = async (employeeId: string, updatedDetails: { position: string, manager_id: string | undefined , status: EmployeeStatus}) => {
    if (!currentUser) return;
    
    try {
      const employeeToUpdate = employees.find(e => e.employee_id === employeeId);
      if (!employeeToUpdate) return;
      
      const oldDetails = {
        position: employeeToUpdate.position,
        manager_id: employeeToUpdate.manager_id,
        status: employeeToUpdate.status,
      };
      
      // Make API call to update employee details
      await axios.put(`http://localhost:8000/admin/employees/${employeeId}`, updatedDetails);
      
      // For development, update state directly
      const updatedEmployees = employees.map(employee => 
        employee.employee_id === employeeId
          ? { ...employee, ...updatedDetails }
          : employee
      );
      
      setEmployees(updatedEmployees);
      
      // Log admin change
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'Employees',
        record_id: employeeId,
        new_value: JSON.stringify(updatedDetails),
        old_value: JSON.stringify(oldDetails),
      });
      setChangeSuccess(`Employee details updated`);
      closeEditModal();
      
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating employee details:', error);
      setChangeError('Failed to update employee details');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  
  
  // Helper for role display
  const getRoleDisplay = (accessRights: string): string => {
    const permission = getPermissionByRole(accessRights);
    return permission ? permission.role : accessRights;
  };
  
  // Format last login date
  const formatLastLogin = (dateString: string | null): string => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };
  
  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading staff data...</div>;
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Staff Management</Typography>
      </div>
      
      {/* Search */}
      <div className="relative">
        <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          type="search"
          placeholder="Search staff by name, email, or role..."
          className="pl-10"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      
      {/* Success/error messages */}
      {changeSuccess && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 dark:bg-green-950 dark:border-green-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideCheck className="h-5 w-5 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-700 dark:text-green-400">{changeSuccess}</p>
            </div>
          </div>
        </div>
      )}
      
      {changeError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 dark:bg-red-950 dark:border-red-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideX className="h-5 w-5 text-red-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-400">{changeError}</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Staff table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Position</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Login</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                  <TableRow key={employee.employee_id}>
                    <TableCell>{employee.employee_id}</TableCell>
                    <TableCell>
                      {employee.user ? `${employee.user.first_name} ${employee.user.last_name}` : 'Unknown'}
                    </TableCell>
                    <TableCell>
                      {employee.user ? employee.user.email : 'Unknown'}
                    </TableCell>
                    <TableCell>{employee.position}</TableCell>
                    <TableCell>{getRoleDisplay(employee.access_rights)}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        employee.status === 'active'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                          : employee.status === 'on_leave'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                      }`}>
                        {employee.status.charAt(0).toUpperCase() + employee.status.slice(1)}
                      </span>
                    </TableCell>
                    <TableCell>{formatLastLogin(employee.last_login ?? null)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {canManagePermission(currentUserPermission, employee.access_rights as PermissionLevel) && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openPermissionModal(employee)}
                              title="Manage Permissions"
                            >
                              <LucideShield className="h-4 w-4" />
                              <span className="sr-only">Permissions</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(employee)}
                              title="Edit Details"
                            >
                              <LucideEdit className="h-4 w-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No employees found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
      
      {/* Permission Modal */}
      <Modal
        isOpen={isPermissionModalOpen}
        onClose={closePermissionModal}
        title="Manage Staff Permissions"
        size="md"
      >
        {selectedEmployee && (
          <div className="space-y-6">
            <div className="space-y-2">
              <Typography variant="h4">
                {selectedEmployee.user ? `${selectedEmployee.user.first_name} ${selectedEmployee.user.last_name}` : 'Unknown'}
              </Typography>
              <p className="text-sm text-gray-500">
                Current Role: {getRoleDisplay(selectedEmployee.access_rights)}
              </p>
            </div>
            
            <div className="border rounded-md p-4 bg-gray-50 dark:bg-gray-900">
              <h4 className="text-sm font-medium mb-2">Select New Role</h4>
              <div className="space-y-3">
                {Object.entries(getAvailablePermissions(currentUserPermission)).map(([, permission]) => (
                  <div 
                    key={permission.role} 
                    className={`p-3 border rounded-md cursor-pointer transition-colors ${
                      selectedEmployee.access_rights === permission.role 
                        ? 'border-primary bg-primary/10' 
                        : 'hover:border-gray-300 hover:bg-gray-100 dark:hover:border-gray-600 dark:hover:bg-gray-800'
                    }`}
                    onClick={() => updateEmployeePermission(permission.role.toUpperCase())}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">{permission.role}</p>
                        <p className="text-sm text-gray-500">{permission.description}</p>
                      </div>
                      {selectedEmployee.access_rights === permission.role && (
                        <LucideCheck className="h-5 w-5 text-primary" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex justify-end">
              <Button variant="outline" onClick={closePermissionModal}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Edit Employee Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        title="Edit Employee Details"
      >
        {selectedEmployee && (
          <div className="space-y-6">
            <div className="grid gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Position</label>
                <Input
                  value={selectedEmployee.position}
                  onChange={(e) => setSelectedEmployee({
                    ...selectedEmployee,
                    position: e.target.value
                  })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Manager</label>
                <select 
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={selectedEmployee.manager_id || ''}
                  onChange={(e) => setSelectedEmployee({
                    ...selectedEmployee,
                    manager_id: e.target.value || undefined
                  })}
                >
                  <option value="">No Manager</option>
                  {employees
                    .filter(e => e.employee_id !== selectedEmployee.employee_id)
                    .map(manager => (
                      <option key={manager.employee_id} value={manager.employee_id}>
                        {manager.user 
                          ? `${manager.user.first_name} ${manager.user.last_name}` 
                          : `Employee #${manager.employee_id}`}
                      </option>
                    ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select 
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={selectedEmployee.status}
                  onChange={(e) => setSelectedEmployee({
                    ...selectedEmployee,
                    status: e.target.value as EmployeeStatus
                  })}
                >
                  {Object.values(EmployeeStatus).map((status) => (
                    <option key={status} value={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={closeEditModal}>
                  Cancel
                </Button>
                <Button 
                  variant="default" 
                  onClick={() => updateEmployeeDetails(selectedEmployee.employee_id, {
                    position: selectedEmployee.position,
                    manager_id: selectedEmployee.manager_id,
                    status: selectedEmployee.status as EmployeeStatus
                  })}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StaffManagement;