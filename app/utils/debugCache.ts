// Debug utilities for cache monitoring
// Add this to window object for easy debugging in browser console

import { requestDeduplicator } from './requestDeduplicator';

declare global {
  interface Window {
    debugCache: {
      getStats: () => any;
      clearCache: (pattern?: string) => void;
      monitorRequests: (enable: boolean) => void;
    };
  }
}

// Initialize debug utilities
if (typeof window !== 'undefined') {
  window.debugCache = {
    getStats: () => {
      const globalStats = requestDeduplicator.getCacheStats();
      const localStorage = window.localStorage.getItem('marketDataCache');
      let localStorageSize = 0;
      
      if (localStorage) {
        try {
          const parsed = JSON.parse(localStorage);
          localStorageSize = Object.keys(parsed).length;
        } catch (e) {
          // ignore
        }
      }

      return {
        global: globalStats,
        localStorage: {
          size: localStorageSize,
          sizeInBytes: localStorage ? localStorage.length : 0
        },
        timestamp: new Date().toISOString()
      };
    },

    clearCache: (pattern?: string) => {
      requestDeduplicator.clearCache(pattern);
      if (!pattern || pattern.includes('market')) {
        window.localStorage.removeItem('marketDataCache');
      }
      console.log('Cache cleared:', pattern || 'all');
    },

    monitorRequests: (enable: boolean) => {
      if (enable) {
        console.log('Request monitoring enabled. Check console for [RequestDeduplicator] logs.');
      } else {
        console.log('Request monitoring disabled.');
      }
    }
  };

  console.log('🔧 Debug utilities loaded. Use window.debugCache to monitor cache performance.');
  console.log('Available commands:');
  console.log('  window.debugCache.getStats() - Get cache statistics');
  console.log('  window.debugCache.clearCache() - Clear all caches');
  console.log('  window.debugCache.clearCache("market") - Clear market data cache');
  console.log('  window.debugCache.monitorRequests(true) - Enable request logging');
}

export {};
