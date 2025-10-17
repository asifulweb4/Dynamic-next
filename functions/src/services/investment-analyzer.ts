import { Property, InvestmentMetrics, MarketData, BasicMetrics, RentToOwnMetrics, SuitabilityScore, CashFlowAnalysis } from '../types/property';
import { db, getServerTimestamp } from '../shared/firebase-admin';
import { logger } from 'firebase-functions';
import { IRR, NPV } from '@formulajs/formulajs';

// Southeast Michigan Configuration
export const SEMichiganConfig = {
  targetZipCodes: ['48239', '48915', '48045', '48180', '48183', '48197', '48174', '48228', '48219'],
  priceRanges: {
    detroit: { 
      min: 75000, 
      max: 200000, 
      optimalPremium: 0.15,
      appreciationRate: 0.035,
      rentMultiplier: 0.012
    },
    lansing: { 
      min: 150000, 
      max: 275000, 
      optimalPremium: 0.12,
      appreciationRate: 0.028,
      rentMultiplier: 0.010
    },
    suburbs: {
      min: 120000,
      max: 350000,
      optimalPremium: 0.10,
      appreciationRate: 0.032,
      rentMultiplier: 0.011
    }
  },
  marketFactors: {
    averageCapRate: 0.08,
    averageAppreciation: 0.032,
    optimalExerciseRate: 0.65, // 65% of tenants should exercise
    defaultRisk: 0.15,
    maintenanceRate: 0.08 // 8% of property value annually
  }
};

export class InvestmentAnalyzer {
  private db = db;

  constructor() {
    // Firebase Admin is now initialized in shared/firebase-admin.ts
  }

  /**
   * Calculate basic investment metrics for a property
   */
  async calculateBasicMetrics(property: Property): Promise<BasicMetrics> {
    const financialData = property.financialData || {};
    const currentValue = financialData.currentValue || property.estimatedValue || property.price || 0;
    const purchasePrice = financialData.purchasePrice || currentValue;
    
    // Estimate rent if not provided
    const monthlyRent = await this.estimateRent(property);
    const annualRent = monthlyRent * 12;
    
    // Calculate operating expenses (typically 30-50% of rent)
    const operatingExpenseRatio = this.calculateOperatingExpenseRatio(property);
    const annualExpenses = annualRent * operatingExpenseRatio;
    const netOperatingIncome = annualRent - annualExpenses;
    
    // Calculate key metrics
    const grossYield = currentValue > 0 ? annualRent / currentValue : 0;
    const netYield = currentValue > 0 ? netOperatingIncome / currentValue : 0;
    const capRate = currentValue > 0 ? netOperatingIncome / currentValue : 0;
    
    // Get market appreciation rate
    const appreciation = await this.getMarketAppreciationRate(property.address.zipCode);
    
    // Calculate cash-on-cash return (assuming 20% down payment)
    const downPayment = purchasePrice * 0.20;
    const loanAmount = purchasePrice * 0.80;
    const interestRate = 0.065; // Assume 6.5% interest rate
    const monthlyMortgage = this.calculateMortgagePayment(loanAmount, interestRate, 30);
    const annualMortgage = monthlyMortgage * 12;
    const netCashFlow = netOperatingIncome - annualMortgage;
    const cashOnCashReturn = downPayment > 0 ? netCashFlow / downPayment : 0;
    
    // Calculate total ROI including appreciation
    const totalROI = cashOnCashReturn + appreciation;

    return {
      purchasePrice,
      currentValue,
      monthlyRent,
      annualRent,
      grossYield,
      netYield,
      capRate,
      cashOnCashReturn,
      totalROI,
      appreciation,
      netCashFlow: netCashFlow / 12 // Monthly net cash flow
    };
  }

