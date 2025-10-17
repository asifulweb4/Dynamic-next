import axios from 'axios';

// Shared RentCast client for use across multiple functions
export const rentcastClient = axios.create({
  baseURL: process.env.RENTCAST_BASE_URL || 'https://api.rentcast.io/v1',
  headers: {
    'Content-Type': 'application/json',
    'X-Api-Key': process.env.RENTCAST_API_KEY,
  },
}); 