import { MarketData, NeighborhoodData } from '../types/property';
import { rentcastAPIManager } from '../shared/rentcast-api-manager';
import { SEMichiganConfig } from './investment-analyzer';
import { db, getServerTimestamp, timestampToDate } from '../shared/firebase-admin';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';

export class MarketService {
  private db = db;

  /**
   * Get comprehensive market overview for a ZIP code
   */
  async getMarketOverview(zipCode: string, userId: string = 'system'): Promise<MarketData> {
    try {
      // Check if we have recent cached data
      const cachedData = await this.getCachedMarketData(zipCode);
      if (cachedData && this.isMarketDataRecent(cachedData)) {
        return cachedData;
      }

      // Fetch fresh market data from RentCast API
      const context = {
        trigger: 'market_analysis' as const,
        priority: 'medium' as const,
        userAgent: 'MarketService/1.0'
      };

      const rawMarketData = await rentcastAPIManager.getMarketData(zipCode, context, userId);
      
      // Enhance with Southeast Michigan specific analysis
      const enhancedData = await this.enhanceMarketData(rawMarketData, zipCode);
      
      // Cache the enhanced data
      await this.cacheMarketData(zipCode, enhancedData);
      
      return enhancedData;
    } catch (error) {
      logger.error(`Failed to get market overview for ${zipCode}:`, error);
      throw new Error(`Market analysis failed for ZIP code ${zipCode}: ${error}`);
    }
  }

