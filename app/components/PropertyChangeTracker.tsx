'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Property, InvestmentMetrics } from '../types/property';
import { useRentToOwn } from '../context/RentToOwnContext';
import { usePortfolio } from '../context/PortfolioContext';
import { formatCurrency, formatPercentage } from '../utils/format';
import { 
  BellIcon, 
  ExclamationTriangleIcon, 
  ArrowTrendingUpIcon, 
  ArrowTrendingDownIcon,
  HomeIcon,
  CurrencyDollarIcon
} from '@heroicons/react/24/outline';

// Types for change tracking
export interface PropertyChangeEvent {
  propertyId: string;
  changeType: 'value' | 'market' | 'rent' | 'score';
  previousValue: number;
  currentValue: number;
  changePercentage: number;
  timestamp: Date;
  significance: 'minor' | 'moderate' | 'major';
  marketContext?: any;
}

export interface ChangeTrackingConfig {
  valueChangeThreshold: number;
  marketChangeThreshold: number;
  rentChangeThreshold: number;
  scoreChangeThreshold: number;
  notificationPreferences: {
    email: boolean;
    push: boolean;
    dashboard: boolean;
  };
}

interface PropertyChangeTrackerProps {
  properties: Property[];
  onPropertyChange?: (change: PropertyChangeEvent) => void;
}

const DEFAULT_CONFIG: ChangeTrackingConfig = {
  valueChangeThreshold: 5, // 5% change threshold
  marketChangeThreshold: 3, // 3% market change threshold
  rentChangeThreshold: 4, // 4% rent change threshold
  scoreChangeThreshold: 10, // 10 point score change threshold
  notificationPreferences: {
    email: true,
    push: true,
    dashboard: true
  }
};

