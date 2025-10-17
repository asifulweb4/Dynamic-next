'use client';

import { Property } from "@/app/types/property";
import { formatCurrency, formatNumber, formatPercentageFromDecimal } from "@/app/utils/format";
import { PlusIcon } from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/24/solid';
import { usePortfolio } from '@/app/context/PortfolioContext';
import { useAuth } from '@/app/context/AuthContext';
import { useState } from "react";

interface PropertyCardProps {
  property: Property;
  onSelect: (property: Property) => void;
}


export default function PropertyCard({ property, onSelect }: PropertyCardProps) {
  const { user } = useAuth();
  const { isInPortfolio, togglePortfolio } = usePortfolio();
  const [isTogglingPortfolio, setIsTogglingPortfolio] = useState(false);
  
  const handlePortfolioClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click from triggering
    
    if (!user) return; // Do nothing if user is not logged in
    
    setIsTogglingPortfolio(true);
    
    await togglePortfolio(property.id, property);
    setIsTogglingPortfolio(false);
  };

  return (
    <div 
      className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
      onClick={() => onSelect(property)}
    >
      {/* Portfolio button */}
      {user && (
        <button 
          onClick={handlePortfolioClick}
          disabled={isTogglingPortfolio}
          className="absolute top-2 right-2 z-10 p-2 bg-white bg-opacity-80 rounded-full shadow-sm hover:bg-opacity-100 transition-all"
          aria-label={isInPortfolio(property.id) ? "Remove from portfolio" : "Add to portfolio"}
        >
          {isInPortfolio(property.id) ? (
            <CheckIcon className="h-6 w-6 text-green-500" />
          ) : (
            <PlusIcon className="h-6 w-6 text-gray-400 hover:text-green-500" />
          )}
        </button>
      )}
      
      <div className="p-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          {property.address?.street || 'Address not available'}
        </h3>
        <p className="text-gray-600 mb-2">
          {property.address?.city}, {property.address?.state} {property.address?.zipCode}
        </p>
        
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <p className="text-sm text-gray-500">Property Type</p>
            <p className="font-medium">{property.propertyType || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Bedrooms</p>
            <p className="font-medium">{property.bedrooms || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Bathrooms</p>
            <p className="font-medium">{property.bathrooms || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Square Feet</p>
            <p className="font-medium">{formatNumber(property.squareFeet)}</p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Estimated Value</p>
              <p className="font-medium">${formatNumber(property.estimatedValue || property.financialData?.currentValue || 0)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Monthly Rent</p>
              <p className="font-medium">${formatNumber(property.estimatedRent || property.financialData?.estimatedRent || 0)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">ROI</p>
              <p className="font-medium">{formatPercentageFromDecimal(property.estimatedROI || property.financialData?.estimatedROI)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Cap Rate</p>
              <p className="font-medium">{formatPercentageFromDecimal(property.estimatedCapRate || property.financialData?.estimatedCapRate)}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Annual Revenue</p>
              <p className="font-medium">${formatNumber(property.estimatedRevenue || property.financialData?.estimatedRevenue || 0)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Annual Expenses</p>
              <p className="font-medium">${formatNumber(property.estimatedExpenses || property.financialData?.estimatedExpenses || 0)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Annual Profit</p>
              <p className="font-medium text-green-600">${formatNumber(property.estimatedProfit || property.financialData?.estimatedProfit || 0)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Occupancy Rate</p>
              <p className="font-medium">{formatPercentageFromDecimal(property.estimatedOccupancyRate || property.financialData?.estimatedOccupancyRate)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
