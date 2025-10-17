// Global request deduplication utility
// This ensures that identical API calls are deduplicated across all components

class RequestDeduplicator {
  private static instance: RequestDeduplicator;
  private ongoingRequests: Map<string, Promise<any>> = new Map();
  private cache: Map<string, { data: any; timestamp: number; ttl: number }> = new Map();

  private constructor() {}

  static getInstance(): RequestDeduplicator {
    if (!RequestDeduplicator.instance) {
      RequestDeduplicator.instance = new RequestDeduplicator();
    }
    return RequestDeduplicator.instance;
  }

  async deduplicate<T>(
    key: string,
    requestFn: () => Promise<T>,
    ttl: number = 24 * 60 * 60 * 1000 // 24 hours default
  ): Promise<T> {
    // Check cache first
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < cached.ttl) {
      console.log(`[RequestDeduplicator] Cache hit for ${key}`);
      return cached.data;
    }

    // Check if there's an ongoing request
    const ongoingRequest = this.ongoingRequests.get(key);
    if (ongoingRequest) {
      console.log(`[RequestDeduplicator] Returning ongoing request for ${key}`);
      return ongoingRequest;
    }

    console.log(`[RequestDeduplicator] Making new request for ${key}`);

    // Create new request
    const requestPromise = (async () => {
      try {
        const result = await requestFn();
        
        // Cache the result
        this.cache.set(key, {
          data: result,
          timestamp: Date.now(),
          ttl
        });

        return result;
      } finally {
        // Clean up ongoing request
        this.ongoingRequests.delete(key);
      }
    })();

    // Store the ongoing request
    this.ongoingRequests.set(key, requestPromise);

    return requestPromise;
  }

  clearCache(keyPattern?: string): void {
    if (keyPattern) {
      // Clear specific keys matching pattern
      for (const key of this.cache.keys()) {
        if (key.includes(keyPattern)) {
          this.cache.delete(key);
        }
      }
    } else {
      // Clear all cache
      this.cache.clear();
    }
  }

  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

export const requestDeduplicator = RequestDeduplicator.getInstance();
