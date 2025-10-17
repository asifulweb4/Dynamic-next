'use client';

import React, { useState, useEffect } from 'react';
import { Property } from "../types/property";
import { usePortfolio } from "../context/PortfolioContext";
import { useRentToOwn } from "../context/RentToOwnContext";
import { formatCurrency, formatNumber } from "../utils/format";
import { 
  ChartBarIcon, 
  ArrowTrendingUpIcon, 
  HomeIcon, 
  CurrencyDollarIcon,
  BellIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline';

// Phase 4 Components
import PropertyChangeTracker from './PropertyChangeTracker';
import PortfolioAnalytics from './PortfolioAnalytics';
import ErrorBoundary from './ErrorBoundary';
import { 
  AnimatedCard, 
  AnimatedList, 
  PageTransition,
  AnimatedCounter,
  AnimatedNotification 
} from './ui/AnimationComponents';
import { 
  AccessibleButton, 
  AccessibleTabs, 
  AccessibleTooltip 
} from './ui/AccessibilityEnhancements';
import { 
  DashboardSkeleton, 
  LoadingOverlay,
  ContextualLoading 
} from './ui/EnhancedLoadingStates';
import { usePerformanceMonitor, useMemoryMonitor } from '../utils/performanceOptimizer';

// Original Dashboard Components
import PropertyCard from "./PropertyCard";

interface EnhancedDashboardProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
  onNavigateToSearch: () => void;
}

