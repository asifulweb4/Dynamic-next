'use client';

import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { Property, InvestmentMetrics, MarketData } from '../types/property';
import { useApiRequest } from '../hooks/useApiRequest';
import { normalizeTimestamp } from '../utils/format';
import { useApi } from '../contexts/ApiContext';
import { requestDeduplicator } from '../utils/requestDeduplicator';

interface RentToOwnContextProps {
  // Analysis methods
  analyzeProperty: (property: Property) => Promise<InvestmentMetrics | null>;
  getMarketData: (zipCode: string) => Promise<MarketData | null>;
  calculateSuitabilityScore: (property: Property) => number;
  generateRentToOwnTerms: (property: Property) => {
    optionFee: number;
    premiumRent: number;
    exercisePrice: number;
    termLength: number;
  };
  
  // New Phase 2 methods
  getComprehensiveAnalysis: (propertyId: string) => Promise<any | null>;
  getNeighborhoodAnalysis: (zipCode: string) => Promise<any | null>;
  
  // State management
  isAnalyzing: boolean;
  analysisCache: Map<string, InvestmentMetrics>;
  marketDataCache: Map<string, MarketData>;
  
  // Utility methods
  refreshAnalysis: (propertyId: string) => Promise<void>;
  clearCache: () => void;
  getCacheStats?: () => any;
}

const RentToOwnContext = createContext<RentToOwnContextProps | undefined>(undefined);