  /**
   * Calculate rent-to-own specific metrics
   */
  async calculateRentToOwnMetrics(property: Property): Promise<RentToOwnMetrics> {
    const basicMetrics = await this.calculateBasicMetrics(property);
    const marketData = await this.getMarketData(property.address.zipCode);
    
    // Generate optimal rent-to-own terms
    const terms = this.generateOptimalTerms(property, basicMetrics, marketData);
    
    // Calculate tenant profile requirements
    const tenantProfile = this.calculateTenantProfile(terms.premiumRent);
    
    // Assess risk factors
    const riskFactors = await this.calculateRiskFactors(property, marketData);

    return {
      optionFee: {
        recommended: terms.optionFee,
        range: [terms.optionFee * 0.8, terms.optionFee * 1.2],
        asPercentOfValue: basicMetrics.currentValue > 0 ? terms.optionFee / basicMetrics.currentValue : 0
      },
      premiumRent: {
        recommended: terms.premiumRent,
        marketRent: basicMetrics.monthlyRent,
        premium: terms.premiumRent - basicMetrics.monthlyRent,
        premiumPercentage: basicMetrics.monthlyRent > 0 ? (terms.premiumRent - basicMetrics.monthlyRent) / basicMetrics.monthlyRent : 0
      },
      exercisePrice: {
        initial: basicMetrics.currentValue,
        projected: terms.exercisePrice,
        appreciationRate: basicMetrics.appreciation
      },
      tenantProfile,
      riskFactors
    };
  }

  /**
   * Score property suitability for rent-to-own (0-100)
   */
  async scoreSuitability(property: Property, marketData?: MarketData): Promise<SuitabilityScore> {
    if (!marketData) {
      marketData = await this.getMarketData(property.address.zipCode);
    }

    const scores = {
      location: this.scoreLocation(property, marketData),
      propertyCondition: this.scorePropertyCondition(property),
      marketDemand: this.scoreMarketDemand(property, marketData),
      financialViability: await this.scoreFinancialViability(property),
      riskProfile: await this.scoreRiskProfile(property, marketData)
    };

    // Weighted average: Location 30%, Financial 40%, Property 20%, Demand 10%
    const overall = Math.round(
      scores.location * 0.25 +
      scores.propertyCondition * 0.20 +
      scores.marketDemand * 0.15 +
      scores.financialViability * 0.30 +
      scores.riskProfile * 0.10
    );

    const recommendation = this.getRecommendation(overall);
    const reasoning = this.generateReasoningPoints(property, marketData, scores);

    return {
      overall,
      breakdown: scores,
      recommendation,
      reasoning
    };
  }

  /**
   * Calculate comprehensive cash flow analysis
   */
  async calculateCashFlow(property: Property): Promise<CashFlowAnalysis> {
    const basicMetrics = await this.calculateBasicMetrics(property);
    const rentToOwnMetrics = await this.calculateRentToOwnMetrics(property);
    
    const scenarios = this.generateCashFlowScenarios(property, basicMetrics, rentToOwnMetrics);
    const summary = this.calculateCashFlowSummary(scenarios, rentToOwnMetrics);

    return {
      scenarios,
      summary
    };
  }

  /**
   * Get comprehensive investment analysis
   */
  async analyzeProperty(property: Property): Promise<InvestmentMetrics> {
    try {
      const [basicMetrics, rentToOwnMetrics, marketData] = await Promise.all([
        this.calculateBasicMetrics(property),
        this.calculateRentToOwnMetrics(property),
        this.getMarketData(property.address.zipCode)
      ]);

      const suitabilityScore = await this.scoreSuitability(property, marketData);
      const cashFlowProjection = await this.calculateCashFlow(property);

      const investmentMetrics: InvestmentMetrics = {
        propertyId: property.id,
        basicMetrics,
        rentToOwnMetrics,
        suitabilityScore,
        cashFlowProjection,
        calculatedAt: new Date()
      };

      // Store the analysis results
      await this.storeAnalysis(property.id, investmentMetrics);

      return investmentMetrics;
    } catch (error) {
      logger.error('Investment analysis failed:', error);
      throw new Error(`Investment analysis failed: ${error}`);
    }
  }

  // Private helper methods

  private async estimateRent(property: Property): Promise<number> {
    const financialData = property.financialData || {};
    if (financialData.estimatedRent && financialData.estimatedRent > 0) {
      return financialData.estimatedRent;
    }

    // Estimate rent based on property value and local market
    const currentValue = financialData.currentValue || property.estimatedValue || property.price || 0;
    const marketConfig = this.getMarketConfig(property.address.zipCode);
    
    return Math.round(currentValue * marketConfig.rentMultiplier);
  }

  private calculateOperatingExpenseRatio(property: Property): number {
    // Base expense ratio
    let expenseRatio = 0.35; // 35% base

    // Adjust based on property age
    if (property.yearBuilt && property.yearBuilt < 1980) {
      expenseRatio += 0.10; // Older properties have higher expenses
    } else if (property.yearBuilt && property.yearBuilt > 2010) {
      expenseRatio -= 0.05; // Newer properties have lower expenses
    }

    // Adjust based on property size
    if (property.squareFeet > 3000) {
      expenseRatio += 0.05; // Larger properties have higher expenses
    }

    return Math.max(0.25, Math.min(0.50, expenseRatio));
  }

