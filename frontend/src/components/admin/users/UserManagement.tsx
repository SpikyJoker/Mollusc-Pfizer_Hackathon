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
  LucideTrash, 
  LucideUser, 
  LucideUsers,
  LucideX,
  LucideCheck,
  LucideFilter
} from 'lucide-react';
import axios, { AxiosError } from 'axios';
import { useAuth } from '@/context/AuthContext';
import UserEditModal from './UserEditModal';
import { logAdminChange } from '../utils/adminLogger';
import { User } from '@/types/user';
import { AdminContentProps } from '../types/AdminContent';
import { ChangeType, AdminChange } from '@/types/admin-change';
import { cn } from "@/lib/utils";


const UserManagement: React.FC<AdminContentProps> = ({ className }) => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'customers' | 'employees'>('all');
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);

  // Fetch users data from backend API
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        // Fetch from the backend API
        const response = await axios.get('http://localhost:8000/admin/users/');
        setUsers(response.data);
        setFilteredUsers(response.data);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching users:', error);
        setChangeError('Failed to load user data');
        setLoading(false);
        // Clear error message after 3 seconds
        setTimeout(() => setChangeError(null), 3000);
      }
    };
    
    fetchUsers();
  }, []);

  // Apply filtering
  useEffect(() => {
    let result = [...users];
    
    // Apply role filter
    if (filter === 'customers') {
      result = result.filter(user => !user.is_employee);
    } else if (filter === 'employees') {
      result = result.filter(user => user.is_employee);
    }
    
    // Apply search filter
    if (searchTerm) {
      const lowercasedSearch = searchTerm.toLowerCase();
      result = result.filter(user => 
        user.email.toLowerCase().includes(lowercasedSearch) ||
        user.first_name.toLowerCase().includes(lowercasedSearch) ||
        user.last_name.toLowerCase().includes(lowercasedSearch) ||
        (user.phone_number && user.phone_number.includes(searchTerm))
      );
    }
    
    setFilteredUsers(result);
  }, [users, searchTerm, filter]);

  // Handle create/update user
  const handleSaveUser = async (userData: Omit<User, 'created_at'>) => {
    try {
      console.log('Saving user data:', userData);
      
      if (isCreatingNew) {
        // Create new user through API
        const user = userData as { [key: string]: any };
        user['password_hash'] = user['password'];
        
        try {
          const response = await axios.post('http://localhost:8000/register/', user);
          // The response might not directly include the user data, it might be a message
          // For safety, we'll construct a new user object with all fields
          const newUser = {
            ...userData,
            created_at: new Date().toISOString(),
            // Remove password properties for security
            password: undefined,
            password_hash: undefined
          };
          
          setUsers(prevUsers => [...prevUsers, newUser as User]);
          
          if (currentUser) {
            logAdminChange({
              change_id: undefined,
              admin_id: currentUser.user_id,
              change_type: ChangeType.Create,
              table_affected: 'Users',
              record_id: userData.user_id,
              new_value: JSON.stringify(newUser),
              old_value: undefined
            });
          }
          
          setChangeSuccess('User created successfully');
        } catch (error) {
          if (error instanceof AxiosError) {
            setChangeError('Failed to create user: ' + error.response?.data.detail);
            setIsEditModalOpen(false);
            return;
          }
          throw error;
        }
      } else if (selectedUser) {
        // Update existing user through API
        const oldUserData = { ...selectedUser };
        
        // Send update to backend
        const response = await axios.put(`http://localhost:8000/users/edit/${selectedUser.user_id}`, userData);
        const updatedUser = response.data;
        
        // Update local state
        setUsers(prevUsers => 
          prevUsers.map(user => 
            user.user_id === selectedUser.user_id 
              ? updatedUser
              : user
          )
        );
        
        // Log admin action
        if (currentUser) {
            logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Users',
            record_id: selectedUser.user_id,
            new_value: JSON.stringify(updatedUser),
            old_value: JSON.stringify(oldUserData)
            });
        }
        
        setChangeSuccess('User updated successfully');
      }
      
      // Close modal
      setIsEditModalOpen(false);
      setIsCreatingNew(false);
      setSelectedUser(null);
      
      // Clear success message after 3 seconds
      setTimeout(() => setChangeSuccess(null), 3000);
    } catch (error) {
      console.error('Error saving user:', error);
      setChangeError('Failed to save user data');
      
      // Clear error message after 3 seconds
      setTimeout(() => setChangeError(null), 3000);
    }
  };

  // Handle delete user
  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    
    try {
      // Delete through API
      await axios.delete(`http://localhost:8000/users/${selectedUser.user_id}`);
      
      // Track the user being deleted
      const oldUserData = { ...selectedUser };
      
      // Update local state
      setUsers(prevUsers => prevUsers.filter(user => user.user_id !== selectedUser.user_id));
      
      // Log admin action
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Delete,
          table_affected: 'Users',
          record_id: selectedUser.user_id,
          new_value: undefined,
          old_value: JSON.stringify(oldUserData)
        });
      }
      
      setChangeSuccess('User deleted successfully');
      setIsDeleteConfirmOpen(false);
      setSelectedUser(null);
      
      // Clear success message after 3 seconds
      setTimeout(() => setChangeSuccess(null), 3000);
    } catch (error) {
      console.error('Error deleting user:', error);
      setChangeError('Failed to delete user');
      setIsDeleteConfirmOpen(false);
      
      // Clear error message after 3 seconds
      setTimeout(() => setChangeError(null), 3000);
    }
  };

  const openEditModal = (user: User) => {
    setSelectedUser(user);
    setIsCreatingNew(false);
    setIsEditModalOpen(true);
  };

  const openCreateModal = () => {
    setSelectedUser(null);
    setIsCreatingNew(true);
    setIsEditModalOpen(true);
  };

  const confirmDelete = (user: User) => {
    setSelectedUser(user);
    setIsDeleteConfirmOpen(true);
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading users data...</div>;
  }

  return (
    // ... rest of imports

    // In the return statement:
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
        {/* Header with responsive layout */}
        
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <Typography variant="h2" className="text-xl md:text-2xl">User Management</Typography>
        <Button onClick={openCreateModal} className="w-full sm:w-auto shrink-0">
          <LucidePlus className="h-4 w-4 mr-2" />
          Add User
        </Button>
      </div>
      
      {/* Search and filter - made responsive for mobile */}
      <div className="flex flex-row gap-4 h-fit items-center">
        <div className="relative flex-1">
          <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
        type="search"
        placeholder="Search users..."
        className="pl-10 w-full"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button
        variant={filter === 'all' ? 'default' : 'outline'}
        onClick={() => setFilter('all')}
            className="flex items-center gap-1 text-xs sm:text-sm flex-grow sm:flex-grow-0"
            size="sm"
          >
            <LucideUsers className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:ml-1">All</span>
          </Button>
          <Button
            variant={filter === 'customers' ? 'default' : 'outline'}
            onClick={() => setFilter('customers')}
            className="flex items-center gap-1 text-xs sm:text-sm flex-grow sm:flex-grow-0"
            size="sm"
          >
            <LucideUser className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:ml-1">Customers</span>
          </Button>
          <Button
            variant={filter === 'employees' ? 'default' : 'outline'}
            onClick={() => setFilter('employees')}
            className="flex items-center gap-1 text-xs sm:text-sm flex-grow sm:flex-grow-0"
            size="sm"
          >
            <LucideUser className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:ml-1">Employees</span>
          </Button>
        </div>
      </div>
      
      {/* Success/error messages */}
      {changeSuccess && (
        <div className="bg-green-50 border-l-4 border-green-500 p-3 sm:p-4 dark:bg-green-950 dark:border-green-500">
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
        <div className="bg-red-50 border-l-4 border-red-500 p-3 sm:p-4 dark:bg-red-950 dark:border-red-500">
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
      
      {/* Users table with responsive container */}
      <Card className="w-full">
        <div className="max-w-full overflow-x-auto">
          <Table className="w-full">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px] hidden md:table-cell">ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="hidden sm:table-cell">Role</TableHead>
                <TableHead className="hidden md:table-cell">Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user.user_id}>
                  <TableCell className="hidden md:table-cell text-xs font-mono">
                    {user.user_id ? user.user_id.substring(0, 8) + '...' : 'N/A'}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div>{user.first_name} {user.last_name}</div>
                      <div className="sm:hidden text-xs text-muted-foreground">
                        {user.is_employee ? 'Employee' : 'Customer'}
                        {user.phone_number && ` • ${user.phone_number}`}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[120px] sm:max-w-none truncate">{user.email}</TableCell>
                  <TableCell className="hidden sm:table-cell">{user.phone_number || '-'}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      user.is_employee 
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300' 
                      : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                    }`}>
                      {user.is_employee ? 'Employee' : 'Customer'}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm">{new Date(user.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditModal(user)}>
                        <LucideEdit className="h-4 w-4" />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => confirmDelete(user)}>
                        <LucideTrash className="h-4 w-4" />
                        <span className="sr-only">Delete</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
      
      {/* Edit/Create Modal */}
      {isEditModalOpen && (
        <UserEditModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveUser}
          user={selectedUser}
          isCreating={isCreatingNew}
        />
      )}
      
      {/* Delete confirmation Modal - improved responsive styling */}
      {isDeleteConfirmOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background p-4 sm:p-6 rounded-lg max-w-md w-full">
            <Typography variant="h4" className="mb-3 sm:mb-4 text-lg sm:text-xl">Delete User</Typography>
            <Typography variant="p" className="mb-5 sm:mb-6">
              Are you sure you want to delete {selectedUser.first_name} {selectedUser.last_name}? This action cannot be undone.
            </Typography>
            
            <div className="flex justify-end gap-3 sm:gap-4">
              <Button variant="outline" onClick={() => setIsDeleteConfirmOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteUser}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;