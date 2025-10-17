'use client';

import { usePortfolio } from '@/app/context/PortfolioContext';
import { Property } from '@/app/types/property';
import PropertyCard from './PropertyCard';
import { useState } from 'react';

interface PortfolioTabProps {
  onSelectProperty: (property: Property) => void;
  onNavigateToSearch: () => void;
}

export default function PortfolioTab({ onSelectProperty, onNavigateToSearch }: PortfolioTabProps) {
  const { portfolio, isLoading: portfolioLoading, refreshPortfolioProperty } = usePortfolio();
  const [refreshingProperties, setRefreshingProperties] = useState<Set<string>>(new Set());

  const handleRefreshProperty = async (propertyId: string) => {
    setRefreshingProperties(prev => new Set(prev).add(propertyId));
    
    try {
      await refreshPortfolioProperty(propertyId);
    } catch (error) {
      console.error('Failed to refresh property:', error);
    } finally {
      setRefreshingProperties(prev => {
        const newSet = new Set(prev);
        newSet.delete(propertyId);
        return newSet;
      });
    }
  };

  if (portfolioLoading) {
    return (
      <div className="flex-1 p-4 md:p-8 bg-gray-50 flex justify-center items-center">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (portfolio.length === 0) {
    return (
      <div className="flex-1 p-4 md:p-8 bg-gray-50 overflow-auto">
        <div className="flex justify-between items-center mb-4 md:mb-6 pt-12 md:pt-0">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">My Portfolio Properties</h1>
          <button
            onClick={onNavigateToSearch}
            className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors shadow-md hover:shadow-lg"
            title="Search for properties"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </button>
        </div>
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <div className="text-gray-400 mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Portfolio Properties Yet</h3>
          <p className="text-gray-600 mb-6">Start adding properties to your portfolio by clicking the plus icon on any property card.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 md:p-8 bg-gray-50 overflow-auto">
      <div className="flex justify-between items-center mb-4 md:mb-6 pt-12 md:pt-0">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">My Portfolio Properties</h1>
        <button
          onClick={onNavigateToSearch}
          className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors shadow-md hover:shadow-lg"
          title="Search for properties"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {portfolio.map(property => {
          const isRefreshing = refreshingProperties.has(property.id);
          
          return (
            <div key={property.id} className="relative">
              <PropertyCard 
                property={property} 
                onSelect={onSelectProperty} 
              />
              <button
                onClick={() => handleRefreshProperty(property.id)}
                disabled={isRefreshing}
                className={`absolute top-2 right-2 p-2 rounded-full bg-white shadow-md hover:bg-gray-50 transition-colors ${
                  isRefreshing ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-lg'
                }`}
                title="Refresh property data"
              >
                <svg 
                  className={`w-4 h-4 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
                  />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
} 