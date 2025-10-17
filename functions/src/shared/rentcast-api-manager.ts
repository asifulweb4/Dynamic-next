import { rentcastClient } from './rentcast-client';
import { CallContext, PropertyChange } from '../types/property';
import { admin, db, getServerTimestamp, timestampToDate } from './firebase-admin';

// Rate limiter class to manage API call frequency
class RateLimiter {
  private callHistory: Map<string, number[]> = new Map();
  private readonly maxCallsPerMinute = 50; // RentCast API limit
  private readonly maxCallsPerDay = 1000;

  canMakeCall(userId: string): boolean {
    const now = Date.now();
    const userCalls = this.callHistory.get(userId) || [];
    
    // Clean old calls (older than 24 hours)
    const recentCalls = userCalls.filter(timestamp => now - timestamp < 24 * 60 * 60 * 1000);
    
    // Check daily limit
    if (recentCalls.length >= this.maxCallsPerDay) {
      return false;
    }
    
    // Check per-minute limit
    const lastMinuteCalls = recentCalls.filter(timestamp => now - timestamp < 60 * 1000);
    if (lastMinuteCalls.length >= this.maxCallsPerMinute) {
      return false;
    }
    
    return true;
  }

  recordCall(userId: string): void {
    const now = Date.now();
    const userCalls = this.callHistory.get(userId) || [];
    userCalls.push(now);
    this.callHistory.set(userId, userCalls);
  }

  getCallsRemaining(userId: string): { daily: number; perMinute: number } {
    const now = Date.now();
    const userCalls = this.callHistory.get(userId) || [];
    
    const recentCalls = userCalls.filter(timestamp => now - timestamp < 24 * 60 * 60 * 1000);
    const lastMinuteCalls = recentCalls.filter(timestamp => now - timestamp < 60 * 1000);
    
    return {
      daily: Math.max(0, this.maxCallsPerDay - recentCalls.length),
      perMinute: Math.max(0, this.maxCallsPerMinute - lastMinuteCalls.length)
    };
  }
}

// Change detection utility
class ChangeDetector {
  private static readonly SIGNIFICANCE_THRESHOLDS = {
    price: 0.05, // 5% change is significant
    rent: 0.10, // 10% change is significant
    capRate: 0.01, // 1% change is significant
    default: 0.02 // 2% change is significant
  };

  detectChanges(oldData: any, newData: any, propertyId: string): PropertyChange[] {
    const changes: PropertyChange[] = [];
    
    if (!oldData || !newData) return changes;
    
    // Compare key financial metrics
    const comparisons = [
      { field: 'price', oldPath: 'price', newPath: 'price' },
      { field: 'estimatedValue', oldPath: 'estimatedValue', newPath: 'estimatedValue' },
      { field: 'rent', oldPath: 'rental.monthly', newPath: 'rental.monthly' },
      { field: 'capRate', oldPath: 'rental.capRate', newPath: 'rental.capRate' },
      { field: 'shortTermRent', oldPath: 'shortTerm.monthly', newPath: 'shortTerm.monthly' }
    ];

    comparisons.forEach(({ field, oldPath, newPath }) => {
      const oldValue = this.getNestedValue(oldData, oldPath);
      const newValue = this.getNestedValue(newData, newPath);
      
      if (oldValue !== undefined && newValue !== undefined && oldValue !== newValue) {
        const significance = this.calculateSignificance(oldValue, newValue, field);
        const changeType = significance > 0.05 ? 'significant' : 
                          significance > 0.01 ? 'minor' : 'data_correction';
        
        changes.push({
          id: `${propertyId}_${field}_${Date.now()}`,
          propertyId,
          field,
          oldValue,
          newValue,
          changeType,
          significance,
          timestamp: new Date(),
          source: 'api_refresh'
        });
      }
    });

    return changes;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private calculateSignificance(oldValue: number, newValue: number, field: string): number {
    if (oldValue === 0) return 1; // Complete change from zero
    
    const percentChange = Math.abs((newValue - oldValue) / oldValue);
    const threshold = (ChangeDetector.SIGNIFICANCE_THRESHOLDS as any)[field] || 
                     ChangeDetector.SIGNIFICANCE_THRESHOLDS.default;
    
    return percentChange / threshold; // Normalize to threshold
  }
}

// Main API Manager class
export class RentCastAPIManager {
  private rateLimiter = new RateLimiter();
  private changeDetector = new ChangeDetector();
  private db = db;

