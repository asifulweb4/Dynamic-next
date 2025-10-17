import axios from 'axios';
import { auth } from '../firebase/config';

const apiClient = axios.create({
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper function to get authenticated config
const getAuthenticatedConfig = async (config: any) => {
  // Wait for auth to be initialized
  let attempts = 0;
  let user = auth.currentUser;
  
  while (!user && attempts < 10) {
    await new Promise(resolve => setTimeout(resolve, 100));
    user = auth.currentUser;
    attempts++;
  }
  
  if (user) {
    try {
      const idToken = await user.getIdToken(true);
      config['headers'] = {
        'Authorization': `Bearer ${idToken}`
      };
    } catch (error) {
      console.error('Error getting ID token:', error);
    }
  } else {
    console.warn('No authenticated user found for API request');
  }
  
  return config;
};

// Add response interceptor for logging
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.config?.url);
    return Promise.reject(error);
  }
);

// Wrapper functions for authenticated API calls
export const authenticatedGet = async (url: string, config = {}) => {
  const authenticatedConfig = await getAuthenticatedConfig(config);
  return apiClient.get(url, authenticatedConfig);
};

export const authenticatedPost = async (url: string, data = {}, config = {}) => {
  const authenticatedConfig = await getAuthenticatedConfig(config);
  return apiClient.post(url, data, authenticatedConfig);
};

export const authenticatedPut = async (url: string, data = {}, config = {}) => {
  const authenticatedConfig = await getAuthenticatedConfig(config);
  return apiClient.put(url, data, authenticatedConfig);
};

export const authenticatedDelete = async (url: string, config = {}) => {
  const authenticatedConfig = await getAuthenticatedConfig(config);
  return apiClient.delete(url, authenticatedConfig);
};

export default apiClient; 