export const RentToOwnProvider = ({ children }: { children: ReactNode }) => {
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisCache, setAnalysisCache] = useState<Map<string, InvestmentMetrics>>(new Map());
  const [marketDataCache, setMarketDataCache] = useState<Map<string, MarketData>>(() => {
    // Initialize with localStorage data if available
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('marketDataCache');
        if (stored) {
          const parsed = JSON.parse(stored);
          const map = new Map();
          Object.entries(parsed).forEach(([key, value]: [string, any]) => {
            // Only restore recent data (within 24 hours)
            if (value && isMarketDataRecent(value.lastUpdated)) {
              map.set(key, {
                ...value,
                lastUpdated: new Date(value.lastUpdated)
              });
            }
          });
          return map;
        }
      } catch (error) {
        console.warn('Failed to restore market data cache:', error);
      }
    }
    return new Map();
  });
  
  const { user } = useAuth();
  const api = useApiRequest();
  const { setError } = useApi();

  // Track ongoing requests to prevent duplicates
  const [ongoingRequests, setOngoingRequests] = useState<Map<string, Promise<any>>>(new Map());

  // Persist market data cache to localStorage
  const persistMarketDataCache = (cache: Map<string, MarketData>) => {
    if (typeof window !== 'undefined') {
      try {
        const cacheObj = Object.fromEntries(cache.entries());
        localStorage.setItem('marketDataCache', JSON.stringify(cacheObj));
      } catch (error) {
        console.warn('Failed to persist market data cache:', error);
      }
    }
  };

  // Analyze a property for rent-to-own suitability
  const analyzeProperty = async (property: Property): Promise<InvestmentMetrics | null> => {
    if (!user) {
      setError('Please log in to analyze properties');
      return null;
    }

    // Check cache first
    const cached = analysisCache.get(property.id);
    if (cached && isAnalysisRecent(cached.calculatedAt)) {
      return cached;
    }

    // Check if there's already an ongoing request for this property
    const requestKey = `analyze-${property.id}`;
    const ongoingRequest = ongoingRequests.get(requestKey);
    if (ongoingRequest) {
      return ongoingRequest;
    }

    setIsAnalyzing(true);
    const analysisPromise = (async () => {
      try {
        // Get market data for the property's location
        const marketData = await getMarketData(property.address.zipCode);
        
        // Calculate suitability score
        const suitabilityScore = calculateSuitabilityScore(property);
        
        // Generate rent-to-own terms
        const terms = generateRentToOwnTerms(property);
        
        // Safe access to financial data with fallbacks
        const financialData = property.financialData || {};
        const currentValue = financialData.currentValue || property.estimatedValue || property.price || 0;
        const estimatedRent = financialData.estimatedRent || property.estimatedRent || 0;
        const estimatedProfit = financialData.estimatedProfit || 0;
        const estimatedCapRate = financialData.estimatedCapRate || property.estimatedCapRate || 0;
        const estimatedROI = financialData.estimatedROI || property.estimatedROI || 0;
        
        // Create investment metrics
        const metrics: InvestmentMetrics = {
          propertyId: property.id,
          basicMetrics: {
            purchasePrice: financialData.purchasePrice || currentValue,
            currentValue: currentValue,
            monthlyRent: estimatedRent,
            annualRent: estimatedRent * 12,
            grossYield: currentValue > 0 ? (estimatedRent * 12) / currentValue : 0,
            netYield: currentValue > 0 ? estimatedProfit * 12 / currentValue : 0,
            capRate: estimatedCapRate,
            cashOnCashReturn: estimatedROI,
            totalROI: estimatedROI,
            appreciation: marketData?.priceAppreciation.oneYear || 0.03,
            netCashFlow: estimatedProfit
          },
          rentToOwnMetrics: {
            optionFee: {
              recommended: terms.optionFee,
              range: [terms.optionFee * 0.8, terms.optionFee * 1.2],
              asPercentOfValue: currentValue > 0 ? terms.optionFee / currentValue : 0
            },
          premiumRent: {
            recommended: terms.premiumRent,
            marketRent: estimatedRent,
            premium: terms.premiumRent - estimatedRent,
            premiumPercentage: estimatedRent > 0 ? (terms.premiumRent - estimatedRent) / estimatedRent : 0
          },
          exercisePrice: {
            initial: currentValue,
            projected: terms.exercisePrice,
            appreciationRate: marketData?.priceAppreciation.oneYear || 0.03
          },
          tenantProfile: {
            targetIncome: [terms.premiumRent * 3, terms.premiumRent * 4],
            creditScoreRange: [580, 720],
            idealDemographic: determineIdealDemographic(property)
          },
          riskFactors: {
            marketVolatility: calculateMarketVolatility(marketData),
            maintenanceRisk: calculateMaintenanceRisk(property),
            tenantDefaultRisk: 0.15, // 15% default assumption
            exerciseRisk: calculateExerciseRisk(property, marketData)
          }
        },
        suitabilityScore: {
          overall: suitabilityScore,
          breakdown: {
            location: marketData ? 75 : 50,
            propertyCondition: calculatePropertyCondition(property),
            marketDemand: calculateMarketDemand(property, marketData),
            financialViability: calculateFinancialViability(property),
            riskProfile: calculateRiskProfile(property, marketData)
          },
          recommendation: getRecommendation(suitabilityScore),
          reasoning: generateReasoningPoints(property, marketData, suitabilityScore)
        },
        cashFlowProjection: generateCashFlowProjection(property, terms, marketData),
        calculatedAt: new Date()
      };

        // Cache the analysis
        setAnalysisCache(prev => new Map(prev).set(property.id, metrics));
        
        return metrics;
      } catch (error: any) {
        setError('Failed to analyze property. Please try again.');
        console.error('Property analysis error:', error);
        return null;
      } finally {
        setIsAnalyzing(false);
        // Clean up the ongoing request
        setOngoingRequests(prev => {
          const newMap = new Map(prev);
          newMap.delete(requestKey);
          return newMap;
        });
      }
    })();

    // Store the ongoing request
    setOngoingRequests(prev => new Map(prev).set(requestKey, analysisPromise));
    
    return analysisPromise;
  };

  // Circuit breaker state for failed API calls
  const [failedCalls, setFailedCalls] = useState<Map<string, { count: number; lastAttempt: number }>>(new Map());

  // Get market data for a ZIP code with global deduplication and circuit breaker pattern
  const getMarketData = async (zipCode: string): Promise<MarketData | null> => {
    if (!user) return null;

    // Use global deduplicator to prevent duplicate calls across all components
    return requestDeduplicator.deduplicate(
      `market-data-${zipCode}`,
      async () => {
        // Circuit breaker: check if we should skip this call due to recent failures
        const failureInfo = failedCalls.get(zipCode);
        if (failureInfo) {
          const timeSinceLastAttempt = Date.now() - failureInfo.lastAttempt;
          const backoffTime = Math.min(failureInfo.count * 30000, 300000); // Max 5 minutes backoff
          
          if (failureInfo.count >= 3 && timeSinceLastAttempt < backoffTime) {
            console.warn(`Circuit breaker: Skipping API call for ${zipCode} due to recent failures`);
            return null;
          }
        }

        try {
          // Use direct Firebase Functions URL in development, rewrite rule path otherwise
          const baseUrl = process.env.NODE_ENV === 'development' 
            ? 'http://127.0.0.1:5001/dynamic-re/us-central1/rentcastRouter'
            : '/api/rentcast';
          
          // Get enhanced market data from our new market intelligence service
          const response = await api.get<MarketData>(`${baseUrl}/market/${zipCode}`);
          
          // Ensure lastUpdated is a proper Date object for caching
          const marketDataWithDate: MarketData = {
            ...response,
            lastUpdated: normalizeTimestamp(response.lastUpdated)
          };
          
          // Cache the market data in local state as well
          setMarketDataCache(prev => {
            const newCache = new Map(prev).set(zipCode, marketDataWithDate);
            persistMarketDataCache(newCache);
            return newCache;
          });
          
          // Reset failure count on success
          setFailedCalls(prev => {
            const newMap = new Map(prev);
            newMap.delete(zipCode);
            return newMap;
          });
        
          return marketDataWithDate;
        } catch (error: any) {
          console.warn('Failed to get market data:', error);
          
          // Track failure for circuit breaker
          setFailedCalls(prev => {
            const newMap = new Map(prev);
            const current = newMap.get(zipCode) || { count: 0, lastAttempt: 0 };
            newMap.set(zipCode, {
              count: current.count + 1,
              lastAttempt: Date.now()
            });
            return newMap;
          });
          
          return null;
        }
      },
      24 * 60 * 60 * 1000 // 24 hour TTL
    );
  };

  // Helper functions for suitability score calculation
  const calculateLocationScore = (marketData: MarketData): number => {
    let score = 50; // Base score
    
    // Price appreciation (positive is good)
    if (marketData.priceAppreciation.oneYear > 0.05) score += 20;
    else if (marketData.priceAppreciation.oneYear > 0.02) score += 10;
    else if (marketData.priceAppreciation.oneYear < -0.02) score -= 10;
    
    // Days on market (lower is better)
    if (marketData.daysOnMarket < 30) score += 15;
    else if (marketData.daysOnMarket < 60) score += 5;
    else if (marketData.daysOnMarket > 120) score -= 10;
    
    // School rating and walk score (if available)
    if (marketData.schoolRating > 8) score += 10;
    else if (marketData.schoolRating > 6) score += 5;
    
    if (marketData.walkScore > 70) score += 5;
    else if (marketData.walkScore > 50) score += 2;
    
    return Math.max(0, Math.min(100, score));
  };

  const calculateFinancialScore = (property: Property): number => {
    let score = 50; // Base score
    const financial = property.financialData || {};
    
    // Cap rate (higher is better for rent-to-own) with safe access
    const capRate = financial.estimatedCapRate || property.estimatedCapRate || 0;
    if (capRate > 0.08) score += 25;
    else if (capRate > 0.06) score += 15;
    else if (capRate > 0.04) score += 5;
    else if (capRate < 0.02) score -= 15;
    
    // Cash flow (positive is essential) with safe access
    const profit = financial.estimatedProfit || 0;
    if (profit > 0) score += 15;
    else score -= 20;
    
    // Property value range (middle-market properties work best) with safe access
    const value = financial.currentValue || property.estimatedValue || property.price || 0;
    if (value >= 100000 && value <= 300000) score += 10;
    else if (value >= 80000 && value <= 400000) score += 5;
    else if (value > 500000) score -= 10;
    
    return Math.max(0, Math.min(100, score));
  };

  const calculatePropertyScore = (property: Property): number => {
    let score = 50; // Base score
    
    // Property age (newer is generally better)
    if (property.yearBuilt && property.yearBuilt > 2000) score += 15;
    else if (property.yearBuilt && property.yearBuilt > 1990) score += 10;
    else if (property.yearBuilt && property.yearBuilt > 1980) score += 5;
    else if (property.yearBuilt && property.yearBuilt < 1960) score -= 10;
    
    // Size considerations (not too small, not too large)
    if (property.squareFeet >= 1200 && property.squareFeet <= 2500) score += 10;
    else if (property.squareFeet >= 1000 && property.squareFeet <= 3000) score += 5;
    else if (property.squareFeet < 800) score -= 10;
    
    // Bedroom/bathroom count (family-friendly is preferred)
    if (property.bedrooms >= 3 && property.bathrooms >= 2) score += 15;
    else if (property.bedrooms >= 2 && property.bathrooms >= 1.5) score += 10;
    else if (property.bedrooms < 2) score -= 5;
    
    return Math.max(0, Math.min(100, score));
  };

  const calculateDemandScore = (property: Property): number => {
    let score = 50; // Base score
    
    // Property type (single-family homes are preferred for rent-to-own)
    if (property.propertyType.toLowerCase().includes('single')) score += 20;
    else if (property.propertyType.toLowerCase().includes('townhouse')) score += 10;
    else if (property.propertyType.toLowerCase().includes('condo')) score += 5;
    else score -= 10;
    
    // Market context
    if (property.marketContext) {
      // Rental yield indicates demand
      if (property.marketContext.rentalYield > 0.08) score += 15;
      else if (property.marketContext.rentalYield > 0.06) score += 10;
      
      // Population growth indicates growing demand
      if (property.marketContext.populationGrowth > 0.02) score += 10;
      else if (property.marketContext.populationGrowth > 0) score += 5;
      else if (property.marketContext.populationGrowth < -0.01) score -= 10;
    }
    
    return Math.max(0, Math.min(100, score));
  };

  // Calculate suitability score based on property characteristics
  const calculateSuitabilityScore = (property: Property): number => {
    let score = 0;
    let factors = 0;
    
    // Location factor (30% weight)
    if (property.marketContext) {
      const locationScore = calculateLocationScore(property.marketContext);
      score += locationScore * 0.3;
      factors += 0.3;
    }
    
    // Financial viability (40% weight)
    const financialScore = calculateFinancialScore(property);
    score += financialScore * 0.4;
    factors += 0.4;
    
    // Property characteristics (20% weight)
    const propertyScore = calculatePropertyScore(property);
    score += propertyScore * 0.2;
    factors += 0.2;
    
    // Market demand (10% weight)
    const demandScore = calculateDemandScore(property);
    score += demandScore * 0.1;
    factors += 0.1;
    
    return factors > 0 ? Math.round((score / factors) * 100) : 50; // Default to 50 if no data
  };

  // Generate recommended rent-to-own terms
  const generateRentToOwnTerms = (property: Property): {
    optionFee: number;
    premiumRent: number;
    exercisePrice: number;
    termLength: number; // months
  } => {
    const financialData = property.financialData || {};
    const currentValue = financialData.currentValue || property.estimatedValue || property.price || 0;
    const marketRent = financialData.estimatedRent || property.estimatedRent || 0;
    
    const estimatedCapRate = financialData.estimatedCapRate || property.estimatedCapRate || 0.06;
    
    // Option fee: typically 3-7% of property value
    const optionFeePercentage = Math.min(0.07, Math.max(0.03, 
      0.05 - (estimatedCapRate - 0.06) * 2
    ));
    const optionFee = Math.round(currentValue * optionFeePercentage);
    
    // Premium rent: typically 10-25% above market rent
    const premiumPercentage = Math.min(0.25, Math.max(0.10,
      0.15 + (0.08 - estimatedCapRate) * 2
    ));
    const premiumRent = Math.round(marketRent * (1 + premiumPercentage));
    
    // Exercise price: current value + appreciation
    const appreciationRate = property.marketContext?.priceAppreciation.oneYear || 0.03;
    const termLength = 36; // 3 years standard
    const exercisePrice = Math.round(currentValue * Math.pow(1 + appreciationRate, termLength / 12));
    
    return {
      optionFee,
      premiumRent,
      exercisePrice,
      termLength
    };
  };

  // Refresh analysis for a specific property
  const refreshAnalysis = async (propertyId: string): Promise<void> => {
    // Remove from cache to force fresh analysis
    setAnalysisCache(prev => {
      const newCache = new Map(prev);
      newCache.delete(propertyId);
      return newCache;
    });
  };

  // Get comprehensive analysis using the new Phase 2 investment analyzer
  const getComprehensiveAnalysis = async (propertyId: string): Promise<any | null> => {
    if (!user) {
      setError('Please log in to get comprehensive analysis');
      return null;
    }

    setIsAnalyzing(true);
    try {
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/rentcastRouter'
        : '/api/rentcast';
      
      // Get comprehensive analysis from our new investment analysis service
      const response = await api.get<any>(`${baseUrl}/analysis/${propertyId}`);
      
      return response;
    } catch (error: any) {
      setError('Failed to get comprehensive analysis. Please try again.');
      console.error('Comprehensive analysis error:', error);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Get neighborhood analysis using the new market service
  const getNeighborhoodAnalysis = async (zipCode: string): Promise<any | null> => {
    if (!user) {
      setError('Please log in to get neighborhood analysis');
      return null;
    }

    try {
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/rentcastRouter'
        : '/api/rentcast';
      
      // Get neighborhood analysis from our new market intelligence service
      const response = await api.get<any>(`${baseUrl}/neighborhood/${zipCode}`);
      
      return response;
    } catch (error: any) {
      setError('Failed to get neighborhood analysis. Please try again.');
      console.error('Neighborhood analysis error:', error);
      return null;
    }
  };

  // Clear all caches
  const clearCache = (): void => {
    setAnalysisCache(new Map());
    setMarketDataCache(new Map());
    requestDeduplicator.clearCache('market-data');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('marketDataCache');
    }
  };

  // Debug function to check cache status
  const getCacheStats = () => {
    return {
      localMarketCache: marketDataCache.size,
      localAnalysisCache: analysisCache.size,
      globalCache: requestDeduplicator.getCacheStats()
    };
  };

  const value = {
    analyzeProperty,
    getMarketData,
    calculateSuitabilityScore,
    generateRentToOwnTerms,
    getComprehensiveAnalysis,
    getNeighborhoodAnalysis,
    isAnalyzing,
    analysisCache,
    marketDataCache,
    refreshAnalysis,
    clearCache,
    getCacheStats
  };

  return (
    <RentToOwnContext.Provider value={value}>
      {children}
    </RentToOwnContext.Provider>
  );
};