export default function EnhancedDashboard({ 
  properties, 
  onSelectProperty, 
  onNavigateToSearch 
}: EnhancedDashboardProps) {
  const { portfolio } = usePortfolio();
  const { getMarketData } = useRentToOwn();
  
  // State management
  const [marketPulse, setMarketPulse] = useState<any>(null);
  const [isLoadingMarket, setIsLoadingMarket] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [timeframe, setTimeframe] = useState<'1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y'>('1Y');
  const [showNotification, setShowNotification] = useState(false);
  const [notificationData, setNotificationData] = useState<{
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
  } | null>(null);

  // Performance monitoring
  const { metrics, startMeasure, endMeasure } = usePerformanceMonitor();
  const { memoryUsage, isHighMemory, cleanup } = useMemoryMonitor();

  // Southeast Michigan ZIP codes for market analysis
  const seZipCodes = ['48239', '48915', '48045', '48180', '48183'];

  // Calculate financial summaries from portfolio properties
  const financialSummary = portfolio.reduce((summary, property) => {
    if (!property) return summary;
    
    const userInfo = property.user_info;
    const monthlyCosts = userInfo?.monthly_costs || {};
    const financials = userInfo?.financials || {};
    
    const totalMonthlyCosts = (monthlyCosts.monthly_mortgage || 0) + 
                             (monthlyCosts.hoa_fee || 0) + 
                             (monthlyCosts.taxes || 0) + 
                             (monthlyCosts.other_costs || 0);
    
    const monthlyProfit = financials.expected_monthly_revenue || 0;
    
    const currentValue = property.financialData?.currentValue || 
                        property.estimatedValue || 
                        property.price || 
                        0;
    
    const totalInvestment = financials.total_investment || currentValue;
    const totalDebt = totalMonthlyCosts * 12;
    
    return {
      totalAssetValue: summary.totalAssetValue + currentValue,
      monthlyProfits: summary.monthlyProfits + monthlyProfit,
      totalInvestment: summary.totalInvestment + totalInvestment,
      totalDebt: summary.totalDebt + totalDebt,
      propertyCount: summary.propertyCount + 1
    };
  }, {
    totalAssetValue: 0,
    monthlyProfits: 0,
    totalInvestment: 0,
    totalDebt: 0,
    propertyCount: 0
  });

  // Calculate derived metrics
  const portfolioGrowth = financialSummary.totalInvestment > 0 
    ? ((financialSummary.totalAssetValue - financialSummary.totalInvestment) / financialSummary.totalInvestment) * 100 
    : 0;
  
  const debtToAssetRatio = financialSummary.totalAssetValue > 0 
    ? (financialSummary.totalDebt / financialSummary.totalAssetValue) * 100 
    : 0;

  // Load market data - now with caching and deduplication
  useEffect(() => {
    const loadMarketData = async () => {
      if (seZipCodes.length === 0 || marketPulse) return; // Skip if already loaded
      
      setIsLoadingMarket(true);
      startMeasure('market-data-load');
      
      try {
        // Use Promise.all but the getMarketData function now handles deduplication internally
        const marketDataPromises = seZipCodes.map(zipCode => getMarketData(zipCode));
        const marketDataResults = await Promise.all(marketDataPromises);
        
        const validMarketData = marketDataResults.filter(data => data !== null);
        
        if (validMarketData.length > 0) {
          const avgData = validMarketData.reduce((acc, data) => ({
            medianHomePrice: acc.medianHomePrice + (data!.medianHomePrice || 0),
            medianRent: acc.medianRent + (data!.medianRent || 0),
            priceAppreciation: {
              oneYear: acc.priceAppreciation.oneYear + (data!.priceAppreciation?.oneYear || 0)
            },
            rentalYield: acc.rentalYield + (data!.rentalYield || 0),
            daysOnMarket: acc.daysOnMarket + (data!.daysOnMarket || 0)
          }), {
            medianHomePrice: 0,
            medianRent: 0,
            priceAppreciation: { oneYear: 0 },
            rentalYield: 0,
            daysOnMarket: 0
          });

          const count = validMarketData.length;
          setMarketPulse({
            medianHomePrice: avgData.medianHomePrice / count,
            medianRent: avgData.medianRent / count,
            priceAppreciation: avgData.priceAppreciation.oneYear / count,
            rentalYield: avgData.rentalYield / count,
            daysOnMarket: avgData.daysOnMarket / count,
            marketHealth: avgData.priceAppreciation.oneYear / count > 0.03 ? 'strong' : 
                         avgData.priceAppreciation.oneYear / count > 0 ? 'moderate' : 'weak'
          });
        }
      } catch (error) {
        console.error('Error loading market data:', error);
        setNotificationData({
          type: 'error',
          title: 'Market Data Error',
          message: 'Failed to load market data. Please try again later.'
        });
        setShowNotification(true);
      } finally {
        setIsLoadingMarket(false);
        endMeasure('market-data-load');
      }
    };

    loadMarketData();
  }, [getMarketData, startMeasure, endMeasure, marketPulse]);

  // Handle property changes
  const handlePropertyChange = (change: any) => {
    setNotificationData({
      type: change.changePercentage > 0 ? 'success' : 'warning',
      title: 'Property Update',
      message: `${change.changeType} changed by ${Math.abs(change.changePercentage).toFixed(1)}%`
    });
    setShowNotification(true);
  };

  // Memory cleanup when high memory usage
  useEffect(() => {
    if (isHighMemory) {
      cleanup();
      setNotificationData({
        type: 'warning',
        title: 'Memory Optimization',
        message: 'Optimizing memory usage for better performance'
      });
      setShowNotification(true);
    }
  }, [isHighMemory, cleanup]);

  // Tab configuration
  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <div className="space-y-6">
          {/* Enhanced Portfolio Summary Widget */}
          <AnimatedCard className="p-6" delay={0.1}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                <HomeIcon className="w-6 h-6 mr-2 text-blue-600" />
                Portfolio Summary
              </h2>
              <AccessibleTooltip content="Your complete portfolio overview with key metrics">
                <button className="text-gray-400 hover:text-gray-600">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </button>
              </AccessibleTooltip>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-blue-600 font-medium">Total Asset Value</p>
                    <AnimatedCounter
                      value={financialSummary.totalAssetValue}
                      prefix="$"
                      className="text-2xl font-bold text-blue-900"
                    />
                  </div>
                  <HomeIcon className="w-8 h-8 text-blue-600" />
                </div>
              </div>

              <div className="bg-green-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-600 font-medium">Monthly Profits</p>
                    <AnimatedCounter
                      value={financialSummary.monthlyProfits}
                      prefix="$"
                      className="text-2xl font-bold text-green-900"
                    />
                  </div>
                  <CurrencyDollarIcon className="w-8 h-8 text-green-600" />
                </div>
              </div>

              <div className="bg-purple-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-purple-600 font-medium">Portfolio Growth</p>
                    <AnimatedCounter
                      value={portfolioGrowth}
                      suffix="%"
                      className="text-2xl font-bold text-purple-900"
                    />
                  </div>
                  <ArrowTrendingUpIcon className="w-8 h-8 text-purple-600" />
                </div>
              </div>

              <div className="bg-orange-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-orange-600 font-medium">Properties</p>
                    <AnimatedCounter
                      value={financialSummary.propertyCount}
                      className="text-2xl font-bold text-orange-900"
                    />
                  </div>
                  <ChartBarIcon className="w-8 h-8 text-orange-600" />
                </div>
              </div>
            </div>
          </AnimatedCard>

          {/* Market Pulse Widget */}
          {marketPulse && (
            <AnimatedCard className="p-6" delay={0.2}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">
                  Southeast Michigan Market Pulse
                </h2>
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                  marketPulse.marketHealth === 'strong' ? 'bg-green-100 text-green-800' :
                  marketPulse.marketHealth === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {marketPulse.marketHealth} market
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-1">Median Home Price</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(marketPulse.medianHomePrice)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-1">Price Appreciation</p>
                  <p className={`text-2xl font-bold ${
                    marketPulse.priceAppreciation > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {marketPulse.priceAppreciation > 0 ? '+' : ''}{(marketPulse.priceAppreciation * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-1">Days on Market</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {Math.round(marketPulse.daysOnMarket)}
                  </p>
                </div>
              </div>
            </AnimatedCard>
          )}

          {/* Property Grid */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Your Properties</h2>
              <AccessibleButton
                onClick={onNavigateToSearch}
                variant="primary"
                size="sm"
              >
                Add Property
              </AccessibleButton>
            </div>

            {properties.length === 0 ? (
              <AnimatedCard className="p-8 text-center">
                <HomeIcon className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Properties Yet</h3>
                <p className="text-gray-600 mb-4">
                  Start building your real estate investment portfolio
                </p>
                <AccessibleButton
                  onClick={onNavigateToSearch}
                  variant="primary"
                >
                  Search Properties
                </AccessibleButton>
              </AnimatedCard>
            ) : (
              <AnimatedList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {properties.map((property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                    onSelect={onSelectProperty}
                  />
                ))}
              </AnimatedList>
            )}
          </div>
        </div>
      )
    },
    {
      id: 'analytics',
      label: 'Analytics',
      content: (
        <ErrorBoundary>
          <PortfolioAnalytics
            properties={properties}
            timeframe={timeframe}
            onTimeframeChange={(tf) => setTimeframe(tf as any)}
          />
        </ErrorBoundary>
      )
    },
    {
      id: 'tracking',
      label: 'Change Tracking',
      content: (
        <ErrorBoundary>
          <PropertyChangeTracker
            properties={properties}
            onPropertyChange={handlePropertyChange}
          />
        </ErrorBoundary>
      )
    },
    {
      id: 'performance',
      label: 'Performance',
      content: (
        <AnimatedCard className="p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">System Performance</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Performance Metrics</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Render Time</span>
                  <span className="font-medium">{metrics.renderTime.toFixed(2)}ms</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">API Response Time</span>
                  <span className="font-medium">{metrics.apiResponseTime.toFixed(2)}ms</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Cache Hit Rate</span>
                  <span className="font-medium">{(metrics.cacheHitRate * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Memory Usage</span>
                  <span className={`font-medium ${isHighMemory ? 'text-red-600' : 'text-green-600'}`}>
                    {(memoryUsage * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
            
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">System Health</h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${
                    metrics.renderTime < 100 ? 'bg-green-500' : 
                    metrics.renderTime < 300 ? 'bg-yellow-500' : 'bg-red-500'
                  }`} />
                  <span className="text-sm">Render Performance</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${
                    metrics.cacheHitRate > 0.8 ? 'bg-green-500' : 
                    metrics.cacheHitRate > 0.5 ? 'bg-yellow-500' : 'bg-red-500'
                  }`} />
                  <span className="text-sm">Cache Efficiency</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${
                    !isHighMemory ? 'bg-green-500' : 'bg-red-500'
                  }`} />
                  <span className="text-sm">Memory Health</span>
                </div>
              </div>
              
              {isHighMemory && (
                <div className="mt-4">
                  <AccessibleButton
                    onClick={cleanup}
                    variant="secondary"
                    size="sm"
                  >
                    Optimize Memory
                  </AccessibleButton>
                </div>
              )}
            </div>
          </div>
        </AnimatedCard>
      )
    }
  ];

  if (isLoadingMarket && !marketPulse) {
    return <DashboardSkeleton />;
  }

  return (
    <ErrorBoundary>
      <PageTransition className="flex-1 p-4 md:p-8 bg-gray-50 overflow-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6 pt-12 md:pt-0">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold text-gray-900">Enhanced Dashboard</h1>
            {isHighMemory && (
              <AccessibleTooltip content="High memory usage detected">
                <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
              </AccessibleTooltip>
            )}
          </div>
          
          <div className="flex items-center space-x-3">
            <AccessibleTooltip content="System performance metrics">
              <span className="text-sm text-gray-600">
                {(metrics.cacheHitRate * 100).toFixed(0)}% cache hit
              </span>
            </AccessibleTooltip>
            
            <AccessibleButton
              onClick={onNavigateToSearch}
              variant="primary"
              size="md"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Add Property
            </AccessibleButton>
          </div>
        </div>

        {/* Enhanced Tabs */}
        <AccessibleTabs
          tabs={tabs}
          defaultTab="overview"
          onChange={setActiveTab}
        />

        {/* Loading Overlay */}
        <LoadingOverlay
          isVisible={isLoadingMarket}
          message="Loading market data..."
          type="analysis"
        />

        {/* Notifications */}
        {notificationData && (
          <AnimatedNotification
            isVisible={showNotification}
            type={notificationData.type}
            title={notificationData.title}
            message={notificationData.message}
            onClose={() => setShowNotification(false)}
            autoClose={true}
            duration={5000}
          />
        )}
      </PageTransition>
    </ErrorBoundary>
  );
}
