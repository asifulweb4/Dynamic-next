/**
 * Performance Optimization Utilities
 * Comprehensive performance optimization suite for Phase 4
 */

import { useCallback, useEffect, useRef, useState } from 'react';

// Types for performance monitoring
export interface PerformanceMetrics {
  renderTime: number;
  memoryUsage: number;
  bundleSize: number;
  apiResponseTime: number;
  cacheHitRate: number;
  errorRate: number;
}

export interface CacheConfiguration {
  apiCacheTTL: number;
  componentCacheSize: number;
  databaseCacheStrategy: 'aggressive' | 'conservative' | 'adaptive';
  assetCachePolicy: AssetCachePolicy;
}

export interface AssetCachePolicy {
  images: number; // TTL in seconds
  scripts: number;
  styles: number;
  data: number;
}

export interface LoadingConfiguration {
  lazyLoadThreshold: number;
  preloadDistance: number;
  chunkSize: number;
  retryAttempts: number;
}

// Cache Management System
class CacheManager {
  private static instance: CacheManager;
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();
  private maxSize = 100;
  private hitCount = 0;
  private missCount = 0;

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  set(key: string, data: any, ttl: number = 300000): void { // Default 5 minutes
    // Implement LRU eviction if cache is full
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
  }

  get(key: string): any | null {
    const item = this.cache.get(key);
    
    if (!item) {
      this.missCount++;
      return null;
    }

    // Check if item has expired
    if (Date.now() - item.timestamp > item.ttl) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    this.hitCount++;
    return item.data;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  getHitRate(): number {
    const total = this.hitCount + this.missCount;
    return total === 0 ? 0 : this.hitCount / total;
  }

  getSize(): number {
    return this.cache.size;
  }

  // Cleanup expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now - item.timestamp > item.ttl) {
        this.cache.delete(key);
      }
    }
  }
}

// API Response Caching Hook
export function useApiCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = 300000
): {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const cache = CacheManager.getInstance();

  const fetchData = useCallback(async () => {
    // Check cache first
    const cachedData = cache.get(key);
    if (cachedData) {
      setData(cachedData);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await fetcher();
      cache.set(key, result, ttl);
      setData(result);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [key, fetcher, ttl, cache]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const refetch = useCallback(async () => {
    cache.delete(key);
    await fetchData();
  }, [key, fetchData, cache]);

  return { data, loading, error, refetch };
}

// Component Lazy Loading Hook
export function useLazyLoad(threshold: number = 100): {
  ref: React.RefObject<HTMLDivElement | null>;
  isVisible: boolean;
} {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: `${threshold}px`,
        threshold: 0.1
      }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [threshold]);

  return { ref, isVisible };
}

// Memory Management Hook
export function useMemoryMonitor(): {
  memoryUsage: number;
  isHighMemory: boolean;
  cleanup: () => void;
} {
  const [memoryUsage, setMemoryUsage] = useState(0);
  const [isHighMemory, setIsHighMemory] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    const checkMemory = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        const usage = memory.usedJSHeapSize / memory.jsHeapSizeLimit;
        setMemoryUsage(usage);
        setIsHighMemory(usage > 0.8); // Alert if using more than 80% of available memory
      }
    };

    intervalRef.current = setInterval(checkMemory, 5000); // Check every 5 seconds
    checkMemory(); // Initial check

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  const cleanup = useCallback(() => {
    // Force garbage collection if available (Chrome DevTools)
    if ('gc' in window) {
      (window as any).gc();
    }
    
    // Clear caches
    CacheManager.getInstance().cleanup();
    
    // Clear any large objects from memory
    // This would be implemented based on your specific use case
  }, []);

  return { memoryUsage, isHighMemory, cleanup };
}

// Performance Monitoring Hook
export function usePerformanceMonitor(): {
  metrics: PerformanceMetrics;
  startMeasure: (name: string) => void;
  endMeasure: (name: string) => number;
} {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    renderTime: 0,
    memoryUsage: 0,
    bundleSize: 0,
    apiResponseTime: 0,
    cacheHitRate: 0,
    errorRate: 0
  });

  const startMeasure = useCallback((name: string) => {
    performance.mark(`${name}-start`);
  }, []);

  const endMeasure = useCallback((name: string): number => {
    performance.mark(`${name}-end`);
    performance.measure(name, `${name}-start`, `${name}-end`);
    
    const measure = performance.getEntriesByName(name, 'measure')[0];
    const duration = measure.duration;
    
    // Update metrics based on measurement type
    setMetrics(prev => ({
      ...prev,
      renderTime: name.includes('render') ? duration : prev.renderTime,
      apiResponseTime: name.includes('api') ? duration : prev.apiResponseTime
    }));

    return duration;
  }, []);

  useEffect(() => {
    const updateMetrics = () => {
      const cache = CacheManager.getInstance();
      
      setMetrics(prev => ({
        ...prev,
        cacheHitRate: cache.getHitRate(),
        memoryUsage: 'memory' in performance ? 
          ((performance as any).memory.usedJSHeapSize / (performance as any).memory.jsHeapSizeLimit) : 0
      }));
    };

    const interval = setInterval(updateMetrics, 10000); // Update every 10 seconds
    return () => clearInterval(interval);
  }, []);

  return { metrics, startMeasure, endMeasure };
}

