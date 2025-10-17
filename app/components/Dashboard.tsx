'use client';

import { Property } from "../types/property";
import PropertyCard from "./PropertyCard";
import { usePortfolio } from "../context/PortfolioContext";
import { useRentToOwn } from "../context/RentToOwnContext";
import { formatCurrency, formatNumber } from "../utils/format";
import { useState, useEffect } from "react";
import { ChartBarIcon, ArrowTrendingUpIcon, HomeIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';

interface DashboardProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
  onNavigateToSearch: () => void;
}

export default function Dashboard({ properties, onSelectProperty, onNavigateToSearch }: DashboardProps) {
  const { portfolio } = usePortfolio();
  const { getMarketData } = useRentToOwn();
  const [marketPulse, setMarketPulse] = useState<any>(null);
  const [isLoadingMarket, setIsLoadingMarket] = useState(false);
  
  // Southeast Michigan ZIP codes for market analysis
  const seZipCodes = ['48239', '48915', '48045', '48180', '48183'];

  // Calculate financial summaries from portfolio properties
  const financialSummary = portfolio.reduce((summary, property) => {
    // Add defensive checks for property structure
    if (!property) return summary;
    
    const userInfo = property.user_info;
    const monthlyCosts = userInfo?.monthly_costs || {};
    const financials = userInfo?.financials || {};
    
    // Monthly costs
    const totalMonthlyCosts = (monthlyCosts.monthly_mortgage || 0) + 
                             (monthlyCosts.hoa_fee || 0) + 
                             (monthlyCosts.taxes || 0) + 
                             (monthlyCosts.other_costs || 0);
    
    // Monthly profits from user_info.expected_monthly_revenue (this is actually the expected profits)
    const monthlyProfit = financials.expected_monthly_revenue || 0;
    
    // Safe access to financial data with fallbacks
    const currentValue = property.financialData?.currentValue || 
                        property.estimatedValue || 
                        property.price || 
                        0;
    
    // Total investment and debt
    const totalInvestment = financials.total_investment || currentValue;
    const totalDebt = totalMonthlyCosts * 12; // Simplified debt calculation
    
    return {
      totalMonthlyProfits: summary.totalMonthlyProfits + monthlyProfit,
      totalAnnualProfits: summary.totalAnnualProfits + (monthlyProfit * 12),
      totalMonthlyCosts: summary.totalMonthlyCosts + totalMonthlyCosts,
      totalDebt: summary.totalDebt + totalDebt,
      totalAssetValue: summary.totalAssetValue + currentValue,
      totalInvestment: summary.totalInvestment + totalInvestment
    };
  }, {
    totalMonthlyProfits: 0,
    totalAnnualProfits: 0,
    totalMonthlyCosts: 0,
    totalDebt: 0,
    totalAssetValue: 0,
    totalInvestment: 0
  });

  // Calculate asset to debt ratio
  const assetToDebtRatio = financialSummary.totalDebt > 0 
    ? (financialSummary.totalAssetValue / financialSummary.totalDebt).toFixed(2)
    : 'N/A';

  // Calculate rent-to-own specific metrics
  const rentToOwnProperties = portfolio.filter(p => (p.rentToOwnMetrics?.suitabilityScore || 0) > 70);
  const avgSuitabilityScore = portfolio.length > 0 
  ? portfolio.reduce((sum, p) => sum + (p.rentToOwnMetrics?.suitabilityScore || 0), 0) / portfolio.length
  : 0;
  const conversionRate = rentToOwnProperties.length / Math.max(portfolio.length, 1) * 100;
  // Load market data for Southeast Michigan
  useEffect(() => {
    const loadMarketData = async () => {
      // Skip if already loading or if we already have market pulse data
      if (isLoadingMarket || marketPulse) return;
      
      setIsLoadingMarket(true);
      try {
        // Get market data for Detroit area (48239) - this will now use caching and deduplication
        const marketData = await getMarketData('48239');
        if (marketData) {
          setMarketPulse({
            marketHealth: marketData.daysOnMarket < 30 ? 'strong' : 
                         marketData.daysOnMarket < 60 ? 'moderate' : 'weak',
            averageDaysOnMarket: marketData.daysOnMarket,
            //update code
            appreciationRate: (marketData.priceAppreciation.oneYear * 100) .toFixed(1), // Convert to percentage
            medianPrice: marketData.medianHomePrice,
            rentToOwnDemand: 75 // Placeholder - would come from market analysis
          });
        }
      } catch (error) {
        console.error('Failed to load market data:', error);
      } finally {
        setIsLoadingMarket(false);
      }
    };

    // Only load once when component mounts
    loadMarketData();
  }, []); // Only load once when component mounts

  return (
    <div className="flex-1 p-4 md:p-8 bg-gray-50 overflow-auto">
      <div className="flex justify-between items-center mb-4 md:mb-6 pt-12 md:pt-0">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Dashboard</h1>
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

      {/* Enhanced Portfolio Summary Widget */}
      <div className="bg-white rounded-lg shadow-lg mb-6 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Portfolio Overview</h2>
              <p className="text-blue-100">Real Estate Investment Fund Performance</p>
            </div>
            <HomeIcon className="h-12 w-12 text-blue-200" />
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900 mb-1">{portfolio.length}</div>
              <div className="text-sm text-gray-500">Total Properties</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-1">{formatCurrency(financialSummary.totalMonthlyProfits)}</div>
              <div className="text-sm text-gray-500">Monthly Profits</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-1">{formatCurrency(financialSummary.totalAssetValue)}</div>
              <div className="text-sm text-gray-500">Total Value</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-1">{avgSuitabilityScore.toFixed(0)}</div>
              <div className="text-sm text-gray-500">Avg Suitability</div>
            </div>
          </div>
          
          {/* Rent-to-Own Metrics */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Rent-to-Own Performance</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-green-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold text-green-600">{rentToOwnProperties.length}</div>
                    <div className="text-sm text-green-700">Suitable Properties</div>
                  </div>
                  <ArrowTrendingUpIcon className="h-8 w-8 text-green-500" />
                </div>
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold text-blue-600">{conversionRate.toFixed(1)}%</div>
                    <div className="text-sm text-blue-700">Conversion Rate</div>
                  </div>
                  <ChartBarIcon className="h-8 w-8 text-blue-500" />
                </div>
              </div>
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold text-purple-600">{formatCurrency(financialSummary.totalMonthlyProfits * 1.2)}</div>
                    <div className="text-sm text-purple-700">Potential Premium</div>
                  </div>
                  <CurrencyDollarIcon className="h-8 w-8 text-purple-500" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Market Pulse Widget */}
      <div className="bg-white rounded-lg shadow-lg mb-6 overflow-hidden">
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Southeast Michigan Market Pulse</h2>
              <p className="text-green-100">Real-time market intelligence for investment decisions</p>
            </div>
            <ArrowTrendingUpIcon className="h-12 w-12 text-green-200" />
          </div>
        </div>
        
        <div className="p-6">
          {isLoadingMarket ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
              <span className="ml-3 text-gray-600">Loading market data...</span>
            </div>
          ) : marketPulse ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="text-center">
                <div className={`text-3xl font-bold mb-1 ${
                  marketPulse.marketHealth === 'strong' ? 'text-green-600' :
                  marketPulse.marketHealth === 'moderate' ? 'text-yellow-600' : 'text-red-600'
                }`}>
                  {marketPulse.marketHealth.toUpperCase()}
                </div>
                <div className="text-sm text-gray-500">Market Health</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-1">{marketPulse.averageDaysOnMarket}</div>
                <div className="text-sm text-gray-500">Avg Days on Market</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-1">{marketPulse.appreciationRate}%</div>
                <div className="text-sm text-gray-500">YoY Appreciation</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600 mb-1">{formatCurrency(marketPulse.medianPrice)}</div>
                <div className="text-sm text-gray-500">Median Price</div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              Market data temporarily unavailable
            </div>
          )}
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow cursor-pointer"
             onClick={onNavigateToSearch}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Find Properties</h3>
            <div className="bg-blue-100 rounded-full p-2">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          <p className="text-gray-600 text-sm">Search Southeast Michigan for high-potential rent-to-own properties</p>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow cursor-pointer">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Investment Calculator</h3>
            <div className="bg-green-100 rounded-full p-2">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
          <p className="text-gray-600 text-sm">Calculate traditional vs rent-to-own investment scenarios</p>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow cursor-pointer">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Market Analysis</h3>
            <div className="bg-purple-100 rounded-full p-2">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 00-2 2h2a2 2 0 002-2z" />
              </svg>
            </div>
          </div>
          <p className="text-gray-600 text-sm">Explore regional market trends and investment opportunities</p>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mb-6">
        {/* Profits Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-green-600 text-white p-4">
            <h2 className="text-lg font-medium">Profits</h2>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              <div>
                <div className="text-sm text-gray-500 mb-1">Total Monthly Profits</div>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(financialSummary.totalMonthlyProfits)}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-500 mb-1">Total Annual Profits</div>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(financialSummary.totalAnnualProfits)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Costs Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-red-600 text-white p-4">
            <h2 className="text-lg font-medium">Total Monthly Costs</h2>
          </div>
          <div className="p-6">
            <div className="text-3xl font-bold text-red-600">
              {formatCurrency(financialSummary.totalMonthlyCosts)}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              Across all portfolio properties
            </div>
          </div>
        </div>

        {/* Total Debt Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-orange-600 text-white p-4">
            <h2 className="text-lg font-medium">Total Debt</h2>
          </div>
          <div className="p-6">
            <div className="text-3xl font-bold text-orange-600">
              {formatCurrency(financialSummary.totalDebt)}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              Annual debt obligations
            </div>
          </div>
        </div>

        {/* Total Asset Value Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-blue-600 text-white p-4">
            <h2 className="text-lg font-medium">Total Asset Value</h2>
          </div>
          <div className="p-6">
            <div className="text-3xl font-bold text-blue-600">
              {formatCurrency(financialSummary.totalAssetValue)}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              Current market value
            </div>
          </div>
        </div>

        {/* Asset to Debt Ratio Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-purple-600 text-white p-4">
            <h2 className="text-lg font-medium">Asset to Debt Ratio</h2>
          </div>
          <div className="p-6">
            <div className="text-3xl font-bold text-purple-600">
              {assetToDebtRatio}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              {assetToDebtRatio !== 'N/A' && parseFloat(assetToDebtRatio) > 1 
                ? 'Healthy ratio (>1)' 
                : assetToDebtRatio !== 'N/A' 
                  ? 'Below recommended ratio' 
                  : 'No debt data available'
              }
            </div>
          </div>
        </div>

        {/* Total Investment Card */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-indigo-600 text-white p-4">
            <h2 className="text-lg font-medium">Total Investment</h2>
          </div>
          <div className="p-6">
            <div className="text-3xl font-bold text-indigo-600">
              {formatCurrency(financialSummary.totalInvestment)}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              Total capital invested
            </div>
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {properties.map(property => (
          <PropertyCard 
            key={property.id} 
            property={property} 
            onSelect={onSelectProperty} 
          />
        ))}
      </div>
    </div>
  );
}
