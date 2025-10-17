// Base Property interface with enhanced structure for rent-to-own analysis
export interface Property {
  id: string;
  // Enhanced address structure
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    county?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  
  // Basic property details
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  propertyType: string;
  yearBuilt?: number;
  
  // Financial data structure
  financialData: {
    currentValue: number;
    purchasePrice?: number;
    estimatedRent: number;
    estimatedROI: number;
    estimatedCapRate: number;
    estimatedOccupancyRate: number;
    estimatedRevenue: number;
    estimatedExpenses: number;
    estimatedProfit: number;
  };
  
  // Rent-to-own specific metrics
  rentToOwnMetrics?: {
    suitabilityScore: number;
    optionFeeRecommendation: number;
    premiumRentSuggestion: number;
    targetDemographic: string;
    projectedExerciseRate: number;
    riskAssessment: {
      marketRisk: 'low' | 'medium' | 'high';
      tenantRisk: 'low' | 'medium' | 'high';
      maintenanceRisk: 'low' | 'medium' | 'high';
    };
  };
  
  // Market context data
  marketContext?: MarketData;
  
  // Investment metrics
  investmentMetrics?: InvestmentMetrics;
  
  // Ownership and tracking
  ownerId?: string;
  status: 'active' | 'sold' | 'under_contract' | 'withdrawn';
  createdAt: Date;
  updatedAt: Date;
  
  // User-specific financial data
  user_info?: {
    monthly_costs?: {
      monthly_mortgage?: number;
      hoa_fee?: number;
      taxes?: number;
      other_costs?: number;
    };
    financials?: {
      total_investment?: number;
      expected_monthly_revenue?: number;
    };
    updated_at?: string;
  };
  
  estimatedValue?: number;
  estimatedRent?: number;
  estimatedROI?: number;
  estimatedCapRate?: number;
  estimatedOccupancyRate?: number;
  estimatedRevenue?: number;
  estimatedExpenses?: number;
  estimatedProfit?: number;
  county?: string;
  price?: number;
  priceRange?: [number, number];
  lastSold?: {
    year: number;
    price: number;
  };
  beds?: number;
  baths?: number;
  sqft?: number;
  rental?: {
    monthly: number;
    annual: number;
    capRate: number;
    occupancyRate: number;
    netCashFlow: number;
  };
  shortTerm?: {
    monthly: number;
    annual: number;
    occupancyRate: number;
    netCashFlow: number;
    capRate: number;
  };
  market?: {
    medianPrice: number;
    priceChangeYoY: number;
    avgRentalYield: number;
    daysOnMarket: number;
  };
  salesComps?: Array<{
    address: string;
    price: number;
    beds: number;
    baths: number;
    sqft: number;
    soldDate: string;
    distance: number;
  }>;
  history?: Record<string, {
    event: string;
    date: string;
    price: number;
  }>;
}

// Market data interface
export interface MarketData {
  id: string;
  zipCode: string;
  medianHomePrice: number;
  medianRent: number;
  priceAppreciation: {
    oneYear: number;
    threeYear: number;
    fiveYear: number;
  };
  rentalYield: number;
  daysOnMarket: number;
  inventoryLevels: number;
  populationGrowth: number;
  unemploymentRate: number;
  crimeIndex: number;
  schoolRating: number;
  walkScore: number;
  lastUpdated: Date | string;
}

// Investment metrics interface
export interface InvestmentMetrics {
  propertyId: string;
  basicMetrics: BasicMetrics;
  rentToOwnMetrics: RentToOwnMetrics;
  suitabilityScore: SuitabilityScore;
  cashFlowProjection: CashFlowAnalysis;
  calculatedAt: Date;
}

export interface BasicMetrics {
  purchasePrice: number;
  currentValue: number;
  monthlyRent: number;
  annualRent: number;
  grossYield: number;
  netYield: number;
  capRate: number;
  cashOnCashReturn: number;
  totalROI: number;
  appreciation: number;
  netCashFlow: number;
}

export interface RentToOwnMetrics {
  optionFee: {
    recommended: number;
    range: [number, number];
    asPercentOfValue: number;
  };
  premiumRent: {
    recommended: number;
    marketRent: number;
    premium: number;
    premiumPercentage: number;
  };
  exercisePrice: {
    initial: number;
    projected: number;
    appreciationRate: number;
  };
  tenantProfile: {
    targetIncome: [number, number];
    creditScoreRange: [number, number];
    idealDemographic: string;
  };
  riskFactors: {
    marketVolatility: number;
    maintenanceRisk: number;
    tenantDefaultRisk: number;
    exerciseRisk: number;
  };
}

export interface SuitabilityScore {
  overall: number; // 0-100
  breakdown: {
    location: number;
    propertyCondition: number;
    marketDemand: number;
    financialViability: number;
    riskProfile: number;
  };
  recommendation: 'excellent' | 'good' | 'fair' | 'poor';
  reasoning: string[];
}

export interface CashFlowAnalysis {
  scenarios: {
    exercised: MonthlyProjection[];
    notExercised: MonthlyProjection[];
    earlyTermination: MonthlyProjection[];
  };
  summary: {
    totalReturn: number;
    irr: number;
    npv: number;
    paybackPeriod: number;
  };
}

export interface MonthlyProjection {
  month: number;
  rent: number;
  expenses: number;
  netCashFlow: number;
  cumulativeCashFlow: number;
  propertyValue: number;
}

// API call logging interface
export interface APICallLog {
  id: string;
  userId: string;
  propertyId?: string;
  endpoint: string;
  method: string;
  context: CallContext;
  timestamp: Date;
  responseTime: number;
  success: boolean;
  errorMessage?: string;
  rateLimitRemaining?: number;
  cacheHit: boolean;
}

export interface CallContext {
  trigger: 'user_request' | 'scheduled_refresh' | 'portfolio_add' | 'market_analysis';
  priority: 'high' | 'medium' | 'low';
  batchId?: string;
  userAgent?: string;
}

// Property change tracking interface
export interface PropertyChange {
  id: string;
  propertyId: string;
  field: string;
  oldValue: any;
  newValue: any;
  changeType: 'significant' | 'minor' | 'data_correction';
  significance: number; // 0-1 scale
  timestamp: Date;
  source: 'api_refresh' | 'manual_update' | 'market_update';
}
