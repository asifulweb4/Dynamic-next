'use client';

import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { 
  User, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { auth } from '@/app/firebase/config';
import { useRouter } from 'next/navigation';

// Define the context interface
interface AuthContextProps {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

// Create the Auth context
const AuthContext = createContext<AuthContextProps | undefined>(undefined);

// Auth Provider component
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();

  // Set up auth state listener effect
  useEffect(() => {
    try {
      // Check local storage first for a stored user
      const storedUser = localStorage.getItem('authUser');
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (error) {
          console.error('Failed to parse stored user:', error);
          localStorage.removeItem('authUser');
        }
      }

      // Set up the Firebase auth state listener
      const unsubscribe = onAuthStateChanged(auth, (authUser) => {
        setLoading(true);
        
        if (authUser) {
          // User is signed in
          setUser(authUser);
          
          // Store the user in localStorage but only serialize safe properties
          const userToStore = {
            uid: authUser.uid,
            email: authUser.email,
            displayName: authUser.displayName,
            photoURL: authUser.photoURL,
          };
          localStorage.setItem('authUser', JSON.stringify(userToStore));
          
          // If user is on login page, redirect to dashboard
          if (window.location.pathname === '/login' || window.location.pathname === '/') {
            router.push('/dashboard');
          }
        } else {
          // User is signed out
          setUser(null);
          localStorage.removeItem('authUser');
          
          // Redirect to login page if not already there
          if (window.location.pathname !== '/login' && window.location.pathname !== '/') {
            router.push('/login');
          }
        }
        
        setLoading(false);
      });

      // Clean up the listener on unmount
      return () => unsubscribe();
    } catch (error) {
      console.error('Firebase auth initialization error:', error);
      // If Firebase fails to initialize, set loading to false and user to null
      setLoading(false);
      setUser(null);
    }
  }, [router]);

  // Sign in with Google
  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // The auth state listener will handle user state and redirection
    } catch (error) {
      console.error('Error signing in with Google:', error);
      setLoading(false);
    }
  };

  // Sign out
  const logout = async () => {
    try {
      setLoading(true);
      await signOut(auth);
      // The auth state listener will handle user state and redirection
    } catch (error) {
      console.error('Error signing out:', error);
      setLoading(false);
    }
  };

  const value = {
    user,
    loading,
    signInWithGoogle,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