  private calculateMortgagePayment(loanAmount: number, annualRate: number, years: number): number {
    const monthlyRate = annualRate / 12;
    const numPayments = years * 12;
    
    if (monthlyRate === 0) return loanAmount / numPayments;
    
    return loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / 
           (Math.pow(1 + monthlyRate, numPayments) - 1);
  }

  private async getMarketAppreciationRate(zipCode: string): Promise<number> {
    const marketConfig = this.getMarketConfig(zipCode);
    return marketConfig.appreciationRate;
  }

  private getMarketConfig(zipCode: string) {
    if (SEMichiganConfig.targetZipCodes.includes(zipCode)) {
      if (['48239', '48228', '48219'].includes(zipCode)) {
        return SEMichiganConfig.priceRanges.detroit;
      } else if (['48915'].includes(zipCode)) {
        return SEMichiganConfig.priceRanges.lansing;
      }
    }
    return SEMichiganConfig.priceRanges.suburbs;
  }

  private generateOptimalTerms(property: Property, basicMetrics: BasicMetrics, marketData?: MarketData) {
    const marketConfig = this.getMarketConfig(property.address.zipCode);
    
    // Option fee: 3-7% of property value, adjusted by cap rate
    const optionFeePercentage = Math.min(0.07, Math.max(0.03, 
      0.05 - (basicMetrics.capRate - 0.06) * 2
    ));
    const optionFee = Math.round(basicMetrics.currentValue * optionFeePercentage);
    
    // Premium rent: market optimal premium + adjustments
    const premiumPercentage = marketConfig.optimalPremium + 
      Math.max(0, 0.08 - basicMetrics.capRate) * 0.5; // Higher premium for lower cap rates
    const premiumRent = Math.round(basicMetrics.monthlyRent * (1 + premiumPercentage));
    
    // Exercise price: current value + 3-year appreciation
    const exercisePrice = Math.round(basicMetrics.currentValue * 
      Math.pow(1 + basicMetrics.appreciation, 3));

    return {
      optionFee,
      premiumRent,
      exercisePrice,
      termLength: 36 // 3 years
    };
  }

  private calculateTenantProfile(premiumRent: number) {
    return {
      targetIncome: [premiumRent * 3, premiumRent * 4] as [number, number],
      creditScoreRange: [580, 720] as [number, number],
      idealDemographic: premiumRent > 2000 ? 'Young families with stable income' : 'Young professionals or small families'
    };
  }

  private async calculateRiskFactors(property: Property, marketData?: MarketData) {
    return {
      marketVolatility: this.calculateMarketVolatility(marketData),
      maintenanceRisk: this.calculateMaintenanceRisk(property),
      tenantDefaultRisk: SEMichiganConfig.marketFactors.defaultRisk,
      exerciseRisk: this.calculateExerciseRisk(property, marketData)
    };
  }

  private calculateMarketVolatility(marketData?: MarketData): number {
    if (!marketData) return 0.5;
    
    // Use days on market and price appreciation volatility
    const dom = marketData.daysOnMarket || 60;
    const appreciation = Math.abs(marketData.priceAppreciation?.oneYear || 0);
    
    if (dom > 120 || appreciation > 0.15) return 0.8;
    if (dom > 60 || appreciation > 0.08) return 0.6;
    if (dom < 30 && appreciation < 0.05) return 0.2;
    return 0.4;
  }

  private calculateMaintenanceRisk(property: Property): number {
    let risk = 0.3; // Base risk
    
    if (property.yearBuilt && property.yearBuilt < 1980) risk += 0.2;
    else if (property.yearBuilt && property.yearBuilt < 2000) risk += 0.1;
    
    if (property.squareFeet > 3000) risk += 0.1;
    
    return Math.min(0.8, risk);
  }

  private calculateExerciseRisk(property: Property, marketData?: MarketData): number {
    let risk = 1 - SEMichiganConfig.marketFactors.optimalExerciseRate; // Base non-exercise risk
    
    const appreciation = marketData?.priceAppreciation?.oneYear || 0;
    if (appreciation > 0.05) risk -= 0.1;
    else if (appreciation < 0) risk += 0.15;
    
    const currentValue = property.financialData?.currentValue || property.estimatedValue || 0;
    if (currentValue > 400000) risk += 0.1;
    else if (currentValue < 150000) risk += 0.05;
    
    return Math.max(0.1, Math.min(0.6, risk));
  }

