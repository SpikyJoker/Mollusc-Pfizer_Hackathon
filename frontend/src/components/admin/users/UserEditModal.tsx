import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { LucideX } from 'lucide-react';
import { User } from '@/types/user';
import { v4 as uuidv4} from 'uuid';

interface UserEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: Omit<User, 'created_at'> & { user_id: string }) => void;
  user: User | null;
  isCreating: boolean;
}

// Extended user data interface to include password for new user creation
interface UserFormData extends Omit<User, 'created_at' | 'user_id'> {
  user_id: string;
  password?: string; // Only used when creating a new user
}

const UserEditModal: React.FC<UserEditModalProps> = ({
  isOpen,
  onClose,
  onSave,
  user,
  isCreating
}) => {
  const [userData, setUserData] = useState<UserFormData>({
    user_id: uuidv4(), // Generate a new UUID for new users
    email: '',
    first_name: '',
    last_name: '',
    phone_number: undefined,
    is_employee: false,
    password: ''
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  useEffect(() => {
    if (user && !isCreating) {
      setUserData({
        user_id: user.user_id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        phone_number: user.phone_number,
        is_employee: user.is_employee
      });
    } else {
      setUserData({
        user_id: uuidv4(), // Generate a new UUID for new users
        email: '',
        first_name: '',
        last_name: '',
        phone_number: undefined,
        is_employee: false,
        password: ''
      });
    }
  }, [user, isCreating]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setUserData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error for this field when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };
  
  const handleEmployeeToggle = (checked: boolean) => {
    setUserData(prev => ({
      ...prev,
      is_employee: checked
    }));
  };
  
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!userData.email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(userData.email)) {
      newErrors.email = 'Email is invalid';
    }
    
    if (isCreating && !userData.password) {
      newErrors.password = 'Password is required for new users';
    }
    
    if (!userData.first_name) {
      newErrors.first_name = 'First name is required';
    }
    
    if (!userData.last_name) {
      newErrors.last_name = 'Last name is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      // Prepare data for submission in the format expected by onSave
      const submissionData = {
        ...userData,
        user_id: userData.user_id 
      };
      
      // Remove password if it's empty (for editing existing users)
      if (!submissionData.password) {
        delete submissionData.password;
      }
      
      onSave(submissionData as Omit<User, 'created_at'> & { user_id: string });
    }
  };
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-border flex justify-between items-center">
          <Typography variant="h4">
            {isCreating ? 'Create New User' : 'Edit User'}
          </Typography>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <LucideX className="h-5 w-5" />
          </Button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4">
            {/* First Name */}
            <div>
              <Label htmlFor="first_name">First Name</Label>
              <Input
                id="first_name"
                name="first_name"
                value={userData.first_name}
                onChange={handleInputChange}
                className={errors.first_name ? 'border-red-500' : ''}
              />
              {errors.first_name && (
                <p className="text-sm text-red-500 mt-1">{errors.first_name}</p>
              )}
            </div>
            
            {/* Last Name */}
            <div>
              <Label htmlFor="last_name">Last Name</Label>
              <Input
                id="last_name"
                name="last_name"
                value={userData.last_name}
                onChange={handleInputChange}
                className={errors.last_name ? 'border-red-500' : ''}
              />
              {errors.last_name && (
                <p className="text-sm text-red-500 mt-1">{errors.last_name}</p>
              )}
            </div>
            
            {/* Email */}
            <div>
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={userData.email}
                onChange={handleInputChange}
                className={errors.email ? 'border-red-500' : ''}
              />
              {errors.email && (
                <p className="text-sm text-red-500 mt-1">{errors.email}</p>
              )}
            </div>
            
            {/* Password - Only for new users */}
            {isCreating && (
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={userData.password || ''}
                  onChange={handleInputChange}
                  className={errors.password ? 'border-red-500' : ''}
                />
                {errors.password && (
                  <p className="text-sm text-red-500 mt-1">{errors.password}</p>
                )}
              </div>
            )}
            
            {/* phone_number */}
            <div>
              <Label htmlFor="phone_number">phone_number (optional)</Label>
              <Input
                id="phone_number"
                name="phone_number"
                value={userData.phone_number || ''}
                onChange={handleInputChange}
              />
            </div>
            
            {/* Employee Status */}
            <div className="flex items-center justify-between">
              <Label htmlFor="is_employee" className="cursor-pointer">User is an employee</Label>
              <Switch
                id="is_employee"
                checked={userData.is_employee}
                onCheckedChange={handleEmployeeToggle}
              />
            </div>
            
            {/* If employee is checked, show more options */}
            {userData.is_employee && (
              <div className="rounded-lg bg-muted p-4">
                <Typography variant="p" className="text-sm mb-2">
                  Employee accounts have admin access rights. Additional employee permissions can be configured in the Employee Settings section.
                </Typography>
              </div>
            )}
          </div>
          
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="outline" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              {isCreating ? 'Create User' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserEditModal;