'use client';

import { useApiRequest } from '../hooks/useApiRequest';
import { Property } from '../types/property';

type RentCastResponse = Property[];

export function useRentCast() {
  const api = useApiRequest();

  const getRentCastProperty = async (address: string, page: number = 1, limit: number = 10) => {
    try {
      // Use local Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/rentcastRouter'
        : '/api/rentcast';
      
      const response = await api.get<RentCastResponse>(
        `${baseUrl}/properties`,
        {
          params: {
            address,
            page,
            limit,
          },
        }
      );
      return response;
    } catch (error) {
      console.error('Error fetching RentCast property data:', error);
      throw error;
    }
  };

  const getRentCastPropertyById = async (propertyId: string) => {
    try {
      // Use local Firebase Functions URL in development, rewrite rule path otherwise
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://127.0.0.1:5001/dynamic-re/us-central1/rentcastRouter'
        : '/api/rentcast';
      
      const response = await api.get<Property>(
        `${baseUrl}/properties/${propertyId}`
      );
      return response;
    } catch (error) {
      console.error('Error fetching RentCast property by ID:', error);
      throw error;
    }
  };

  return {
    getRentCastProperty,
    getRentCastPropertyById,
  };
} 