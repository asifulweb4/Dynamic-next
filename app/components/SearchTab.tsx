'use client';

import { useState } from 'react';
import { Property } from "../types/property";
import PropertyCard from "./PropertyCard";
import SearchBar from './SearchBar';
import { useRentCast } from '../services/rentalProperty';
import { useRentToOwn } from '../context/RentToOwnContext';
import { useApi } from '../contexts/ApiContext';
import { formatCurrency } from '../utils/format';
import { FunnelIcon, MapIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';

interface SearchTabProps {
  onSelectProperty: (property: Property) => void;
}

export default function SearchTab({ onSelectProperty }: SearchTabProps) {
  const [properties, setProperties] = useState<Property[]>([]);
  const [filteredProperties, setFilteredProperties] = useState<Property[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const { getRentCastProperty } = useRentCast();
  const { calculateSuitabilityScore } = useRentToOwn();
  const { isLoading } = useApi();
  
  // Filter state
  const [filters, setFilters] = useState({
    zipCode: '',
    minPrice: '',
    maxPrice: '',
    minSuitabilityScore: 70,
    minCapRate: '',
    maxDaysOnMarket: '',
    propertyType: 'all',
    bedrooms: 'all',
    bathrooms: 'all'
  });
  
  // Southeast Michigan ZIP codes
  const seZipCodes = [
    { code: '48239', city: 'Detroit', region: 'Detroit Metro' },
    { code: '48915', city: 'Lansing', region: 'Lansing Area' },
    { code: '48045', city: 'Harrison Township', region: 'Detroit Metro' },
    { code: '48180', city: 'Taylor', region: 'Detroit Metro' },
    { code: '48183', city: 'Trenton', region: 'Detroit Metro' },
    { code: '48197', city: 'Ypsilanti', region: 'Detroit Metro' },
    { code: '48116', city: 'Brighton', region: 'Detroit Metro' },
    { code: '48917', city: 'Lansing', region: 'Lansing Area' }
  ];

  const handleSearch = async (address: string) => {
    try {
      const response = await getRentCastProperty(address);
      
      // Response should now be in Property format from the backend
      const newProperties: Property[] = Array.isArray(response) ? response : [];

      // Calculate suitability scores for rent-to-own analysis
      const propertiesWithScores = newProperties.map(property => ({
        ...property,
        rentToOwnMetrics: {
          suitabilityScore: calculateSuitabilityScore(property),
          optionFeeRecommendation: property.rentToOwnMetrics?.optionFeeRecommendation || 0,
          premiumRentSuggestion: property.rentToOwnMetrics?.premiumRentSuggestion || 0,
          targetDemographic: property.rentToOwnMetrics?.targetDemographic || 'General',
          projectedExerciseRate: property.rentToOwnMetrics?.projectedExerciseRate || 0,
          riskAssessment: property.rentToOwnMetrics?.riskAssessment || {
            marketRisk: 'medium' as const,
            tenantRisk: 'medium' as const,
            maintenanceRisk: 'medium' as const
          }
        }
      }));

      setProperties(propertiesWithScores);
      applyFilters(propertiesWithScores);
    } catch (error: any) {
      // Handle specific error messages from the API
      console.error('Search failed:', error);
      
      // If it's a 404 with suggestions, show a more helpful message
      if (error.response?.status === 404 && error.response?.data?.suggestion) {
        const errorData = error.response.data;
        const message = `${errorData.error}\n\n${errorData.suggestion}`;
        if (errorData.searchTip) {
          console.info('Search tip:', errorData.searchTip);
        }
        // The error will be handled by the API context
      }
    }
  };
  
  // Apply filters to properties
  const applyFilters = (propertiesToFilter: Property[] = properties, filtersToUse = filters) => {
    let filtered = [...propertiesToFilter];
    
    // ZIP code filter
    if (filtersToUse.zipCode) {
      filtered = filtered.filter(p => 
        p.address?.zipCode?.includes(filtersToUse.zipCode)
      );
    }
    
    // Price range filters
    if (filtersToUse.minPrice) {
      const minPrice = parseFloat(filtersToUse.minPrice);
      filtered = filtered.filter(p => 
        (p.financialData?.currentValue || p.price || p.estimatedValue || 0) >= minPrice
      );
    }
    
    if (filtersToUse.maxPrice) {
      const maxPrice = parseFloat(filtersToUse.maxPrice);
      filtered = filtered.filter(p => 
        (p.financialData?.currentValue || p.price || p.estimatedValue || 0) <= maxPrice
      );
    }
    
    // Suitability score filter
    filtered = filtered.filter(p => 
      (p.rentToOwnMetrics?.suitabilityScore || 0) >= filtersToUse.minSuitabilityScore
    );
    
    // Cap rate filter
    if (filtersToUse.minCapRate) {
      const minCapRate = parseFloat(filtersToUse.minCapRate);
      filtered = filtered.filter(p => 
        (p.financialData?.estimatedCapRate || p.estimatedCapRate || 0) >= minCapRate
      );
    }
    
    // Days on market filter
    if (filtersToUse.maxDaysOnMarket) {
      const maxDays = parseFloat(filtersToUse.maxDaysOnMarket);
      filtered = filtered.filter(p => 
        (p.market?.daysOnMarket || 0) <= maxDays
      );
    }
    
    // Property type filter
    if (filtersToUse.propertyType !== 'all') {
      filtered = filtered.filter(p => 
        p.propertyType?.toLowerCase().includes(filtersToUse.propertyType.toLowerCase())
      );
    }
    
    // Bedrooms filter - use >= to match "3+" UI semantics
    if (filtersToUse.bedrooms !== 'all') {
      const bedrooms = parseInt(filtersToUse.bedrooms);
      filtered = filtered.filter(p => 
        (p.bedrooms || p.beds || 0) >= bedrooms
      );
    }
    
    // Bathrooms filter - use >= for consistency
    if (filtersToUse.bathrooms !== 'all') {
      const bathrooms = parseInt(filtersToUse.bathrooms);
      filtered = filtered.filter(p => 
        (p.bathrooms || p.baths || 0) >= bathrooms
      );
    }
    
    setFilteredProperties(filtered);
  };
  
  // Handle filter changes
  const handleFilterChange = (key: string, value: string | number) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    applyFilters(properties, newFilters);
  };
  
  // Clear all filters
  const clearFilters = () => {
    const clearedFilters = {
      zipCode: '',
      minPrice: '',
      maxPrice: '',
      minSuitabilityScore: 70,
      minCapRate: '',
      maxDaysOnMarket: '',
      propertyType: 'all',
      bedrooms: 'all',
      bathrooms: 'all'
    };
    setFilters(clearedFilters);
    setFilteredProperties(properties);
  };
  
  const displayProperties = filteredProperties.length > 0 ? filteredProperties : properties;

  return (
    <div className="flex-1 p-4 md:p-8 bg-gray-50 overflow-auto">
      <div className="flex justify-between items-center mb-4 md:mb-6 pt-12 md:pt-0">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Search Properties</h1>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
            showFilters 
              ? 'bg-blue-600 text-white' 
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          <FunnelIcon className="h-5 w-5 mr-2" />
          Filters
          {filteredProperties.length !== properties.length && (
            <span className="ml-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
              {filteredProperties.length}
            </span>
          )}
        </button>
      </div>
      
      <SearchBar onSearch={handleSearch} isLoading={isLoading} />
      
      {/* Advanced Filters Panel */}
      {showFilters && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center">
              <AdjustmentsHorizontalIcon className="h-5 w-5 mr-2" />
              Advanced Filters
            </h2>
            <button
              onClick={clearFilters}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Clear All
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Southeast Michigan ZIP Codes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <MapIcon className="h-4 w-4 inline mr-1" />
                SE Michigan ZIP Code
              </label>
              <select
                value={filters.zipCode}
                onChange={(e) => handleFilterChange('zipCode', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All ZIP Codes</option>
                {seZipCodes.map(zip => (
                  <option key={zip.code} value={zip.code}>
                    {zip.code} - {zip.city}
                  </option>
                ))}
              </select>
            </div>
            
            {/* Price Range */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Min Price</label>
              <input
                type="number"
                placeholder="$75,000"
                value={filters.minPrice}
                onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Max Price</label>
              <input
                type="number"
                placeholder="$275,000"
                value={filters.maxPrice}
                onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            {/* Rent-to-Own Suitability Score */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Suitability Score: {filters.minSuitabilityScore}
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={filters.minSuitabilityScore}
                onChange={(e) => handleFilterChange('minSuitabilityScore', parseInt(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0</span>
                <span>50</span>
                <span>100</span>
              </div>
            </div>
            
            {/* Investment Criteria */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Min Cap Rate (%)</label>
              <input
                type="number"
                step="0.1"
                placeholder="6.0"
                value={filters.minCapRate}
                onChange={(e) => handleFilterChange('minCapRate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Max Days on Market</label>
              <input
                type="number"
                placeholder="60"
                value={filters.maxDaysOnMarket}
                onChange={(e) => handleFilterChange('maxDaysOnMarket', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            {/* Property Characteristics */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Property Type</label>
              <select
                value={filters.propertyType}
                onChange={(e) => handleFilterChange('propertyType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Types</option>
                <option value="single-family">Single Family</option>
                <option value="multi-family">Multi Family</option>
                <option value="condo">Condo</option>
                <option value="townhouse">Townhouse</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Bedrooms</label>
              <select
                value={filters.bedrooms}
                onChange={(e) => handleFilterChange('bedrooms', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
                <option value="4">4+</option>
              </select>
            </div>
          </div>
          
          {/* Filter Summary */}
          {filteredProperties.length !== properties.length && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">
                  Showing {filteredProperties.length} of {properties.length} properties
                </span>
                <div className="flex items-center space-x-4 text-sm">
                  {filters.zipCode && (
                    <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">
                      ZIP: {filters.zipCode}
                    </span>
                  )}
                  {filters.minSuitabilityScore > 70 && (
                    <span className="bg-green-100 text-green-800 px-2 py-1 rounded">
                      Score: {filters.minSuitabilityScore}+
                    </span>
                  )}
                  {(filters.minPrice || filters.maxPrice) && (
                    <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded">
                      Price: {filters.minPrice ? formatCurrency(parseFloat(filters.minPrice)) : '$0'} - 
                      {filters.maxPrice ? formatCurrency(parseFloat(filters.maxPrice)) : '∞'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Results Summary */}
      {displayProperties.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {displayProperties.length} Properties Found
              {filteredProperties.length !== properties.length && (
                <span className="text-sm font-normal text-gray-600 ml-2">
                  (filtered from {properties.length})
                </span>
              )}
            </h2>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>Sort by:</span>
              <select className="border border-gray-300 rounded px-2 py-1 text-sm">
                <option>Suitability Score</option>
                <option>Price (Low to High)</option>
                <option>Price (High to Low)</option>
                <option>Cap Rate</option>
                <option>Days on Market</option>
              </select>
            </div>
          </div>
        </div>
      )}
      
      {displayProperties.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {displayProperties.map(property => (
            <div key={property.id} className="relative">
            <PropertyCard 
              property={property} 
              onSelect={onSelectProperty} 
            />
              {/* Rent-to-Own Suitability Badge */}
              {property.rentToOwnMetrics?.suitabilityScore && (
                <div className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-bold ${
                  property.rentToOwnMetrics.suitabilityScore >= 85 ? 'bg-green-500 text-white' :
                  property.rentToOwnMetrics.suitabilityScore >= 75 ? 'bg-yellow-500 text-white' :
                  'bg-red-500 text-white'
                }`}>
                  R2O: {property.rentToOwnMetrics.suitabilityScore}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      
      {properties.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <div className="max-w-md mx-auto">
            <MapIcon className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Find Your Next Investment</h3>
            <p className="text-gray-500 mb-6">
              Search Southeast Michigan for high-potential rent-to-own properties. 
              Focus on Detroit, Lansing, and surrounding markets.
            </p>
            <div className="bg-blue-50 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 mb-2">Recommended Search Areas:</h4>
              <div className="grid grid-cols-2 gap-2 text-sm text-blue-800">
                <div>• Detroit (48239)</div>
                <div>• Lansing (48915)</div>
                <div>• Taylor (48180)</div>
                <div>• Brighton (48116)</div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {displayProperties.length === 0 && properties.length > 0 && (
        <div className="text-center py-12">
          <div className="max-w-md mx-auto">
            <FunnelIcon className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Properties Match Your Filters</h3>
            <p className="text-gray-500 mb-4">
              Try adjusting your search criteria or clearing some filters to see more results.
            </p>
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Clear All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
} 