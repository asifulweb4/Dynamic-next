import { useCallback } from 'react';
import { authenticatedGet, authenticatedPost, authenticatedPut, authenticatedDelete } from '../lib/api-client';
import { useApi } from '../contexts/ApiContext';

export function useApiRequest() {
  const { setLoading, setError } = useApi();

  const request = useCallback(async <T>(
    method: string,
    url: string,
    data?: any,
    config?: any
  ): Promise<T> => {
    try {
      setLoading(true);
      let response;
      
      switch (method.toUpperCase()) {
        case 'GET':
          response = await authenticatedGet(url, config);
          break;
        case 'POST':
          response = await authenticatedPost(url, data, config);
          break;
        case 'PUT':
          response = await authenticatedPut(url, data, config);
          break;
        case 'DELETE':
          response = await authenticatedDelete(url, config);
          break;
        default:
          throw new Error(`Unsupported HTTP method: ${method}`);
      }
      
      return response.data as T;
    } catch (error: any) {
      // Log the error but don't show it to the user for API errors
      if (error.response?.status) {
        console.warn(`API error (${error.response.status}):`, url, error.message);
        setLoading(false);
        throw error;
      }
      
      const errorMessage = error instanceof Error 
        ? error.message 
        : 'An unexpected error occurred';
      setError(errorMessage);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError]);

  return {
    get: <T>(url: string, config?: any) => 
      request<T>('GET', url, undefined, config),
    post: <T>(url: string, data?: any, config?: any) => 
      request<T>('POST', url, data, config),
    put: <T>(url: string, data?: any, config?: any) => 
      request<T>('PUT', url, data, config),
    delete: <T>(url: string, config?: any) => 
      request<T>('DELETE', url, undefined, config),
  };
} 