// Custom hook to use the rent-to-own context
export const useRentToOwn = () => {
  const context = useContext(RentToOwnContext);
  if (context === undefined) {
    throw new Error('useRentToOwn must be used within a RentToOwnProvider');
  }
  return context;
};

// Helper functions
function isAnalysisRecent(calculatedAt: Date | string): boolean {
  // Handle both Date objects and ISO string dates from API responses
  const normalizedDate = normalizeTimestamp(calculatedAt);
  const age = Date.now() - normalizedDate.getTime();
  return age < 30 * 60 * 1000; // 30 minutes
}

function isMarketDataRecent(lastUpdated: Date | string): boolean {
  // Handle both Date objects and ISO string dates from API responses
  const normalizedDate = normalizeTimestamp(lastUpdated);
  const age = Date.now() - normalizedDate.getTime();
  return age < 24 * 60 * 60 * 1000; // 24 hours
}

function determineIdealDemographic(property: Property): string {
  if (property.bedrooms >= 3) {
    return 'Young families with children';
  } else if (property.bedrooms === 2) {
    return 'Young professionals or small families';
  } else {
    return 'Single professionals or couples';
  }
}

function calculateMarketVolatility(marketData: MarketData | null): number {
  if (!marketData) return 0.5; // Default moderate volatility
  
  // Use days on market and price appreciation to estimate volatility
  const dom = marketData.daysOnMarket;
  const appreciation = Math.abs(marketData.priceAppreciation.oneYear);
  
  if (dom > 120 || appreciation > 0.15) return 0.8; // High volatility
  if (dom > 60 || appreciation > 0.08) return 0.6; // Moderate-high volatility
  if (dom < 30 && appreciation < 0.05) return 0.2; // Low volatility
  return 0.4; // Moderate volatility
}