  async getPropertyData(
    propertyId: string, 
    context: CallContext, 
    userId: string
  ): Promise<any> {
    const startTime = Date.now();
    let success = false;
    let errorMessage: string | undefined;
    let cacheHit = false;

    try {
      // Check rate limits
      if (!this.rateLimiter.canMakeCall(userId)) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }

      // Check for cached data first
      const cachedData = await this.getCachedPropertyData(propertyId);
      if (cachedData && this.isCacheValid(cachedData, context)) {
        cacheHit = true;
        success = true;
        await this.logAPICall(propertyId, context, userId, startTime, success, errorMessage, cacheHit);
        return cachedData.data;
      }

      // Make API call
      this.rateLimiter.recordCall(userId);
      
      const response = await rentcastClient.get(`/properties/${propertyId}`);
      const newData = response.data;
      
      // Detect changes if we have previous data
      if (cachedData) {
        const changes = this.changeDetector.detectChanges(
          cachedData.data, 
          newData, 
          propertyId
        );
        
        // Store significant changes
        if (changes.length > 0) {
          await this.storePropertyChanges(changes);
        }
      }

      // Cache the new data
      await this.cachePropertyData(propertyId, newData);
      
      success = true;
      return newData;

    } catch (error: any) {
      errorMessage = error.message;
      throw error;
    } finally {
      // Log the API call
      await this.logAPICall(
        propertyId, 
        context, 
        userId, 
        startTime, 
        success, 
        errorMessage, 
        cacheHit
      );
    }
  }