// Image Optimization Utilities
export class ImageOptimizer {
  static async compressImage(
    file: File, 
    quality: number = 0.8, 
    maxWidth: number = 1920
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img;
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to compress image'));
          }
        }, 'image/jpeg', quality);
      };

      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };

      img.src = URL.createObjectURL(file);
    });
  }

  static generateResponsiveImageSizes(
    baseUrl: string, 
    sizes: number[] = [320, 640, 960, 1280, 1920]
  ): string {
    return sizes
      .map(size => `${baseUrl}?w=${size} ${size}w`)
      .join(', ');
  }

  static createImagePlaceholder(width: number, height: number): string {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, width, height);
    
    return canvas.toDataURL();
  }
}

// Bundle Analysis Utilities
export class BundleAnalyzer {
  static async analyzeBundleSize(): Promise<{
    totalSize: number;
    chunks: Array<{ name: string; size: number }>;
  }> {
    // This would integrate with webpack-bundle-analyzer or similar
    // For now, return mock data
    return {
      totalSize: 2048000, // 2MB
      chunks: [
        { name: 'main', size: 1024000 },
        { name: 'vendor', size: 512000 },
        { name: 'runtime', size: 256000 },
        { name: 'polyfills', size: 256000 }
      ]
    };
  }

  static getLoadingPriority(chunkName: string): 'high' | 'medium' | 'low' {
    if (chunkName.includes('critical') || chunkName === 'main') {
      return 'high';
    }
    if (chunkName.includes('vendor') || chunkName.includes('common')) {
      return 'medium';
    }
    return 'low';
  }
}

// Database Query Optimization
export class QueryOptimizer {
  private static queryCache = new Map<string, any>();
  private static queryTimes = new Map<string, number[]>();

  static cacheQuery(query: string, result: any, ttl: number = 300000): void {
    this.queryCache.set(query, {
      result,
      timestamp: Date.now(),
      ttl
    });
  }

  static getCachedQuery(query: string): any | null {
    const cached = this.queryCache.get(query);
    if (!cached) return null;

    if (Date.now() - cached.timestamp > cached.ttl) {
      this.queryCache.delete(query);
      return null;
    }

    return cached.result;
  }

  static recordQueryTime(query: string, time: number): void {
    if (!this.queryTimes.has(query)) {
      this.queryTimes.set(query, []);
    }
    
    const times = this.queryTimes.get(query)!;
    times.push(time);
    
    // Keep only last 10 measurements
    if (times.length > 10) {
      times.shift();
    }
  }

  static getQueryStats(query: string): {
    averageTime: number;
    minTime: number;
    maxTime: number;
    count: number;
  } | null {
    const times = this.queryTimes.get(query);
    if (!times || times.length === 0) return null;

    return {
      averageTime: times.reduce((sum, time) => sum + time, 0) / times.length,
      minTime: Math.min(...times),
      maxTime: Math.max(...times),
      count: times.length
    };
  }
}

// Service Worker for Offline Capability
export class ServiceWorkerManager {
  static async register(): Promise<ServiceWorkerRegistration | null> {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered:', registration);
        return registration;
      } catch (error) {
        console.error('Service Worker registration failed:', error);
        return null;
      }
    }
    return null;
  }

  static async unregister(): Promise<boolean> {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        return registration.unregister();
      }
    }
    return false;
  }

  static isOnline(): boolean {
    return navigator.onLine;
  }

  static onNetworkChange(callback: (isOnline: boolean) => void): () => void {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }
}

// Performance Configuration
export const DEFAULT_PERFORMANCE_CONFIG: {
  cache: CacheConfiguration;
  loading: LoadingConfiguration;
} = {
  cache: {
    apiCacheTTL: 300000, // 5 minutes
    componentCacheSize: 50,
    databaseCacheStrategy: 'adaptive',
    assetCachePolicy: {
      images: 3600, // 1 hour
      scripts: 86400, // 24 hours
      styles: 86400, // 24 hours
      data: 300 // 5 minutes
    }
  },
  loading: {
    lazyLoadThreshold: 100,
    preloadDistance: 200,
    chunkSize: 50,
    retryAttempts: 3
  }
};

// Export singleton instances
export const cacheManager = CacheManager.getInstance();
export const imageOptimizer = ImageOptimizer;
export const bundleAnalyzer = BundleAnalyzer;
export const queryOptimizer = QueryOptimizer;
export const serviceWorkerManager = ServiceWorkerManager;