function calculateMaintenanceRisk(property: Property): number {
  let risk = 0.3; // Base risk
  
  if (property.yearBuilt && property.yearBuilt < 1980) risk += 0.2;
  else if (property.yearBuilt && property.yearBuilt < 2000) risk += 0.1;
  
  if (property.squareFeet > 3000) risk += 0.1; // Larger homes = more maintenance
  
  return Math.min(0.8, risk);
}

// Utility function to get appreciation rate with fallback
function getAppreciationRate(marketData: MarketData | null): number {
  return marketData?.priceAppreciation?.oneYear ?? 0.03;
}

// Utility function to get property value with fallback
function getPropertyValue(property: Property): number {
  return property.financialData?.currentValue
    ?? property.estimatedValue
    ?? property.price
    ?? 0;
}

function calculateExerciseRisk(property: Property, marketData: MarketData | null): number {
  let risk = 0.25; // Base 25% risk of non-exercise
  
  // Adjust based on market appreciation
  const appreciation = getAppreciationRate(marketData);
  if (appreciation > 0.05) risk -= 0.1; // Strong appreciation reduces risk
  else if (appreciation < 0) risk += 0.15; // Depreciation increases risk
  
  // Adjust based on property value with safe access
  const value = getPropertyValue(property);
  if (value > 400000) risk += 0.1; // Higher values = higher risk
  else if (value < 150000) risk += 0.05; // Very low values = slight increase in risk
  
  return Math.max(0.1, Math.min(0.6, risk));
}

