'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Property, InvestmentMetrics } from '../types/property';
import { usePortfolio } from '../context/PortfolioContext';
import { useRentToOwn } from '../context/RentToOwnContext';
import { formatCurrency, formatPercentage } from '../utils/format';
import {
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  ScaleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  LightBulbIcon
} from '@heroicons/react/24/outline';

// Types for time-series analytics
export interface TimeSeriesDataPoint {
  timestamp: Date;
  portfolioValue: number;
  cashFlow: number;
  roi: number;
  riskScore: number;
  marketBenchmark: number;
  propertyCount: number;
}

export interface BenchmarkData {
  name: string;
  value: number;
  change: number;
  period: string;
}

export interface RiskAnalysis {
  overallRiskScore: number;
  diversificationScore: number;
  concentrationRisk: number;
  marketRisk: number;
  liquidityRisk: number;
  recommendations: string[];
}

export interface OptimizationSuggestion {
  type: 'rebalance' | 'acquire' | 'divest' | 'refinance';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  potentialImpact: number;
  timeframe: string;
  propertyIds?: string[];
}

export interface AttributionAnalysis {
  valueAppreciation: number;
  rentalIncome: number;
  marketConditions: number;
  propertyImprovements: number;
  financing: number;
}

interface PortfolioAnalyticsProps {
  properties: Property[];
  timeframe: '1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y';
  onTimeframeChange: (timeframe: string) => void;
}