  private scoreLocation(property: Property, marketData?: MarketData): number {
    let score = 50;
    
    if (marketData) {
      const appreciation = marketData.priceAppreciation?.oneYear || 0;
      if (appreciation > 0.05) score += 20;
      else if (appreciation > 0.02) score += 10;
      else if (appreciation < -0.02) score -= 10;
      
      if (marketData.daysOnMarket < 30) score += 15;
      else if (marketData.daysOnMarket < 60) score += 5;
      else if (marketData.daysOnMarket > 120) score -= 10;
      
      if (marketData.schoolRating > 8) score += 10;
      else if (marketData.schoolRating > 6) score += 5;
    }
    
    // Southeast Michigan bonus
    if (SEMichiganConfig.targetZipCodes.includes(property.address.zipCode)) {
      score += 10;
    }
    
    return Math.max(0, Math.min(100, score));
  }

  private scorePropertyCondition(property: Property): number {
    let score = 70;
    
    if (property.yearBuilt && property.yearBuilt > 2010) score += 20;
    else if (property.yearBuilt && property.yearBuilt > 2000) score += 10;
    else if (property.yearBuilt && property.yearBuilt < 1970) score -= 15;
    
    if (property.squareFeet >= 1200 && property.squareFeet <= 2500) score += 10;
    else if (property.squareFeet < 800) score -= 10;
    
    if (property.bedrooms >= 3 && property.bathrooms >= 2) score += 15;
    else if (property.bedrooms >= 2) score += 5;
    
    return Math.max(0, Math.min(100, score));
  }

  private scoreMarketDemand(property: Property, marketData?: MarketData): number {
    let score = 50;
    
    if (property.propertyType.toLowerCase().includes('single')) score += 20;
    else if (property.propertyType.toLowerCase().includes('townhouse')) score += 10;
    
    if (marketData) {
      if (marketData.rentalYield > 0.08) score += 15;
      else if (marketData.rentalYield > 0.06) score += 10;
    }
    
    return Math.max(0, Math.min(100, score));
  }

  private async scoreFinancialViability(property: Property): Promise<number> {
    const basicMetrics = await this.calculateBasicMetrics(property);
    let score = 50;
    
    if (basicMetrics.capRate > 0.08) score += 25;
    else if (basicMetrics.capRate > 0.06) score += 15;
    else if (basicMetrics.capRate < 0.04) score -= 15;
    
    if (basicMetrics.netCashFlow > 0) score += 30;
    else score -= 25;
    
    const marketConfig = this.getMarketConfig(property.address.zipCode);
    if (basicMetrics.currentValue >= marketConfig.min && basicMetrics.currentValue <= marketConfig.max) {
      score += 15;
    }
    
    return Math.max(0, Math.min(100, score));
  }

  private async scoreRiskProfile(property: Property, marketData?: MarketData): Promise<number> {
    const riskFactors = await this.calculateRiskFactors(property, marketData);
    
    let score = 70; // Start with good score, subtract for risks
    
    score -= riskFactors.marketVolatility * 30;
    score -= riskFactors.maintenanceRisk * 20;
    score -= riskFactors.exerciseRisk * 25;
    
    return Math.max(0, Math.min(100, score));
  }

  private getRecommendation(score: number): 'excellent' | 'good' | 'fair' | 'poor' {
    if (score >= 80) return 'excellent';
    if (score >= 65) return 'good';
    if (score >= 50) return 'fair';
    return 'poor';
  }

  private generateReasoningPoints(property: Property, marketData: MarketData | undefined, scores: any): string[] {
    const points: string[] = [];
    
    if (scores.financialViability > 70) {
      points.push('Strong financial metrics support rent-to-own viability');
    } else if (scores.financialViability < 50) {
      points.push('Financial metrics indicate higher risk for rent-to-own strategy');
    }
    
    if (scores.location > 70) {
      points.push('Location factors favor property appreciation and tenant demand');
    }
    
    if (scores.propertyCondition > 80) {
      points.push('Excellent property condition reduces maintenance risks');
    } else if (scores.propertyCondition < 50) {
      points.push('Property condition may require additional maintenance investment');
    }
    
    if (SEMichiganConfig.targetZipCodes.includes(property.address.zipCode)) {
      points.push('Property located in target Southeast Michigan market');
    }
    
    return points;
  }