function calculatePropertyCondition(property: Property): number {
  let score = 70; // Base score
  
  if (property.yearBuilt && property.yearBuilt > 2010) score += 20;
  else if (property.yearBuilt && property.yearBuilt > 2000) score += 10;
  else if (property.yearBuilt && property.yearBuilt < 1970) score -= 15;
  
  return Math.max(0, Math.min(100, score));
}

function calculateMarketDemand(property: Property, marketData: MarketData | null): number {
  let score = 50; // Base score
  
  if (marketData) {
    if (marketData.daysOnMarket < 30) score += 25;
    else if (marketData.daysOnMarket < 60) score += 15;
    else if (marketData.daysOnMarket > 120) score -= 20;
    
    if (marketData.rentalYield > 0.08) score += 15;
    else if (marketData.rentalYield > 0.06) score += 10;
  }
  
  return Math.max(0, Math.min(100, score));
}

function calculateFinancialViability(property: Property): number {
  let score = 50; // Base score
  
  const financialData = property.financialData || {};
  const profit = financialData.estimatedProfit || 0;
  const capRate = financialData.estimatedCapRate || property.estimatedCapRate || 0;
  
  if (profit > 0) score += 30;
  else score -= 25;
  
  if (capRate > 0.08) score += 20;
  else if (capRate > 0.06) score += 10;
  else if (capRate < 0.04) score -= 15;
  
  return Math.max(0, Math.min(100, score));
}