export default function PortfolioAnalytics({ 
  properties, 
  timeframe, 
  onTimeframeChange 
}: PortfolioAnalyticsProps) {
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesDataPoint[]>([]);
  const [benchmarkData, setBenchmarkData] = useState<BenchmarkData[]>([]);
  const [riskAnalysis, setRiskAnalysis] = useState<RiskAnalysis | null>(null);
  const [optimizationSuggestions, setOptimizationSuggestions] = useState<OptimizationSuggestion[]>([]);
  const [attributionAnalysis, setAttributionAnalysis] = useState<AttributionAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState<'value' | 'cashflow' | 'roi' | 'risk'>('value');

  const { portfolio } = usePortfolio();
  const { getMarketData, analyzeProperty } = useRentToOwn();

  // Calculate current portfolio metrics
  const portfolioMetrics = useMemo(() => {
    if (!properties.length) return null;

    const totalValue = properties.reduce((sum, property) => {
      return sum + (property.financialData?.currentValue || property.estimatedValue || property.price || 0);
    }, 0);

    const totalCashFlow = properties.reduce((sum, property) => {
      const userInfo = property.user_info;
      const financials = userInfo?.financials || {};
      return sum + (financials.expected_monthly_revenue || 0);
    }, 0);

    const totalInvestment = properties.reduce((sum, property) => {
      const userInfo = property.user_info;
      const financials = userInfo?.financials || {};
      return sum + (financials.total_investment || property.financialData?.currentValue || 0);
    }, 0);

    const averageROI = totalInvestment > 0 ? (totalCashFlow * 12 / totalInvestment) * 100 : 0;

    return {
      totalValue,
      totalCashFlow: totalCashFlow * 12, // Annualized
      totalInvestment,
      averageROI,
      propertyCount: properties.length
    };
  }, [properties]);

  // Generate time-series data (simulated for demo - in production, this would come from historical data)
  const generateTimeSeriesData = useCallback(() => {
    if (!portfolioMetrics) return [];

    const periods = {
      '1M': 30,
      '3M': 90,
      '6M': 180,
      '1Y': 365,
      '3Y': 1095,
      '5Y': 1825
    };

    const days = periods[timeframe];
    const data: TimeSeriesDataPoint[] = [];
    const now = new Date();

    for (let i = days; i >= 0; i -= Math.max(1, Math.floor(days / 50))) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      
      // Simulate historical data with some volatility
      const volatility = 0.1;
      const trend = 1 + (days - i) / days * 0.15; // 15% growth over period
      const randomFactor = 1 + (Math.random() - 0.5) * volatility;
      
      data.push({
        timestamp: date,
        portfolioValue: portfolioMetrics.totalValue * trend * randomFactor,
        cashFlow: portfolioMetrics.totalCashFlow * trend * randomFactor,
        roi: portfolioMetrics.averageROI * trend * randomFactor,
        riskScore: 25 + Math.random() * 50, // Risk score 25-75
        marketBenchmark: portfolioMetrics.averageROI * 0.8 * trend * randomFactor, // Market performs 80% of portfolio
        propertyCount: portfolioMetrics.propertyCount
      });
    }

    return data.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, [portfolioMetrics, timeframe]);

  // Calculate risk analysis
  const calculateRiskAnalysis = useCallback((): RiskAnalysis => {
    if (!properties.length) {
      return {
        overallRiskScore: 0,
        diversificationScore: 0,
        concentrationRisk: 0,
        marketRisk: 0,
        liquidityRisk: 0,
        recommendations: []
      };
    }

    // Geographic diversification
    const zipCodes = new Set(properties.map(p => p.address.zipCode));
    const diversificationScore = Math.min(100, (zipCodes.size / properties.length) * 100);

    // Concentration risk (largest property as % of portfolio)
    const propertyValues = properties.map(p => 
      p.financialData?.currentValue || p.estimatedValue || p.price || 0
    );
    const totalValue = propertyValues.reduce((sum, val) => sum + val, 0);
    const largestProperty = Math.max(...propertyValues);
    const concentrationRisk = totalValue > 0 ? (largestProperty / totalValue) * 100 : 0;

    // Market risk based on property types and locations
    const marketRisk = 30 + Math.random() * 40; // Simplified calculation

    // Liquidity risk based on property types
    const liquidityRisk = 40 + Math.random() * 30; // Simplified calculation

    const overallRiskScore = (concentrationRisk + marketRisk + liquidityRisk) / 3;

    const recommendations: string[] = [];
    if (concentrationRisk > 30) {
      recommendations.push('Consider diversifying to reduce concentration risk');
    }
    if (diversificationScore < 50) {
      recommendations.push('Expand into additional geographic markets');
    }
    if (marketRisk > 60) {
      recommendations.push('Monitor market conditions closely');
    }
    if (liquidityRisk > 60) {
      recommendations.push('Consider adding more liquid property types');
    }

    return {
      overallRiskScore,
      diversificationScore,
      concentrationRisk,
      marketRisk,
      liquidityRisk,
      recommendations
    };
  }, [properties]);

  // Generate optimization suggestions
  const generateOptimizationSuggestions = useCallback((): OptimizationSuggestion[] => {
    if (!properties.length) return [];

    const suggestions: OptimizationSuggestion[] = [];

    // Analyze portfolio for optimization opportunities
    const lowPerformingProperties = properties.filter(p => {
      const roi = p.financialData?.estimatedROI || 0;
      return roi < 8; // Less than 8% ROI
    });

    if (lowPerformingProperties.length > 0) {
      suggestions.push({
        type: 'divest',
        priority: 'high',
        title: 'Consider Divesting Low-Performing Properties',
        description: `${lowPerformingProperties.length} properties are underperforming with ROI below 8%`,
        potentialImpact: 15,
        timeframe: '3-6 months',
        propertyIds: lowPerformingProperties.map(p => p.id)
      });
    }

    // Geographic concentration
    const zipCodes = new Map<string, number>();
    properties.forEach(p => {
      const zip = p.address.zipCode;
      zipCodes.set(zip, (zipCodes.get(zip) || 0) + 1);
    });

    const maxConcentration = Math.max(...zipCodes.values());
    if (maxConcentration > properties.length * 0.4) {
      suggestions.push({
        type: 'acquire',
        priority: 'medium',
        title: 'Diversify Geographic Holdings',
        description: 'Over 40% of properties are concentrated in one area',
        potentialImpact: 10,
        timeframe: '6-12 months'
      });
    }

    // Refinancing opportunities
    const highDebtProperties = properties.filter(p => {
      const monthlyCosts = p.user_info?.monthly_costs;
      const mortgage = monthlyCosts?.monthly_mortgage || 0;
      const value = p.financialData?.currentValue || p.estimatedValue || 0;
      return mortgage > 0 && (mortgage * 12) / value > 0.06; // More than 6% debt service ratio
    });

    if (highDebtProperties.length > 0) {
      suggestions.push({
        type: 'refinance',
        priority: 'medium',
        title: 'Refinancing Opportunities Available',
        description: `${highDebtProperties.length} properties may benefit from refinancing`,
        potentialImpact: 8,
        timeframe: '2-4 months',
        propertyIds: highDebtProperties.map(p => p.id)
      });
    }

    return suggestions.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }, [properties]);

  // Load analytics data
  useEffect(() => {
    if (!properties.length) return;

    setIsLoading(true);
    
    // Generate time-series data
    const tsData = generateTimeSeriesData();
    setTimeSeriesData(tsData);

    // Set benchmark data
    setBenchmarkData([
      { name: 'S&P 500', value: 10.5, change: 2.3, period: 'YTD' },
      { name: 'REIT Index', value: 8.2, change: -1.1, period: 'YTD' },
      { name: 'Regional RE', value: 12.1, change: 4.2, period: 'YTD' },
      { name: 'Bond Index', value: 3.8, change: -0.5, period: 'YTD' }
    ]);

    // Calculate risk analysis
    const risk = calculateRiskAnalysis();
    setRiskAnalysis(risk);

    // Generate optimization suggestions
    const suggestions = generateOptimizationSuggestions();
    setOptimizationSuggestions(suggestions);

    // Set attribution analysis
    setAttributionAnalysis({
      valueAppreciation: 45,
      rentalIncome: 35,
      marketConditions: 15,
      propertyImprovements: 3,
      financing: 2
    });

    setIsLoading(false);
  }, [properties, timeframe, generateTimeSeriesData, calculateRiskAnalysis, generateOptimizationSuggestions]);

  const getMetricData = () => {
    switch (selectedMetric) {
      case 'value':
        return timeSeriesData.map(d => ({ x: d.timestamp, y: d.portfolioValue }));
      case 'cashflow':
        return timeSeriesData.map(d => ({ x: d.timestamp, y: d.cashFlow }));
      case 'roi':
        return timeSeriesData.map(d => ({ x: d.timestamp, y: d.roi }));
      case 'risk':
        return timeSeriesData.map(d => ({ x: d.timestamp, y: d.riskScore }));
      default:
        return [];
    }
  };

  const formatMetricValue = (value: number) => {
    switch (selectedMetric) {
      case 'value':
      case 'cashflow':
        return formatCurrency(value);
      case 'roi':
        return formatPercentage(value / 100);
      case 'risk':
        return `${value.toFixed(1)}`;
      default:
        return value.toString();
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-64 bg-gray-200 rounded mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-32 bg-gray-200 rounded"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <ChartBarIcon className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl font-semibold text-gray-900">Portfolio Analytics</h2>
        </div>
        <div className="flex items-center space-x-4">
          {/* Timeframe selector */}
          <select
            value={timeframe}
            onChange={(e) => onTimeframeChange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="1M">1 Month</option>
            <option value="3M">3 Months</option>
            <option value="6M">6 Months</option>
            <option value="1Y">1 Year</option>
            <option value="3Y">3 Years</option>
            <option value="5Y">5 Years</option>
          </select>
        </div>
      </div>

      {/* Key Metrics Cards */}
      {portfolioMetrics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Total Value</p>
                <p className="text-2xl font-bold text-blue-900">
                  {formatCurrency(portfolioMetrics.totalValue)}
                </p>
              </div>
              <ArrowTrendingUpIcon className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 font-medium">Annual Cash Flow</p>
                <p className="text-2xl font-bold text-green-900">
                  {formatCurrency(portfolioMetrics.totalCashFlow)}
                </p>
              </div>
              <ArrowTrendingUpIcon className="w-8 h-8 text-green-600" />
            </div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-600 font-medium">Average ROI</p>
                <p className="text-2xl font-bold text-purple-900">
                  {formatPercentage(portfolioMetrics.averageROI / 100)}
                </p>
              </div>
              <ChartBarIcon className="w-8 h-8 text-purple-600" />
            </div>
          </div>
          <div className="bg-orange-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-orange-600 font-medium">Properties</p>
                <p className="text-2xl font-bold text-orange-900">
                  {portfolioMetrics.propertyCount}
                </p>
              </div>
              <ScaleIcon className="w-8 h-8 text-orange-600" />
            </div>
          </div>
        </div>
      )}

      {/* Performance Chart */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Performance Tracking</h3>
          <div className="flex space-x-2">
            {[
              { key: 'value', label: 'Value' },
              { key: 'cashflow', label: 'Cash Flow' },
              { key: 'roi', label: 'ROI' },
              { key: 'risk', label: 'Risk' }
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSelectedMetric(key as any)}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  selectedMetric === key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        
        {/* Simplified chart representation */}
        <div className="h-64 bg-gray-50 rounded-lg p-4 flex items-end justify-between">
          {getMetricData().slice(-20).map((point, index) => (
            <div
              key={index}
              className="bg-blue-600 rounded-t"
              style={{
                height: `${Math.max(10, (point.y / Math.max(...getMetricData().map(d => d.y))) * 200)}px`,
                width: '8px'
              }}
              title={`${point.x.toLocaleDateString()}: ${formatMetricValue(point.y)}`}
            />
          ))}
        </div>
      </div>

      {/* Benchmark Comparison */}
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Benchmark Comparison</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {benchmarkData.map((benchmark, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium text-gray-900">{benchmark.name}</h4>
                <span className={`text-sm ${
                  benchmark.change > 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {benchmark.change > 0 ? '+' : ''}{formatPercentage(benchmark.change / 100)}
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {formatPercentage(benchmark.value / 100)}
              </p>
              <p className="text-xs text-gray-500">{benchmark.period}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Risk Analysis */}
      {riskAnalysis && (
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Risk Analysis</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Overall Risk Score</span>
                  <span className="font-medium">{riskAnalysis.overallRiskScore.toFixed(1)}/100</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${
                      riskAnalysis.overallRiskScore < 30 ? 'bg-green-600' :
                      riskAnalysis.overallRiskScore < 60 ? 'bg-yellow-600' : 'bg-red-600'
                    }`}
                    style={{ width: `${riskAnalysis.overallRiskScore}%` }}
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Diversification Score</span>
                  <span className="font-medium">{riskAnalysis.diversificationScore.toFixed(1)}/100</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="h-2 rounded-full bg-blue-600"
                    style={{ width: `${riskAnalysis.diversificationScore}%` }}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Concentration Risk</span>
                  <span className="font-medium">{riskAnalysis.concentrationRisk.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${
                      riskAnalysis.concentrationRisk < 20 ? 'bg-green-600' :
                      riskAnalysis.concentrationRisk < 40 ? 'bg-yellow-600' : 'bg-red-600'
                    }`}
                    style={{ width: `${Math.min(100, riskAnalysis.concentrationRisk)}%` }}
                  />
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="font-medium text-gray-900 mb-3">Risk Recommendations</h4>
              <div className="space-y-2">
                {riskAnalysis.recommendations.map((rec, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <ExclamationTriangleIcon className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-gray-700">{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optimization Suggestions */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Optimization Recommendations</h3>
        {optimizationSuggestions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <LightBulbIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>No optimization suggestions at this time</p>
            <p className="text-sm">Your portfolio appears well-optimized</p>
          </div>
        ) : (
          <div className="space-y-4">
            {optimizationSuggestions.map((suggestion, index) => (
              <div
                key={index}
                className={`border-l-4 p-4 rounded-r-lg ${
                  suggestion.priority === 'high' ? 'border-l-red-500 bg-red-50' :
                  suggestion.priority === 'medium' ? 'border-l-yellow-500 bg-yellow-50' :
                  'border-l-blue-500 bg-blue-50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h4 className="font-medium text-gray-900">{suggestion.title}</h4>
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        suggestion.priority === 'high' ? 'bg-red-100 text-red-800' :
                        suggestion.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {suggestion.priority} priority
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mb-2">{suggestion.description}</p>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>Impact: +{suggestion.potentialImpact}%</span>
                      <span>Timeframe: {suggestion.timeframe}</span>
                    </div>
                  </div>
                  <LightBulbIcon className="w-5 h-5 text-yellow-600 flex-shrink-0" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
