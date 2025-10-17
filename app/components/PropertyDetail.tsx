import { Property } from "@/app/types/property";
import { formatCurrency, formatNumber } from "@/app/utils/format";
import { ArrowLeftIcon, PhoneIcon } from '@heroicons/react/24/outline';
import { PlusIcon } from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/24/solid';
import { usePortfolio } from '@/app/context/PortfolioContext';
import { useAuth } from '@/app/context/AuthContext';
import { useRentCast } from '@/app/services/rentalProperty';
import { useRentToOwn } from '@/app/context/RentToOwnContext';
import { useState, useEffect } from "react";
import PropertyHistoryChart from './PropertyHistoryChart';
import { useApiRequest } from '@/app/hooks/useApiRequest';
import CalculatorComponent from './CalculatorComponent';
import { ChartBarIcon, CurrencyDollarIcon, HomeIcon, ArrowTrendingUpIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';

interface PropertyDetailProps {
  property: Property;
  onBack: () => void;
}

export default function PropertyDetail({ property, onBack }: PropertyDetailProps) {
  const { user } = useAuth();
  const { isInPortfolio, togglePortfolio, refreshPortfolioProperty, portfolio, updateUserInfo } = usePortfolio();
  const { getRentCastPropertyById } = useRentCast();
  const api = useApiRequest();
  const [isTogglingFavorite, setIsTogglingFavorite] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [rentToOwnAnalysis, setRentToOwnAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const { analyzeProperty, generateRentToOwnTerms, calculateSuitabilityScore, getMarketData } = useRentToOwn();
  
  // Form state for user input
  const [monthlyCosts, setMonthlyCosts] = useState({
    monthlyMortgage: '',
    hoaFee: '',
    taxes: '',
    otherCosts: ''
  });
  
  const [financials, setFinancials] = useState({
    totalInvestment: '',
    expectedMonthlyRevenue: ''
  });

  // Load existing user_info data when component mounts
  useEffect(() => {
    if (isInPortfolio(property.id)) {
      const portfolioProperty = portfolio.find((prop: any) => prop.id === property.id);
      if (portfolioProperty && portfolioProperty.user_info) {
        const userInfo = portfolioProperty.user_info;
        
        // Prefill monthly costs
        if (userInfo.monthly_costs) {
          setMonthlyCosts({
            monthlyMortgage: userInfo.monthly_costs.monthly_mortgage?.toString() || '',
            hoaFee: userInfo.monthly_costs.hoa_fee?.toString() || '',
            taxes: userInfo.monthly_costs.taxes?.toString() || '',
            otherCosts: userInfo.monthly_costs.other_costs?.toString() || ''
          });
        }
        
        // Prefill financials
        if (userInfo.financials) {
          setFinancials({
            totalInvestment: userInfo.financials.total_investment?.toString() || '',
            expectedMonthlyRevenue: userInfo.financials.expected_monthly_revenue?.toString() || ''
          });
        }
      }
    }
  }, [property.id, portfolio, isInPortfolio]);

  // Load rent-to-own analysis when component mounts
  useEffect(() => {
    const loadRentToOwnAnalysis = async () => {
      setIsAnalyzing(true);
      try {
        const analysis = await analyzeProperty(property);
        const terms = generateRentToOwnTerms(property);
        const suitabilityScore = calculateSuitabilityScore(property);
        
        // Get market data for context
        let marketData = null;
        if (property.address?.zipCode) {
          marketData = await getMarketData(property.address.zipCode);
        }
        
        setRentToOwnAnalysis({
          analysis,
          terms,
          suitabilityScore,
          marketData
        });
      } catch (error) {
        console.error('Failed to load rent-to-own analysis:', error);
      } finally {
        setIsAnalyzing(false);
      }
    };

    loadRentToOwnAnalysis();
  }, [property, analyzeProperty, generateRentToOwnTerms, calculateSuitabilityScore, getMarketData]);
  
  // Calculate 5-year projections (with fallbacks for optional properties)
  const price = property.price || property.estimatedValue || property.financialData?.currentValue || 0;
  const market = property.market || { priceChangeYoY: 3, medianPrice: price, avgRentalYield: 5, daysOnMarket: 30 };
  const rental = property.rental || { 
    monthly: property.estimatedRent || property.financialData?.estimatedRent || 0, 
    annual: (property.estimatedRent || property.financialData?.estimatedRent || 0) * 12, 
    occupancyRate: property.estimatedOccupancyRate || property.financialData?.estimatedOccupancyRate || 95
  };
  
  const fiveYearRentalIncome = rental.annual * 5;
  const totalRentalReturn = fiveYearRentalIncome;
  
  const handlePortfolioClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click from triggering
    
    if (!user) return; // Do nothing if user is not logged in
    
    setIsTogglingFavorite(true);
    
    await togglePortfolio(property.id, property);
    setIsTogglingFavorite(false);
  };

  const handleRefreshClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click from triggering
    
    if (!user) return; // Do nothing if user is not logged in
    
    setIsRefreshing(true);
    try {
      // First, fetch fresh data from RentCast
      const freshPropertyData = await getRentCastPropertyById(property.id);
      
      // Then update the portfolio entry with the fresh data
      await refreshPortfolioProperty(property.id);
      
      // You could also update the local property state here if needed
      console.log('Property data refreshed successfully');
    } catch (error) {
      console.error('Failed to refresh property data:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleUpdateUserInfo = async () => {
    if (!user) return;
    
    setIsUpdating(true);
    try {
      // Prepare user_info data
      const userInfo = {
        monthly_costs: {
          monthly_mortgage: parseFloat(monthlyCosts.monthlyMortgage) || 0,
          hoa_fee: parseFloat(monthlyCosts.hoaFee) || 0,
          taxes: parseFloat(monthlyCosts.taxes) || 0,
          other_costs: parseFloat(monthlyCosts.otherCosts) || 0
        },
        financials: {
          total_investment: parseFloat(financials.totalInvestment) || 0,
          expected_monthly_revenue: parseFloat(financials.expectedMonthlyRevenue) || 0
        },
        updated_at: new Date().toISOString()
      };

      // Use the context method to update user info (this will update both API and local state)
      await updateUserInfo(property.id, userInfo, property);
      
      console.log('User info updated successfully');
    } catch (error) {
      console.error('Failed to update user info:', error);
    } finally {
      setIsUpdating(false);
    }
  };
  
  return (
    <div className="flex-1 bg-gray-50 overflow-auto">
      <div className="sticky top-0 z-10 bg-white shadow-sm p-3 md:p-4 border-b">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-0">
          <button 
            className="text-blue-600 hover:text-blue-800 font-medium flex items-center pt-10 md:pt-0"
            onClick={onBack}
          >
            <ArrowLeftIcon className="h-5 w-5 mr-1" /> Back to Properties
          </button>
          
          <div className="flex flex-col md:flex-row gap-2 md:gap-4 w-full md:w-auto">
            <button className="px-3 md:px-4 py-2 flex items-center justify-center md:justify-start text-blue-600 font-medium border border-blue-600 rounded text-sm md:text-base">
              <PhoneIcon className="h-5 w-5 mr-1 md:mr-2" /> 
              <span className="hidden md:inline">Speak with Advisor</span>
              <span className="inline md:hidden">Advisor</span>
            </button>
            
            {user && isInPortfolio(property.id) && (
              <button
                onClick={handleRefreshClick}
                disabled={isRefreshing}
                className={`px-3 md:px-4 py-2 flex items-center justify-center md:justify-start font-medium rounded text-sm md:text-base transition-colors ${
                  isRefreshing 
                    ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                    : 'text-green-600 border border-green-300 hover:text-green-700 hover:border-green-400'
                }`}
                title="Refresh property data from RentCast"
              >
                <svg 
                  className={`w-5 h-5 mr-1 md:mr-2 ${isRefreshing ? 'animate-spin' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="hidden md:inline">Refresh</span>
                <span className="inline md:hidden">Refresh</span>
              </button>
            )}
            
            <button
              onClick={handlePortfolioClick}
              disabled={isTogglingFavorite}
              className={`px-3 md:px-4 py-2 flex items-center justify-center md:justify-start font-medium rounded text-sm md:text-base transition-colors ${
                isTogglingFavorite 
                  ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                  : isInPortfolio(property.id)
                    ? 'text-green-600 border border-green-300 hover:text-green-700 hover:border-green-400'
                    : 'text-gray-600 border border-gray-300 hover:text-gray-700 hover:border-gray-400'
              }`}
              title={isInPortfolio(property.id) ? "Remove from portfolio" : "Add to portfolio"}
            >
              {isTogglingFavorite ? (
                <svg className="w-5 h-5 mr-1 md:mr-2 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              ) : isInPortfolio(property.id) ? (
                <CheckIcon className="h-5 w-5 mr-1 md:mr-2" />
              ) : (
                <PlusIcon className="h-5 w-5 mr-1 md:mr-2" />
              )}
              <span className="hidden md:inline">
                {isInPortfolio(property.id) ? 'Remove from Portfolio' : 'Add to Portfolio'}
              </span>
              <span className="inline md:hidden">
                {isInPortfolio(property.id) ? 'Remove' : 'Add'}
              </span>
            </button>
          </div>
        </div>
      </div>
      
      <div className="max-w-6xl mx-auto p-6">
        {/* Property Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {property.address?.street || 'Address not available'}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-gray-600">
            <span>{property.beds || property.bedrooms} beds</span>
            <span>•</span>
            <span>{property.baths || property.bathrooms} baths</span>
            <span>•</span>
            <span>{formatNumber(property.sqft || property.squareFeet)} sqft</span>
            <span>•</span>
            <span>Built {property.yearBuilt || 'N/A'}</span>
            <span>•</span>
            <span>{property.county || 'N/A'} County</span>
          </div>
        </div>
        
        {/* Key Insights Grid - Two columns for the two "aha moments" */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* AHA MOMENT 1: Valuation */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-blue-600 text-white p-4">
              <h2 className="text-lg font-medium">Property Value</h2>
            </div>
            <div className="p-6 text-center">
              <div className="text-sm text-blue-600 mb-1">Last Sale Price</div>
              <div className="text-3xl font-bold text-blue-600 mb-2">
                {formatCurrency(price)}
              </div>
              {property.priceRange && (
                <div className="text-gray-600 mb-4">
                  Range: {formatCurrency(property.priceRange[0])} – {formatCurrency(property.priceRange[1])}
                </div>
              )}
              
              {/* Visual Indicator of Value */}
              {property.priceRange && (
                <div className="relative h-3 bg-gray-200 rounded-full w-full max-w-xs mx-auto mb-4">
                  <div className="absolute inset-y-0 bg-blue-100 rounded-full"
                    style={{
                      left: `${(property.priceRange[0] / price) * 100 * 0.8}%`,
                      right: `${100 - ((property.priceRange[1] / price) * 100 * 0.8)}%`
                    }}
                  ></div>
                  <div className="absolute inset-y-0 w-3 bg-blue-600 rounded-full transform -translate-x-1/2"
                    style={{
                      left: '50%'
                    }}
                  ></div>
                </div>
              )}
              
              {property.lastSold && (
                <div className="text-sm text-gray-500 mb-4">
                  Last sold in {property.lastSold.year} for {formatCurrency(property.lastSold.price)}
                </div>
              )}
              
              {/* Property History Chart */}
              {property.history && Object.keys(property.history).length > 0 && (
                <div className="mt-4">
                  <PropertyHistoryChart history={property.history} />
                </div>
              )}
              
            </div>
          </div>
          
          {/* AHA MOMENT 2: Profitability Comparison */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-green-600 text-white p-4">
              <h2 className="text-lg font-medium">Rental Income</h2>
            </div>
            <div className="p-6">
              {/* User Input Form */}
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Monthly Costs</h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Mortgage</label>
                    <input
                      type="number"
                      value={monthlyCosts.monthlyMortgage}
                      onChange={(e) => setMonthlyCosts(prev => ({ ...prev, monthlyMortgage: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">HOA Fee</label>
                    <input
                      type="number"
                      value={monthlyCosts.hoaFee}
                      onChange={(e) => setMonthlyCosts(prev => ({ ...prev, hoaFee: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Taxes</label>
                    <input
                      type="number"
                      value={monthlyCosts.taxes}
                      onChange={(e) => setMonthlyCosts(prev => ({ ...prev, taxes: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Other Costs</label>
                    <input
                      type="number"
                      value={monthlyCosts.otherCosts}
                      onChange={(e) => setMonthlyCosts(prev => ({ ...prev, otherCosts: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                </div>
                
                <h3 className="text-lg font-medium text-gray-900 mb-4">Financials</h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Total Investment</label>
                    <input
                      type="number"
                      value={financials.totalInvestment}
                      onChange={(e) => setFinancials(prev => ({ ...prev, totalInvestment: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Desired Monthly Profit</label>
                    <input
                      type="number"
                      value={financials.expectedMonthlyRevenue}
                      onChange={(e) => setFinancials(prev => ({ ...prev, expectedMonthlyRevenue: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="0"
                    />
                  </div>
                </div>
                
                <button
                  onClick={handleUpdateUserInfo}
                  disabled={isUpdating}
                  className={`w-full px-4 py-2 font-medium rounded-md transition-colors ${
                    isUpdating
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                >
                  {isUpdating ? 'Saving...' : 'Save'}
                </button>
              </div>
              
              <div className="border-t border-gray-200 pt-6">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-gray-600">Rent to charge</span>
                  <span className="font-bold text-gray-900">{formatCurrency(
                    (parseFloat(monthlyCosts.monthlyMortgage) || 0) + 
                    (parseFloat(monthlyCosts.hoaFee) || 0) + 
                    (parseFloat(monthlyCosts.taxes) || 0) + 
                    (parseFloat(monthlyCosts.otherCosts) || 0) + 
                    (parseFloat(financials.expectedMonthlyRevenue) || 0)
                  )}</span>
                </div>
                
                <div className="flex justify-between items-center mb-3">
                  <span className="text-gray-600">ROI</span>
                  <span className="font-bold text-gray-900">
                    {financials.totalInvestment && financials.expectedMonthlyRevenue && parseFloat(financials.expectedMonthlyRevenue) > 0 ? 
                      (() => {
                        const months = Math.ceil(parseFloat(financials.totalInvestment) / parseFloat(financials.expectedMonthlyRevenue));
                        if (months <= 36) {
                          return `${months} months`;
                        } else {
                          const years = Math.floor(months / 12);
                          const remainingMonths = months % 12;
                          return remainingMonths > 0 ? `${years} years, ${remainingMonths} months` : `${years} years`;
                        }
                      })() : 
                      'N/A'
                    }
                  </span>
                </div>
                
                <div className="bg-green-50 rounded-lg p-4 mb-3">
                  <div className="text-sm font-medium text-green-700 mb-1">Rent to charge</div>
                  <div className="text-2xl font-bold text-gray-900">{formatCurrency(
                    (parseFloat(monthlyCosts.monthlyMortgage) || 0) + 
                    (parseFloat(monthlyCosts.hoaFee) || 0) + 
                    (parseFloat(monthlyCosts.taxes) || 0) + 
                    (parseFloat(monthlyCosts.otherCosts) || 0) + 
                    (parseFloat(financials.expectedMonthlyRevenue) || 0)
                  )}</div>
                </div>
                
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="text-sm font-medium text-blue-700 mb-1">ROI</div>
                  <div className="text-2xl font-bold text-gray-900">
                    {financials.totalInvestment && financials.expectedMonthlyRevenue && parseFloat(financials.expectedMonthlyRevenue) > 0 ? 
                      (() => {
                        const months = Math.ceil(parseFloat(financials.totalInvestment) / parseFloat(financials.expectedMonthlyRevenue));
                        if (months <= 36) {
                          return `${months} months`;
                        } else {
                          const years = Math.floor(months / 12);
                          const remainingMonths = months % 12;
                          return remainingMonths > 0 ? `${years} years, ${remainingMonths} months` : `${years} years`;
                        }
                      })() : 
                      'N/A'
                    }
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Rent-to-Own Analysis Panel */}
        {rentToOwnAnalysis && (
          <div className="bg-white rounded-lg shadow-md mb-6 overflow-hidden">
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-2">Rent-to-Own Analysis</h2>
                  <p className="text-purple-100">Investment suitability and terms optimization</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold">{rentToOwnAnalysis.suitabilityScore}</div>
                  <div className="text-sm text-purple-200">Suitability Score</div>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                {/* Option Fee */}
                <div className="text-center">
                  <div className="bg-green-100 rounded-full p-3 w-12 h-12 mx-auto mb-3 flex items-center justify-center">
                    <CurrencyDollarIcon className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {formatCurrency(rentToOwnAnalysis.terms.optionFee)}
                  </div>
                  <div className="text-sm text-gray-600">Recommended Option Fee</div>
                  <div className="text-xs text-gray-500">
                    {((rentToOwnAnalysis.terms.optionFee / price) * 100).toFixed(1)}% of property value
                  </div>
                </div>
                
                {/* Premium Rent */}
                <div className="text-center">
                  <div className="bg-blue-100 rounded-full p-3 w-12 h-12 mx-auto mb-3 flex items-center justify-center">
                    <HomeIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {formatCurrency(rentToOwnAnalysis.terms.premiumRent)}
                  </div>
                  <div className="text-sm text-gray-600">Premium Monthly Rent</div>
                  <div className="text-xs text-gray-500">
                    +{formatCurrency(rentToOwnAnalysis.terms.premiumRent - rental.monthly)} above market
                  </div>
                </div>
                
                {/* Exercise Price */}
                <div className="text-center">
                  <div className="bg-purple-100 rounded-full p-3 w-12 h-12 mx-auto mb-3 flex items-center justify-center">
                    <ArrowTrendingUpIcon className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {formatCurrency(rentToOwnAnalysis.terms.exercisePrice)}
                  </div>
                  <div className="text-sm text-gray-600">Exercise Price (3 years)</div>
                  <div className="text-xs text-gray-500">
                    {(((rentToOwnAnalysis.terms.exercisePrice - price) / price) * 100).toFixed(1)}% appreciation
                  </div>
                </div>
              </div>
              
              {/* Suitability Breakdown */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Suitability Analysis</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3">Scoring Factors</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Location (30%)</span>
                        <div className="flex items-center">
                          <div className="w-16 h-2 bg-gray-200 rounded mr-2">
                            <div className="h-2 bg-blue-500 rounded" style={{width: '75%'}}></div>
                          </div>
                          <span className="text-sm font-medium">75</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Financial (40%)</span>
                        <div className="flex items-center">
                          <div className="w-16 h-2 bg-gray-200 rounded mr-2">
                            <div className="h-2 bg-green-500 rounded" style={{width: '85%'}}></div>
                          </div>
                          <span className="text-sm font-medium">85</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Property (20%)</span>
                        <div className="flex items-center">
                          <div className="w-16 h-2 bg-gray-200 rounded mr-2">
                            <div className="h-2 bg-yellow-500 rounded" style={{width: '70%'}}></div>
                          </div>
                          <span className="text-sm font-medium">70</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Demand (10%)</span>
                        <div className="flex items-center">
                          <div className="w-16 h-2 bg-gray-200 rounded mr-2">
                            <div className="h-2 bg-purple-500 rounded" style={{width: '80%'}}></div>
                          </div>
                          <span className="text-sm font-medium">80</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3">Risk Assessment</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Market Risk</span>
                        <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">LOW</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Tenant Risk</span>
                        <span className="px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">MEDIUM</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Maintenance Risk</span>
                        <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">LOW</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Exercise Risk</span>
                        <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">LOW</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Action Buttons */}
              <div className="border-t border-gray-200 pt-6 mt-6">
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setShowCalculator(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center"
                  >
                    <ChartBarIcon className="h-4 w-4 mr-2" />
                    Investment Calculator
                  </button>
                  <button className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
                    Generate Terms Sheet
                  </button>
                  <button className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors">
                    Market Comparables
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Loading State for Analysis */}
        {isAnalyzing && (
          <div className="bg-white rounded-lg shadow-md mb-6 p-8">
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <span className="ml-3 text-gray-600">Analyzing rent-to-own potential...</span>
            </div>
          </div>
        )}

        {/* Financial Projections Panel */}
        <div className="bg-white rounded-lg shadow-md mb-6 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white p-6">
            <h2 className="text-2xl font-bold mb-2">Financial Projections</h2>
            <p className="text-indigo-100">3-5 year investment scenario modeling</p>
          </div>
          
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Traditional Rental Scenario */}
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-3">Traditional Rental (5 years)</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Rental Income:</span>
                    <span className="font-medium">{formatCurrency(rental.annual * 5)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Property Appreciation:</span>
                    <span className="font-medium">{formatCurrency(price * 0.15)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium text-gray-900">Total Return:</span>
                    <span className="font-bold text-blue-600">{formatCurrency(rental.annual * 5 + price * 0.15)}</span>
                  </div>
                </div>
              </div>
              
              {/* Rent-to-Own Scenario */}
              {rentToOwnAnalysis && (
                <div className="bg-green-50 rounded-lg p-4">
                  <h3 className="font-semibold text-green-900 mb-3">Rent-to-Own (3 years)</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Option Fee:</span>
                      <span className="font-medium">{formatCurrency(rentToOwnAnalysis.terms.optionFee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Premium Rent (36 months):</span>
                      <span className="font-medium">{formatCurrency((rentToOwnAnalysis.terms.premiumRent - rental.monthly) * 36)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Exercise Profit:</span>
                      <span className="font-medium">{formatCurrency(rentToOwnAnalysis.terms.exercisePrice - price)}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2">
                      <span className="font-medium text-gray-900">Total Return:</span>
                      <span className="font-bold text-green-600">
                        {formatCurrency(
                          rentToOwnAnalysis.terms.optionFee + 
                          (rentToOwnAnalysis.terms.premiumRent - rental.monthly) * 36 + 
                          (rentToOwnAnalysis.terms.exercisePrice - price)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* ROI Comparison */}
            {rentToOwnAnalysis && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <h3 className="font-semibold text-gray-900 mb-4">Return on Investment Comparison</h3>
                <div className="mb-2 text-xs text-gray-500 italic">Example data shown below</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600 mb-1">12.5% <span className="text-xs text-gray-400">(Example)</span></div>
                    <div className="text-sm text-gray-600">Traditional IRR</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600 mb-1">18.7% <span className="text-xs text-gray-400">(Example)</span></div>
                    <div className="text-sm text-gray-600">Rent-to-Own IRR</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600 mb-1">+6.2% <span className="text-xs text-gray-400">(Example)</span></div>
                    <div className="text-sm text-gray-600">Advantage</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-gray-400 text-center">
                  * ROI values above are for illustration only. Replace with actual analysis for live data.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* AHA MOMENT 3: Market Analysis */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Market Trends */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-yellow-600 text-white p-4">
              <h2 className="text-lg font-medium">Market Trends</h2>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-500 mb-1">Median Sale Price</div>
                  <div className="text-xl font-bold text-gray-900">{formatCurrency(market.medianPrice)}</div>
                  <div className="flex items-center text-green-600 text-sm">
                    <span>↑ {market.priceChangeYoY}% YoY</span>
                  </div>
                </div>
                
                <div>
                  <div className="text-sm text-gray-500 mb-1">Average Rental Yield</div>
                  <div className="text-xl font-bold text-gray-900">{market.avgRentalYield}%</div>
                  <div className="text-sm text-gray-500">Local average</div>
                </div>
                
                <div>
                  <div className="text-sm text-gray-500 mb-1">Avg. Days on Market</div>
                  <div className="text-xl font-bold text-gray-900">{market.daysOnMarket} days</div>
                  <div className="text-sm text-gray-500">Fast-moving market</div>
                </div>
                
                <div>
                  <div className="text-sm text-gray-500 mb-1">Price Per Sq Ft</div>
                  <div className="text-xl font-bold text-gray-900">${Math.round(price / (property.sqft || property.squareFeet))}</div>
                  <div className="text-sm text-gray-500">Current property</div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Map View */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-purple-600 text-white p-4">
              <h2 className="text-lg font-medium">Location</h2>
            </div>
            <div className="p-6">
              <div className="bg-gray-200 rounded-lg h-48 flex items-center justify-center">
                <span className="text-gray-500">Map View Coming Soon</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Investment Calculator Modal */}
      {showCalculator && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="max-w-6xl w-full max-h-[90vh] overflow-auto">
            <CalculatorComponent 
              property={property} 
              onClose={() => setShowCalculator(false)} 
            />
          </div>
        </div>
      )}
    </div>
  );
}