  async getMarketData(zipCode: string, context: CallContext, userId: string): Promise<any> {
    const startTime = Date.now();
    let success = false;
    let errorMessage: string | undefined;
    let cacheHit = false;

    try {
      // Check rate limits
      if (!this.rateLimiter.canMakeCall(userId)) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }

      // Check for cached market data
      const cachedData = await this.getCachedMarketData(zipCode);
      if (cachedData && this.isMarketCacheValid(cachedData)) {
        cacheHit = true;
        success = true;
        await this.logAPICall(`market_${zipCode}`, context, userId, startTime, success, errorMessage, cacheHit);
        return cachedData.data;
      }

      // Make API call
      this.rateLimiter.recordCall(userId);
      
      const response = await rentcastClient.get(`/markets`, {
        params: { zipCode }
      });
      const newData = response.data;
      
      // Cache the market data
      await this.cacheMarketData(zipCode, newData);
      
      success = true;
      return newData;

    } catch (error: any) {
      errorMessage = error.message;
      throw error;
    } finally {
      // Log the API call
      await this.logAPICall(
        `market_${zipCode}`, 
        context, 
        userId, 
        startTime, 
        success, 
        errorMessage, 
        cacheHit
      );
    }
  }

  private async getCachedPropertyData(propertyId: string): Promise<any> {
    try {
      const doc = await this.db.collection('property_cache').doc(propertyId).get();
      return doc.exists ? doc.data() : null;
    } catch (error) {
      console.warn('Failed to get cached property data:', error);
      return null;
    }
  }

  private async getCachedMarketData(zipCode: string): Promise<any> {
    try {
      const doc = await this.db.collection('market_data').doc(zipCode).get();
      if (!doc.exists) return null;
      
      const data = doc.data();
      if (!data) return null;

      // Convert Firestore Timestamp to Date if needed
      data.lastUpdated = timestampToDate(data.lastUpdated);

      return data;
    } catch (error) {
      console.warn('Failed to get cached market data:', error);
      return null;
    }
  }

  private isCacheValid(cachedData: any, context: CallContext): boolean {
    if (!cachedData.timestamp) return false;
    
    const cacheAge = Date.now() - cachedData.timestamp.toMillis();
    const maxAge = this.getCacheMaxAge(context);
    
    return cacheAge < maxAge;
  }

  private isMarketCacheValid(cachedData: any): boolean {
    if (!cachedData.lastUpdated) return false;
    
    let lastUpdatedTime: number;
    
    // Handle different timestamp formats using shared utility
    const normalizedDate = timestampToDate(cachedData.lastUpdated);
    lastUpdatedTime = normalizedDate.getTime();
    
    const cacheAge = Date.now() - lastUpdatedTime;
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours for market data
    
    return cacheAge < maxAge;
  }

  private getCacheMaxAge(context: CallContext): number {
    switch (context.priority) {
      case 'high':
        return 5 * 60 * 1000; // 5 minutes for high priority
      case 'medium':
        return 30 * 60 * 1000; // 30 minutes for medium priority
      case 'low':
        return 2 * 60 * 60 * 1000; // 2 hours for low priority
      default:
        return 60 * 60 * 1000; // 1 hour default
    }
  }

  private async cachePropertyData(propertyId: string, data: any): Promise<void> {
    try {
      await this.db.collection('property_cache').doc(propertyId).set({
        data,
        timestamp: getServerTimestamp()
      });
    } catch (error) {
      console.warn('Failed to cache property data:', error);
    }
  }

  private async cacheMarketData(zipCode: string, data: any): Promise<void> {
    try {
      await this.db.collection('market_data').doc(zipCode).set({
        ...data,
        zipCode,
        lastUpdated: getServerTimestamp()
      });
    } catch (error) {
      console.warn('Failed to cache market data:', error);
    }
  }

  private async storePropertyChanges(changes: PropertyChange[]): Promise<void> {
    try {
      const batch = this.db.batch();
      
      changes.forEach(change => {
        const docRef = this.db.collection('property_changes').doc(change.id);
        batch.set(docRef, {
          ...change,
          timestamp: getServerTimestamp()
        });
      });
      
      await batch.commit();
    } catch (error) {
      console.warn('Failed to store property changes:', error);
    }
  }

  private async logAPICall(
    identifier: string,
    context: CallContext,
    userId: string,
    startTime: number,
    success: boolean,
    errorMessage?: string,
    cacheHit: boolean = false
  ): Promise<void> {
    try {
      const isMarketCall = identifier.startsWith('market_');
      const callLog: any = {
        userId,
        endpoint: isMarketCall ? '/markets' : `/properties/${identifier}`,
        method: 'GET',
        context,
        timestamp: new Date(),
        responseTime: Date.now() - startTime,
        success,
        rateLimitRemaining: this.rateLimiter.getCallsRemaining(userId).daily,
        cacheHit
      };

      // Only add propertyId if it's not a market call (to avoid undefined values)
      if (!isMarketCall) {
        callLog.propertyId = identifier;
      }

      // Only add errorMessage if it exists
      if (errorMessage) {
        callLog.errorMessage = errorMessage;
      }

      await this.db.collection('api_calls').add({
        ...callLog,
        timestamp: getServerTimestamp()
      });
    } catch (error) {
      console.warn('Failed to log API call:', error);
    }
  }

  // Utility method to get API usage stats for a user
  async getAPIUsageStats(userId: string): Promise<{
    callsToday: number;
    callsThisMonth: number;
    rateLimitRemaining: { daily: number; perMinute: number };
  }> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const thisMonth = new Date();
      thisMonth.setDate(1);
      thisMonth.setHours(0, 0, 0, 0);

      const [todayCalls, monthCalls] = await Promise.all([
        this.db.collection('api_calls')
          .where('userId', '==', userId)
          .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(today))
          .get(),
        this.db.collection('api_calls')
          .where('userId', '==', userId)
          .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(thisMonth))
          .get()
      ]);

      return {
        callsToday: todayCalls.size,
        callsThisMonth: monthCalls.size,
        rateLimitRemaining: this.rateLimiter.getCallsRemaining(userId)
      };
    } catch (error) {
      console.warn('Failed to get API usage stats:', error);
      return {
        callsToday: 0,
        callsThisMonth: 0,
        rateLimitRemaining: { daily: 1000, perMinute: 50 }
      };
    }
  }
}

// Singleton instance
export const rentcastAPIManager = new RentCastAPIManager();