function calculateRiskProfile(property: Property, marketData: MarketData | null): number {
  let score = 70; // Base score (lower risk = higher score)
  
  const marketRisk = calculateMarketVolatility(marketData);
  score -= marketRisk * 30;
  
  const maintenanceRisk = calculateMaintenanceRisk(property);
  score -= maintenanceRisk * 20;
  
  return Math.max(0, Math.min(100, score));
}

function getRecommendation(score: number): 'excellent' | 'good' | 'fair' | 'poor' {
  if (score >= 80) return 'excellent';
  if (score >= 65) return 'good';
  if (score >= 50) return 'fair';
  return 'poor';
}

function generateReasoningPoints(
  property: Property, 
  marketData: MarketData | null, 
  score: number
): string[] {
  const points: string[] = [];
  
  // Financial reasoning with safe access
  const financialData = property.financialData || {};
  const profit = financialData.estimatedProfit || 0;
  
  if (profit > 0) {
    points.push('Positive cash flow provides stable income foundation');
  } else {
    points.push('Negative cash flow increases investment risk');
  }
  
  // Market reasoning
  if (marketData) {
    if (marketData.priceAppreciation.oneYear > 0.05) {
      points.push('Strong market appreciation supports property value growth');
    } else if (marketData.priceAppreciation.oneYear < 0) {
      points.push('Market depreciation may affect tenant exercise decisions');
    }
    
    if (marketData.daysOnMarket < 45) {
      points.push('Fast-moving market indicates strong demand');
    }
  }
  
  // Property reasoning
  if (property.bedrooms >= 3 && property.bathrooms >= 2) {
    points.push('Family-friendly layout appeals to rent-to-own tenants');
  }
  
  if (property.yearBuilt && property.yearBuilt > 2000) {
    points.push('Newer construction reduces maintenance concerns');
  }
  
  // Overall assessment
  if (score >= 70) {
    points.push('Property shows strong rent-to-own potential');
  } else if (score < 50) {
    points.push('Consider alternative investment strategies for this property');
  }
  
  return points;
}