  private generateCashFlowScenarios(property: Property, basicMetrics: BasicMetrics, rentToOwnMetrics: RentToOwnMetrics) {
    const monthlyRent = rentToOwnMetrics.premiumRent.recommended;
    const monthlyExpenses = basicMetrics.netCashFlow > 0 
      ? basicMetrics.monthlyRent * this.calculateOperatingExpenseRatio(property)
      : Math.abs(basicMetrics.netCashFlow) + (basicMetrics.monthlyRent * this.calculateOperatingExpenseRatio(property));
    
    const scenarios = {
      exercised: this.generateScenario(36, monthlyRent, monthlyExpenses, true, rentToOwnMetrics),
      notExercised: this.generateScenario(36, monthlyRent, monthlyExpenses, false, rentToOwnMetrics),
      earlyTermination: this.generateScenario(12, monthlyRent, monthlyExpenses, false, rentToOwnMetrics)
    };
    
    return scenarios;
  }

  private generateScenario(months: number, monthlyRent: number, monthlyExpenses: number, exercised: boolean, rentToOwnMetrics: RentToOwnMetrics) {
    const monthlyNetCashFlow = monthlyRent - monthlyExpenses;
    const optionFee = rentToOwnMetrics.optionFee.recommended;
    const exerciseProfit = exercised ? (rentToOwnMetrics.exercisePrice.projected - rentToOwnMetrics.exercisePrice.initial) : 0;
    
    return Array.from({ length: months }, (_, i) => ({
      month: i + 1,
      rent: monthlyRent,
      expenses: monthlyExpenses,
      netCashFlow: monthlyNetCashFlow,
      cumulativeCashFlow: (i + 1) * monthlyNetCashFlow + optionFee + (i === months - 1 && exercised ? exerciseProfit : 0),
      propertyValue: rentToOwnMetrics.exercisePrice.initial * Math.pow(1 + rentToOwnMetrics.exercisePrice.appreciationRate, (i + 1) / 12)
    }));
  }

  private calculateCashFlowSummary(scenarios: any, rentToOwnMetrics: RentToOwnMetrics) {
    const exercisedReturn = scenarios.exercised[scenarios.exercised.length - 1].cumulativeCashFlow;
    const notExercisedReturn = scenarios.notExercised[scenarios.notExercised.length - 1].cumulativeCashFlow;
    
    // Expected value calculation
    const exerciseRate = 1 - rentToOwnMetrics.riskFactors.exerciseRisk;
    const expectedReturn = (exercisedReturn * exerciseRate) + (notExercisedReturn * (1 - exerciseRate));
    
    // Calculate proper financial metrics
    const irr = this.calculateIRR(scenarios.exercised);
    const npv = this.calculateNPV(scenarios.exercised, 0.08); // 8% discount rate
    
    return {
      totalReturn: expectedReturn,
      irr: irr,
      npv: npv,
      paybackPeriod: this.calculatePaybackPeriod(scenarios.exercised),
      roi: this.calculateROI(scenarios.exercised)
    };
  }

  private calculateIRR(cashFlows: any[]): number {
    try {
      // Convert cash flows to the format expected by IRR function
      // First cash flow should be negative (initial investment)
      const initialInvestment = -(cashFlows[0].propertyValue * 0.20); // Negative for outflow
      const periodicCashFlows = cashFlows.map(cf => cf.netCashFlow);
      
      // Add the final sale/exercise proceeds to the last cash flow if applicable
      const finalCashFlow = periodicCashFlows[periodicCashFlows.length - 1] + 
        (cashFlows[cashFlows.length - 1].cumulativeCashFlow - 
         cashFlows.reduce((sum, cf) => sum + cf.netCashFlow, 0));
      
      periodicCashFlows[periodicCashFlows.length - 1] = finalCashFlow;
      
      // Combine initial investment with periodic cash flows
      const allCashFlows = [initialInvestment, ...periodicCashFlows];
      
      // Calculate IRR using FormulaJS (Excel-compatible)
      const monthlyIRR = IRR(allCashFlows);
      
      // Convert monthly IRR to annual IRR
      const annualIRR = Math.pow(1 + monthlyIRR, 12) - 1;
      
      // Return as percentage, handle potential errors
      return isNaN(annualIRR) || !isFinite(annualIRR) ? 0 : annualIRR;
    } catch (error) {
      logger.warn('IRR calculation failed, using fallback method:', error);
      return this.calculateFallbackIRR(cashFlows);
    }
  }