  /**
   * Get performance data for multiple ZIP codes
   */
  async getZipCodePerformance(zipCodes: string[], userId: string = 'system'): Promise<MarketData[]> {
    const results: MarketData[] = [];
    
    // Process ZIP codes in parallel, but with rate limiting
    const batchSize = 5; // Process 5 at a time to respect rate limits
    for (let i = 0; i < zipCodes.length; i += batchSize) {
      const batch = zipCodes.slice(i, i + batchSize);
      const batchPromises = batch.map(zipCode => 
        this.getMarketOverview(zipCode, userId).catch(error => {
          logger.warn(`Failed to get data for ZIP ${zipCode}:`, error);
          return null;
        })
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.filter(result => result !== null) as MarketData[]);
      
      // Add delay between batches to respect rate limits
      if (i + batchSize < zipCodes.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    return results;
  }

  /**
   * Get detailed neighborhood analysis
   */
  async getNeighborhoodAnalysis(zipCode: string, userId: string = 'system'): Promise<NeighborhoodData> {
    try {
      const marketData = await this.getMarketOverview(zipCode, userId);
      
      // Calculate neighborhood-specific metrics
      const demographics = await this.calculateDemographics(zipCode);
      const rentToOwnPenetration = await this.calculateRentToOwnPenetration(zipCode);
      const competitionAssessment = await this.assessCompetition(zipCode, marketData);
      
      const neighborhoodData: NeighborhoodData = {
        zipCode,
        marketData,
        demographics,
        rentToOwnPenetration,
        competitionAssessment,
        investmentRecommendations: this.generateInvestmentRecommendations(marketData, demographics),
        lastUpdated: new Date()
      };
      
      // Store the analysis
      await this.storeNeighborhoodAnalysis(zipCode, neighborhoodData);
      
      return neighborhoodData;
    } catch (error) {
      logger.error(`Failed to get neighborhood analysis for ${zipCode}:`, error);
      throw new Error(`Neighborhood analysis failed for ZIP code ${zipCode}: ${error}`);
    }
  }

  /**
   * Update market data for all target ZIP codes (scheduled function)
   */
  async updateAllMarketData(): Promise<void> {
    logger.info('Starting scheduled market data update');
    
    try {
      const allZipCodes = [
        ...SEMichiganConfig.targetZipCodes,
        // Add additional ZIP codes if needed
      ];
      
      let successCount = 0;
      let errorCount = 0;
      
      for (const zipCode of allZipCodes) {
        try {
          await this.getMarketOverview(zipCode, 'scheduled_update');
          successCount++;
          logger.info(`Updated market data for ZIP ${zipCode}`);
          
          // Add delay to respect rate limits
          await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
          errorCount++;
          logger.error(`Failed to update market data for ZIP ${zipCode}:`, error);
        }
      }
      
      logger.info(`Market data update completed: ${successCount} successful, ${errorCount} errors`);
      
      // Store update summary
      await this.storeUpdateSummary(successCount, errorCount, allZipCodes.length);
    } catch (error) {
      logger.error('Scheduled market data update failed:', error);
      throw error;
    }
  }

  // Private helper methods

  private async getCachedMarketData(zipCode: string): Promise<MarketData | null> {
    try {
      const doc = await this.db.collection('market_data').doc(zipCode).get();
      if (!doc.exists) return null;
      
      const data = doc.data();
      if (!data) return null;

      // Convert Firestore Timestamp to Date if needed
      data.lastUpdated = timestampToDate(data.lastUpdated);
      
      // If no valid lastUpdated, treat as stale data
      if (!data.lastUpdated) {
        return null;
      }

      return data as MarketData;
    } catch (error) {
      logger.warn('Failed to get cached market data:', error);
      return null;
    }
  }

  private isMarketDataRecent(marketData: MarketData): boolean {
    if (!marketData.lastUpdated) return false;
    
    // Handle both Date objects and ISO string dates from API responses
    const normalizedDate = timestampToDate(marketData.lastUpdated);
    const age = Date.now() - normalizedDate.getTime();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    
    return age < maxAge;
  }

  private async enhanceMarketData(rawData: any, zipCode: string): Promise<MarketData> {
    // Get Southeast Michigan specific configuration
    const marketConfig = this.getMarketConfig(zipCode);
    
    // Calculate enhanced metrics
    const enhancedData: MarketData = {
      zipCode,
      medianPrice: rawData.medianPrice || 0,
      medianRent: rawData.medianRent || 0,
      priceAppreciation: {
        oneYear: rawData.priceAppreciation?.oneYear || marketConfig.appreciationRate,
        threeYear: rawData.priceAppreciation?.threeYear || marketConfig.appreciationRate * 3,
        fiveYear: rawData.priceAppreciation?.fiveYear || marketConfig.appreciationRate * 5
      },
      rentalYield: this.calculateRentalYield(rawData.medianPrice, rawData.medianRent, marketConfig),
      daysOnMarket: rawData.daysOnMarket || 60,
      inventoryLevel: rawData.inventoryLevel || 'moderate',
      schoolRating: rawData.schoolRating || 6,
      walkScore: rawData.walkScore || 50,
      crimeIndex: rawData.crimeIndex || 'moderate',
      populationGrowth: rawData.populationGrowth || 0.01,
      medianIncome: rawData.medianIncome || 50000,
      unemploymentRate: rawData.unemploymentRate || 0.05,
      lastUpdated: new Date(),
      // Southeast Michigan specific enhancements
      marketTier: this.determineMarketTier(zipCode, rawData.medianPrice),
      rentToOwnSuitability: this.calculateRentToOwnSuitability(rawData, marketConfig),
      competitiveFactors: await this.calculateCompetitiveFactors(zipCode, rawData)
    };
    
    return enhancedData;
  }

  private getMarketConfig(zipCode: string) {
    if (['48239', '48228', '48219'].includes(zipCode)) {
      return SEMichiganConfig.priceRanges.detroit;
    } else if (['48915'].includes(zipCode)) {
      return SEMichiganConfig.priceRanges.lansing;
    }
    return SEMichiganConfig.priceRanges.suburbs;
  }

  private calculateRentalYield(medianPrice: number, medianRent: number, marketConfig: any): number {
    if (!medianPrice || !medianRent) {
      // Estimate based on market config
      const estimatedRent = medianPrice * marketConfig.rentMultiplier;
      return estimatedRent * 12 / medianPrice;
    }
    
    return (medianRent * 12) / medianPrice;
  }

  private determineMarketTier(zipCode: string, medianPrice: number): 'premium' | 'target' | 'value' | 'emerging' {
    const marketConfig = this.getMarketConfig(zipCode);
    
    if (medianPrice > marketConfig.max * 1.2) return 'premium';
    if (medianPrice >= marketConfig.min && medianPrice <= marketConfig.max) return 'target';
    if (medianPrice < marketConfig.min * 0.8) return 'emerging';
    return 'value';
  }

  private calculateRentToOwnSuitability(rawData: any, marketConfig: any): number {
    let score = 50; // Base score
    
    // Price range suitability
    const medianPrice = rawData.medianPrice || 0;
    if (medianPrice >= marketConfig.min && medianPrice <= marketConfig.max) {
      score += 25;
    } else if (medianPrice < marketConfig.min * 1.2 && medianPrice > marketConfig.min * 0.8) {
      score += 15;
    }
    
    // Appreciation suitability
    const appreciation = rawData.priceAppreciation?.oneYear || 0;
    if (appreciation > 0.03 && appreciation < 0.08) score += 20; // Sweet spot
    else if (appreciation > 0.08) score += 10; // Good but volatile
    else if (appreciation < 0) score -= 15; // Declining market
    
    // Market velocity
    const daysOnMarket = rawData.daysOnMarket || 60;
    if (daysOnMarket < 45) score += 15; // Fast market
    else if (daysOnMarket > 90) score -= 10; // Slow market
    
    return Math.max(0, Math.min(100, score));
  }

  private async calculateCompetitiveFactors(zipCode: string, rawData: any): Promise<any> {
    // This would typically involve analyzing competitor properties, rental rates, etc.
    // For now, we'll provide a simplified analysis
    
    return {
      rentalCompetition: 'moderate', // Would be calculated based on rental listings
      saleCompetition: rawData.inventoryLevel || 'moderate',
      priceCompetitiveness: this.calculatePriceCompetitiveness(rawData),
      marketShare: 'opportunity' // Rent-to-own market share analysis
    };
  }

  private calculatePriceCompetitiveness(rawData: any): 'high' | 'moderate' | 'low' {
    const daysOnMarket = rawData.daysOnMarket || 60;
    const appreciation = rawData.priceAppreciation?.oneYear || 0;
    
    if (daysOnMarket < 30 && appreciation > 0.05) return 'high';
    if (daysOnMarket > 90 || appreciation < 0) return 'low';
    return 'moderate';
  }

  private async calculateDemographics(zipCode: string): Promise<any> {
    // In a real implementation, this would fetch demographic data from Census API or similar
    // For now, we'll provide estimates based on Southeast Michigan data
    
    const marketConfig = this.getMarketConfig(zipCode);
    
    return {
      medianAge: 35,
      medianHouseholdIncome: marketConfig === SEMichiganConfig.priceRanges.detroit ? 45000 : 65000,
      familyHouseholds: 0.65, // 65% family households
      ownerOccupied: 0.55, // 55% owner occupied
      collegeDegree: 0.35, // 35% with college degree
      targetDemographic: 'Young families and professionals seeking homeownership'
    };
  }

  private async calculateRentToOwnPenetration(zipCode: string): Promise<number> {
    // Calculate rent-to-own market penetration
    // This would typically involve analyzing existing rent-to-own properties
    
    try {
      const existingProperties = await this.db
        .collection('properties')
        .where('address.zipCode', '==', zipCode)
        .where('investmentStrategy', '==', 'rent_to_own')
        .get();
      
      const totalProperties = await this.db
        .collection('properties')
        .where('address.zipCode', '==', zipCode)
        .get();
      
      return totalProperties.size > 0 ? (existingProperties.size / totalProperties.size) * 100 : 0;
    } catch (error) {
      logger.warn('Failed to calculate rent-to-own penetration:', error);
      return 5; // Default 5% penetration
    }
  }

  private async assessCompetition(zipCode: string, marketData: MarketData): Promise<any> {
    return {
      directCompetitors: 2, // Number of similar rent-to-own operators
      indirectCompetitors: 8, // Traditional rental properties
      competitiveAdvantage: this.calculateCompetitiveAdvantage(marketData),
      marketOpportunity: this.calculateMarketOpportunity(marketData)
    };
  }

  private calculateCompetitiveAdvantage(marketData: MarketData): string[] {
    const advantages: string[] = [];
    
    if (marketData.rentToOwnSuitability > 70) {
      advantages.push('High rent-to-own market suitability');
    }
    
    if (marketData.priceAppreciation.oneYear > 0.03) {
      advantages.push('Strong property appreciation trends');
    }
    
    if (marketData.daysOnMarket < 60) {
      advantages.push('Active real estate market');
    }
    
    if (marketData.schoolRating > 7) {
      advantages.push('Strong school districts attract families');
    }
    
    return advantages;
  }

  private calculateMarketOpportunity(marketData: MarketData): 'high' | 'moderate' | 'low' {
    let score = 0;
    
    if (marketData.rentToOwnSuitability > 70) score += 3;
    else if (marketData.rentToOwnSuitability > 50) score += 2;
    else score += 1;
    
    if (marketData.priceAppreciation.oneYear > 0.04) score += 2;
    else if (marketData.priceAppreciation.oneYear > 0.02) score += 1;
    
    if (marketData.daysOnMarket < 45) score += 2;
    else if (marketData.daysOnMarket < 75) score += 1;
    
    if (score >= 6) return 'high';
    if (score >= 4) return 'moderate';
    return 'low';
  }

  private generateInvestmentRecommendations(marketData: MarketData, demographics: any): string[] {
    const recommendations: string[] = [];
    
    if (marketData.rentToOwnSuitability > 70) {
      recommendations.push('Excellent market for rent-to-own investment strategy');
    }
    
    if ((marketData.medianPrice || 0) < 250000 && marketData.priceAppreciation.oneYear > 0.03) {
      recommendations.push('Target properties in $150K-$250K range for optimal returns');
    }
    
    if (demographics.familyHouseholds > 0.6) {
      recommendations.push('Focus on 3+ bedroom family properties');
    }
    
    if (marketData.schoolRating > 7) {
      recommendations.push('Leverage strong school districts in marketing to families');
    }
    
    if (marketData.daysOnMarket < 45) {
      recommendations.push('Act quickly on opportunities in this fast-moving market');
    }
    
    return recommendations;
  }

  private async cacheMarketData(zipCode: string, data: MarketData): Promise<void> {
    try {
      await this.db.collection('market_data').doc(zipCode).set({
        ...data,
        lastUpdated: getServerTimestamp()
      });
    } catch (error) {
      logger.warn('Failed to cache market data:', error);
    }
  }

  private async storeNeighborhoodAnalysis(zipCode: string, data: NeighborhoodData): Promise<void> {
    try {
      await this.db.collection('neighborhood_analysis').doc(zipCode).set({
        ...data,
        lastUpdated: getServerTimestamp()
      });
    } catch (error) {
      logger.warn('Failed to store neighborhood analysis:', error);
    }
  }

  private async storeUpdateSummary(successCount: number, errorCount: number, totalCount: number): Promise<void> {
    try {
      await this.db.collection('market_update_logs').add({
        successCount,
        errorCount,
        totalCount,
        timestamp: getServerTimestamp(),
        type: 'scheduled_update'
      });
    } catch (error) {
      logger.warn('Failed to store update summary:', error);
    }
  }
}

// Export singleton instance
export const marketService = new MarketService();

// Scheduled function to update market data daily at 2 AM
export const updateMarketData = onSchedule({
  schedule: '0 2 * * *', // Daily at 2 AM
  timeZone: 'America/Detroit', // Southeast Michigan timezone
  region: 'us-central1'
}, async (event) => {
  logger.info('Starting scheduled market data update');
  
  try {
    await marketService.updateAllMarketData();
    logger.info('Scheduled market data update completed successfully');
  } catch (error) {
    logger.error('Scheduled market data update failed:', error);
    throw error;
  }
});
