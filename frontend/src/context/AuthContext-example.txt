import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import axios from 'axios';

import { User } from '@/types/user';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isEmployee: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  isEmployee: false,
  login: async () => false,
  logout: () => {},
});

export const useAuth = () => useContext(AuthContext);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isEmployee, setIsEmployee] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  // Load user from localStorage or sessionStorage on initial render
  useEffect(() => {
    const checkAuthStatus = () => {
      // Check for persistent auth in localStorage
      const persistentToken = localStorage.getItem('token');
      const persistentUser = localStorage.getItem('user');
      
      // Check for session-only auth in sessionStorage
      const sessionToken = sessionStorage.getItem('token');
      const sessionUser = sessionStorage.getItem('user');
      
      // Use persistent auth if available, otherwise use session auth
      const token = persistentToken || sessionToken;
      const storedUser = persistentUser || sessionUser;
      
      if (token && storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          setUser(userData);
          setIsAuthenticated(true);
          setIsEmployee(userData.is_employee || false);
          
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          
        } catch (error) {
          console.error("Error parsing stored user data:", error);
          // Clear both storages on error
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          sessionStorage.removeItem('user');
          sessionStorage.removeItem('token');
        }
      }
      setLoading(false);
    };
    
    checkAuthStatus();
  }, []);

  const login = async (email: string, password: string, rememberMe: boolean = false): Promise<boolean> => {
    try {
      const response = await axios.post("http://localhost:8000/login/", {
        email,
        password,
      });
      
      if (response.data && response.data.user_id) {
        const userData: User = {
          user_id: response.data.user_id,
          email: response.data.email || email,
          first_name: response.data.first_name,
          last_name: response.data.last_name,
          phone_number: response.data.phone_number || null,
          is_employee: response.data.is_employee || false,
          created_at: response.data.created_at || new Date().toISOString(),
        };
        
        // Generate token
        const token = 'auth-token-' + Math.random().toString(36).substring(2);
        
        // Store authentication data in the appropriate storage
        const storage = rememberMe ? localStorage : sessionStorage;
        storage.setItem('token', token);
        storage.setItem('user', JSON.stringify(userData));
        
        // Update state
        setUser(userData);
        setIsAuthenticated(true);
        setIsEmployee(userData.is_employee);
        
        // Setup axios default headers with token
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        return true;
      }
      return false;
    } catch (error) {
      console.error("Login failed:", error);
      return false;
    }
  };

  const logout = () => {
    // Clear both storages and state
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    setIsAuthenticated(false);
    setIsEmployee(false);
  };

  if (loading) {
    return <div>Loading authentication state...</div>;
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isEmployee, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