export default function PropertyChangeTracker({ 
  properties, 
  onPropertyChange 
}: PropertyChangeTrackerProps) {
  const [config, setConfig] = useState<ChangeTrackingConfig>(DEFAULT_CONFIG);
  const [changes, setChanges] = useState<PropertyChangeEvent[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date>(new Date());
  
  const { analyzeProperty, getMarketData, calculateSuitabilityScore } = useRentToOwn();
  const { portfolio } = usePortfolio();

  // Store previous values for comparison
  const [previousValues, setPreviousValues] = useState<Map<string, {
    value: number;
    rent: number;
    score: number;
    marketData: any;
  }>>(new Map());

  // Check for property changes
  const checkForChanges = useCallback(async () => {
    if (!properties.length || isTracking) return;
    
    setIsTracking(true);
    const newChanges: PropertyChangeEvent[] = [];

    try {
      for (const property of properties) {
        const propertyId = property.id;
        const previous = previousValues.get(propertyId);
        
        // Get current values
        const currentValue = property.financialData?.currentValue || property.estimatedValue || property.price || 0;
        const currentRent = property.financialData?.estimatedRent || property.estimatedRent || 0;
        const currentScore = calculateSuitabilityScore(property);
        const currentMarketData = await getMarketData(property.address.zipCode);

        if (previous) {
          // Check value changes
          const valueChange = calculatePercentageChange(previous.value, currentValue);
          if (Math.abs(valueChange) >= config.valueChangeThreshold) {
            newChanges.push({
              propertyId,
              changeType: 'value',
              previousValue: previous.value,
              currentValue,
              changePercentage: valueChange,
              timestamp: new Date(),
              significance: getSignificance(Math.abs(valueChange), config.valueChangeThreshold),
              marketContext: currentMarketData
            });
          }

          // Check rent changes
          const rentChange = calculatePercentageChange(previous.rent, currentRent);
          if (Math.abs(rentChange) >= config.rentChangeThreshold) {
            newChanges.push({
              propertyId,
              changeType: 'rent',
              previousValue: previous.rent,
              currentValue: currentRent,
              changePercentage: rentChange,
              timestamp: new Date(),
              significance: getSignificance(Math.abs(rentChange), config.rentChangeThreshold),
              marketContext: currentMarketData
            });
          }

          // Check score changes
          const scoreChange = currentScore - previous.score;
          if (Math.abs(scoreChange) >= config.scoreChangeThreshold) {
            newChanges.push({
              propertyId,
              changeType: 'score',
              previousValue: previous.score,
              currentValue: currentScore,
              changePercentage: (scoreChange / previous.score) * 100,
              timestamp: new Date(),
              significance: getSignificance(Math.abs(scoreChange), config.scoreChangeThreshold),
              marketContext: currentMarketData
            });
          }

          // Check market changes
          if (currentMarketData && previous.marketData) {
            const marketChange = calculatePercentageChange(
              previous.marketData.medianHomePrice, 
              currentMarketData.medianHomePrice
            );
            if (Math.abs(marketChange) >= config.marketChangeThreshold) {
              newChanges.push({
                propertyId,
                changeType: 'market',
                previousValue: previous.marketData.medianHomePrice,
                currentValue: currentMarketData.medianHomePrice,
                changePercentage: marketChange,
                timestamp: new Date(),
                significance: getSignificance(Math.abs(marketChange), config.marketChangeThreshold),
                marketContext: currentMarketData
              });
            }
          }
        }

        // Update previous values
        setPreviousValues(prev => new Map(prev.set(propertyId, {
          value: currentValue,
          rent: currentRent,
          score: currentScore,
          marketData: currentMarketData
        })));
      }

      // Add new changes and notify
      if (newChanges.length > 0) {
        setChanges(prev => [...newChanges, ...prev].slice(0, 50)); // Keep last 50 changes
        newChanges.forEach(change => {
          if (onPropertyChange) {
            onPropertyChange(change);
          }
        });
      }

      setLastCheck(new Date());
    } catch (error) {
      console.error('Error checking for property changes:', error);
    } finally {
      setIsTracking(false);
    }
  }, [properties, previousValues, config, onPropertyChange, analyzeProperty, getMarketData, calculateSuitabilityScore, isTracking]);

  // Periodic change checking
  useEffect(() => {
    const interval = setInterval(checkForChanges, 5 * 60 * 1000); // Check every 5 minutes
    return () => clearInterval(interval);
  }, [checkForChanges]);

  // Initial setup
  useEffect(() => {
    if (properties.length > 0 && previousValues.size === 0) {
      checkForChanges();
    }
  }, [properties, checkForChanges, previousValues.size]);

  // Helper functions
  const calculatePercentageChange = (oldValue: number, newValue: number): number => {
    if (oldValue === 0) return 0;
    return ((newValue - oldValue) / oldValue) * 100;
  };

  const getSignificance = (changeAmount: number, threshold: number): 'minor' | 'moderate' | 'major' => {
    if (changeAmount >= threshold * 3) return 'major';
    if (changeAmount >= threshold * 2) return 'moderate';
    return 'minor';
  };

  const getChangeIcon = (changeType: string, changePercentage: number) => {
    const isPositive = changePercentage > 0;
    
    switch (changeType) {
      case 'value':
        return isPositive ? 
          <ArrowTrendingUpIcon className="w-5 h-5 text-green-600" /> : 
          <ArrowTrendingDownIcon className="w-5 h-5 text-red-600" />;
      case 'rent':
        return <CurrencyDollarIcon className={`w-5 h-5 ${isPositive ? 'text-green-600' : 'text-red-600'}`} />;
      case 'score':
        return isPositive ? 
          <ArrowTrendingUpIcon className="w-5 h-5 text-blue-600" /> : 
          <ArrowTrendingDownIcon className="w-5 h-5 text-orange-600" />;
      case 'market':
        return <HomeIcon className={`w-5 h-5 ${isPositive ? 'text-green-600' : 'text-red-600'}`} />;
      default:
        return <BellIcon className="w-5 h-5 text-gray-600" />;
    }
  };

  const getSignificanceColor = (significance: string) => {
    switch (significance) {
      case 'major': return 'border-l-red-500 bg-red-50';
      case 'moderate': return 'border-l-yellow-500 bg-yellow-50';
      case 'minor': return 'border-l-blue-500 bg-blue-50';
      default: return 'border-l-gray-500 bg-gray-50';
    }
  };

  const getPropertyAddress = (propertyId: string) => {
    const property = properties.find(p => p.id === propertyId);
    return property ? `${property.address.street}, ${property.address.city}` : 'Unknown Property';
  };

  const formatChangeType = (changeType: string) => {
    switch (changeType) {
      case 'value': return 'Property Value';
      case 'rent': return 'Rent Estimate';
      case 'score': return 'Investment Score';
      case 'market': return 'Market Conditions';
      default: return changeType;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <BellIcon className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl font-semibold text-gray-900">Property Change Tracker</h2>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm text-gray-500">
            Last check: {lastCheck.toLocaleTimeString()}
          </span>
          {isTracking && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          )}
        </div>
      </div>

      {/* Configuration Panel */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Alert Thresholds</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Value Change (%)</label>
            <input
              type="number"
              value={config.valueChangeThreshold}
              onChange={(e) => setConfig(prev => ({
                ...prev,
                valueChangeThreshold: Number(e.target.value)
              }))}
              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Market Change (%)</label>
            <input
              type="number"
              value={config.marketChangeThreshold}
              onChange={(e) => setConfig(prev => ({
                ...prev,
                marketChangeThreshold: Number(e.target.value)
              }))}
              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Rent Change (%)</label>
            <input
              type="number"
              value={config.rentChangeThreshold}
              onChange={(e) => setConfig(prev => ({
                ...prev,
                rentChangeThreshold: Number(e.target.value)
              }))}
              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Score Change (pts)</label>
            <input
              type="number"
              value={config.scoreChangeThreshold}
              onChange={(e) => setConfig(prev => ({
                ...prev,
                scoreChangeThreshold: Number(e.target.value)
              }))}
              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Recent Changes */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Changes</h3>
        {changes.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <BellIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>No significant changes detected</p>
            <p className="text-sm">Changes will appear here when thresholds are exceeded</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {changes.map((change, index) => (
              <div
                key={index}
                className={`border-l-4 p-4 rounded-r-lg ${getSignificanceColor(change.significance)}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    {getChangeIcon(change.changeType, change.changePercentage)}
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <h4 className="font-medium text-gray-900">
                          {formatChangeType(change.changeType)}
                        </h4>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          change.significance === 'major' ? 'bg-red-100 text-red-800' :
                          change.significance === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          {change.significance}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        {getPropertyAddress(change.propertyId)}
                      </p>
                      <div className="flex items-center space-x-4 text-sm">
                        <span className="text-gray-500">
                          From: {change.changeType === 'score' ? 
                            change.previousValue.toFixed(0) : 
                            formatCurrency(change.previousValue)
                          }
                        </span>
                        <span className="text-gray-500">
                          To: {change.changeType === 'score' ? 
                            change.currentValue.toFixed(0) : 
                            formatCurrency(change.currentValue)
                          }
                        </span>
                        <span className={`font-medium ${
                          change.changePercentage > 0 ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {change.changePercentage > 0 ? '+' : ''}{formatPercentage(change.changePercentage / 100)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-gray-500">
                    {change.timestamp.toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