function generateCashFlowProjection(
  property: Property, 
  terms: any, 
  marketData: MarketData | null
): any {
  // Simplified cash flow projection
  const monthlyRent = terms.premiumRent;
  const financialData = property.financialData || {};
  const monthlyExpenses = (financialData.estimatedExpenses || 0) / 12;
  const monthlyNetCashFlow = monthlyRent - monthlyExpenses;
  
  const currentValue = financialData.currentValue || property.estimatedValue || property.price || 0;
  
  const exercisedScenario = Array.from({ length: 36 }, (_, i) => ({
    month: i + 1,
    rent: monthlyRent,
    expenses: monthlyExpenses,
    netCashFlow: monthlyNetCashFlow,
    cumulativeCashFlow: (i + 1) * monthlyNetCashFlow + (i === 35 ? terms.exercisePrice - currentValue : 0),
    propertyValue: currentValue * Math.pow(1.03, (i + 1) / 12)
  }));
  
  const notExercisedScenario = Array.from({ length: 36 }, (_, i) => ({
    month: i + 1,
    rent: monthlyRent,
    expenses: monthlyExpenses,
    netCashFlow: monthlyNetCashFlow,
    cumulativeCashFlow: (i + 1) * monthlyNetCashFlow,
    propertyValue: currentValue * Math.pow(1.03, (i + 1) / 12)
  }));
  
  return {
    scenarios: {
      exercised: exercisedScenario,
      notExercised: notExercisedScenario,
      earlyTermination: notExercisedScenario.slice(0, 12) // 1 year early termination
    },
    summary: {
      totalReturn: monthlyNetCashFlow * 36 + terms.optionFee,
      irr: 0.15, // Simplified IRR calculation
      npv: monthlyNetCashFlow * 30, // Simplified NPV
      paybackPeriod: terms.optionFee / monthlyNetCashFlow
    }
  };
}
