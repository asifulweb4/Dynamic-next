export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(amount);
};

export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-US').format(num);
};

export const formatPercentage = (value: number | undefined): string => {
  if (value === undefined || value === null) return 'N/A';
  return `${value.toFixed(2)}%`;
};

export const formatPercentageFromDecimal = (value: number | undefined): string => {
  if (value === undefined || value === null) return 'N/A';
  return `${(value * 100).toFixed(2)}%`;
};

// Helper function to normalize timestamps from various sources (API responses, Firestore, etc.)
export const normalizeTimestamp = (timestamp: any): Date => {
  if (!timestamp) return new Date();
  
  if (timestamp instanceof Date) return timestamp;
  
  // Handle Firestore Timestamp objects
  if (typeof timestamp.toDate === 'function') {
    return timestamp.toDate();
  }
  
  // Handle Firestore Timestamp serialized format
  if (typeof timestamp === 'object' && timestamp._seconds) {
    return new Date(timestamp._seconds * 1000);
  }
  
  // Handle string or number timestamps
  if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    return new Date(timestamp);
  }
  
  return new Date();
};