  private calculateNPV(cashFlows: any[], discountRate: number): number {
    try {
      const initialInvestment = -(cashFlows[0].propertyValue * 0.20);
      const periodicCashFlows = cashFlows.map(cf => cf.netCashFlow);
      
      // Add final proceeds to last cash flow
      const finalCashFlow = periodicCashFlows[periodicCashFlows.length - 1] + 
        (cashFlows[cashFlows.length - 1].cumulativeCashFlow - 
         cashFlows.reduce((sum, cf) => sum + cf.netCashFlow, 0));
      
      periodicCashFlows[periodicCashFlows.length - 1] = finalCashFlow;
      
      const allCashFlows = [initialInvestment, ...periodicCashFlows];
      
      // Use FormulaJS NPV function
      return NPV(discountRate / 12, allCashFlows.slice(1)) + allCashFlows[0];
    } catch (error) {
      logger.warn('NPV calculation failed:', error);
      return 0;
    }
  }

  private calculateFallbackIRR(cashFlows: any[]): number {
    // Fallback to Newton-Raphson method if FormulaJS fails
    const initialInvestment = cashFlows[0].propertyValue * 0.20;
    let rate = 0.1; // Initial guess: 10%
    const tolerance = 0.0001;
    const maxIterations = 100;
    
    for (let i = 0; i < maxIterations; i++) {
      let npv = -initialInvestment;
      let dnpv = 0;
      
      for (let j = 0; j < cashFlows.length; j++) {
        const period = j + 1;
        const cashFlow = cashFlows[j].netCashFlow;
        const discountFactor = Math.pow(1 + rate, period);
        
        npv += cashFlow / discountFactor;
        dnpv -= (period * cashFlow) / Math.pow(1 + rate, period + 1);
      }
      
      // Add final proceeds if applicable
      if (cashFlows.length > 0) {
        const finalProceeds = cashFlows[cashFlows.length - 1].cumulativeCashFlow - 
          cashFlows.reduce((sum, cf) => sum + cf.netCashFlow, 0);
        const finalPeriod = cashFlows.length;
        const finalDiscountFactor = Math.pow(1 + rate, finalPeriod);
        
        npv += finalProceeds / finalDiscountFactor;
        dnpv -= (finalPeriod * finalProceeds) / Math.pow(1 + rate, finalPeriod + 1);
      }
      
      if (Math.abs(npv) < tolerance) {
        return rate;
      }
      
      if (dnpv === 0) break;
      
      rate = rate - npv / dnpv;
      
      // Prevent negative or extremely high rates
      if (rate < -0.99 || rate > 10) {
        rate = 0.1; // Reset to initial guess
        break;
      }
    }
    
    return Math.max(-0.99, Math.min(10, rate));
  }

  private calculatePaybackPeriod(cashFlows: any[]): number {
    const initialInvestment = cashFlows[0].propertyValue * 0.20;
    let cumulativeCashFlow = 0;
    
    for (let i = 0; i < cashFlows.length; i++) {
      cumulativeCashFlow += cashFlows[i].netCashFlow;
      if (cumulativeCashFlow >= initialInvestment) {
        return i + 1; // Return period in months
      }
    }
    
    return cashFlows.length; // If payback not achieved within the period
  }

  private calculateROI(cashFlows: any[]): number {
    const initialInvestment = cashFlows[0].propertyValue * 0.20;
    const totalReturn = cashFlows[cashFlows.length - 1].cumulativeCashFlow;
    
    return initialInvestment > 0 ? (totalReturn - initialInvestment) / initialInvestment : 0;
  }

  private async getMarketData(zipCode: string): Promise<MarketData | undefined> {
    try {
      const doc = await this.db.collection('market_data').doc(zipCode).get();
      return doc.exists ? doc.data() as MarketData : undefined;
    } catch (error) {
      logger.warn('Failed to get market data:', error);
      return undefined;
    }
  }

  private async storeAnalysis(propertyId: string, metrics: InvestmentMetrics): Promise<void> {
    try {
      await this.db.collection('investment_metrics').doc(propertyId).set({
        ...metrics,
        calculatedAt: getServerTimestamp()
      });
    } catch (error) {
      logger.warn('Failed to store investment analysis:', error);
    }
  }
}

// Export singleton instance
export const investmentAnalyzer = new InvestmentAnalyzer();
