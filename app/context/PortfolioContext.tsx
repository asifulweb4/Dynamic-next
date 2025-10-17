'use client';

import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { Property } from '../types/property';
import { useApiRequest } from '../hooks/useApiRequest';
import { useApi } from '../contexts/ApiContext';

interface PortfolioContextProps {
  portfolio: Property[];
  isLoading: boolean;
  addToPortfolio: (propertyId: string, propertyData: Property) => Promise<void>;
  removeFromPortfolio: (propertyId: string) => Promise<void>;
  refreshPortfolioProperty: (propertyId: string) => Promise<Property | null>;
  isInPortfolio: (propertyId: string) => boolean;
  togglePortfolio: (propertyId: string, propertyData?: Property) => Promise<void>;
  updateUserInfo: (propertyId: string, userInfo: any, propertyData: Property) => Promise<void>;
}

const PortfolioContext = createContext<PortfolioContextProps | undefined>(undefined);

export const PortfolioProvider = ({ children }: { children: ReactNode }) => {
  const [portfolio, setPortfolio] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastLoadedUserId, setLastLoadedUserId] = useState<string | null>(null);
  const [ongoingPortfolioLoad, setOngoingPortfolioLoad] = useState<Promise<void> | null>(null);
  const { user } = useAuth();
  const api = useApiRequest();
  const { setError } = useApi();

  // Load user portfolio when user changes
  useEffect(() => {
    const loadPortfolio = async () => {
      if (!user) {
        setPortfolio([]);
        setIsLoading(false);
        setLastLoadedUserId(null);
        return;
      }

      // Skip if we already loaded for this user or if there's an ongoing load
      if (user.uid === lastLoadedUserId || ongoingPortfolioLoad) {
        return;
      }

      setIsLoading(true);
      const loadPromise = (async () => {
        try {
        // Use direct Firebase Functions URL in development, rewrite rule path otherwise
        const baseUrl = process.env.NODE_ENV === 'development' 
          ? 'http://127.0.0.1:5001/dynamic-re/us-central1/portfolioRouter'
          : '/api/portfolio';
        
          // Get all portfolio properties for the current user from the API
          const response = await api.get<{ portfolio: Property[] }>(baseUrl);
          
          setPortfolio(response.portfolio || []);
          setLastLoadedUserId(user.uid);
        } catch (error: any) {
          // Handle any API error gracefully - just show empty portfolio
          console.warn('Portfolio API error, showing empty portfolio list:', error.response?.status || 'unknown');
          setPortfolio([]);
          // Don't show error for initial load - just show empty state
        } finally {
          setIsLoading(false);
          setOngoingPortfolioLoad(null);
        }
      })();

      setOngoingPortfolioLoad(loadPromise);
      await loadPromise;
    };

    loadPortfolio();
  }, [user, lastLoadedUserId, ongoingPortfolioLoad]);

  // Add a property to portfolio
  const addToPortfolio = async (propertyId: string, propertyData: Property) => {
    if (!user) return;
    
    try {
      // Use direct Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/portfolioRouter'
        : '/api/portfolio';
      
      // Add to API using the new structure: POST /api/portfolio/{propertyId}
      const response = await api.post<{ property: Property }>(`${baseUrl}/${propertyId}`, {
        property: propertyData,
      });
      
      // Update local state
      setPortfolio(prev => [...prev, response.property]);
    } catch (error: any) {
      // Show error to user
      setError('Failed to add property to portfolio. Please try again.');
      console.warn('Portfolio API error, updating local state only:', error.response?.status || 'unknown');
      // Don't add to local state if API call failed
    }
  };

  // Remove a property from portfolio
  const removeFromPortfolio = async (propertyId: string) => {
    if (!user) return;
    
    try {
      // Use direct Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/portfolioRouter'
        : '/api/portfolio';
      
      // Remove from API using the new structure: DELETE /api/portfolio/{propertyId}
      await api.delete(`${baseUrl}/${propertyId}`);
      
      // Update local state
      setPortfolio(prev => prev.filter(prop => prop.id !== propertyId));
    } catch (error: any) {
      // Show error to user
      setError('Failed to remove property from portfolio. Please try again.');
      console.warn('Portfolio API error, updating local state only:', error.response?.status || 'unknown');
      // Don't update local state if API call failed
    }
  };

  // Refresh a property's data
  const refreshPortfolioProperty = async (propertyId: string): Promise<Property | null> => {
    if (!user) return null;
    
    try {
      // Use direct Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/portfolioRouter'
        : '/api/portfolio';
      
      // Refresh property data using PUT /api/portfolio/{propertyId}
      const response = await api.put<{ property: Property }>(`${baseUrl}/${propertyId}`);
      
      // Update local state
      setPortfolio(prev => prev.map(prop => 
        prop.id === propertyId ? response.property : prop
      ));
      
      return response.property;
    } catch (error: any) {
      // Show error to user
      setError('Failed to refresh property data. Please try again.');
      console.error('Failed to refresh property:', error);
      return null;
    }
  };

  // Check if a property is in portfolio
  const isInPortfolio = (propertyId: string) => {
    return portfolio.some(prop => prop.id === propertyId);
  };

  // Toggle a property's portfolio status
  const togglePortfolio = async (propertyId: string, propertyData?: Property) => {
    if (isInPortfolio(propertyId)) {
      await removeFromPortfolio(propertyId);
    } else {
      if (!propertyData) {
        setError('Property data is required to add to portfolio');
        return;
      }
      await addToPortfolio(propertyId, propertyData);
    }
  };

  // Update user info for a property
  const updateUserInfo = async (propertyId: string, userInfo: any, propertyData: Property) => {
    if (!user) return;

    try {
      // Use direct Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/portfolioRouter'
        : '/api/portfolio';
      
      // Update user info using POST /api/portfolio/{propertyId} with user_info
      const response = await api.post<{ property: Property }>(`${baseUrl}/${propertyId}`, {
        user_info: userInfo,
        property: propertyData
      });
      
      // Update local state
      setPortfolio(prev => prev.map(prop => 
        prop.id === propertyId ? response.property : prop
      ));
    } catch (error: any) {
      // Show error to user
      setError('Failed to update user info for property. Please try again.');
      console.error('Failed to update user info:', error);
    }
  };

  const value = {
    portfolio,
    isLoading,
    addToPortfolio,
    removeFromPortfolio,
    refreshPortfolioProperty,
    isInPortfolio,
    togglePortfolio,
    updateUserInfo
  };

  return (
    <PortfolioContext.Provider value={value}>
      {children}
    </PortfolioContext.Provider>
  );
};

// Custom hook to use the portfolio context
export const usePortfolio = () => {
  const context = useContext(PortfolioContext);
  if (context === undefined) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
}; 