import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { rentcastClient } from '../shared/rentcast-client';
import { rentcastAPIManager } from '../shared/rentcast-api-manager';
import { verifyAuth, handleAuthError } from '../shared/auth';
import { CallContext, Property } from '../types/property';
import { marketService } from '../services/market-service';
import { investmentAnalyzer } from '../services/investment-analyzer';
// Firebase Admin is initialized in shared/firebase-admin.ts

// Convert RentCast rental listing to our Property interface
function convertRentCastToProperty(rentCastProperty: any): Property {
  return {
    id: rentCastProperty.id,
    
    // Enhanced address structure
    address: {
      street: rentCastProperty.formattedAddress || `${rentCastProperty.addressLine1 || ''} ${rentCastProperty.addressLine2 || ''}`.trim(),
      city: rentCastProperty.city || '',
      state: rentCastProperty.state || '',
      zipCode: rentCastProperty.zipCode || '',
      county: rentCastProperty.county,
      coordinates: rentCastProperty.latitude && rentCastProperty.longitude ? {
        latitude: rentCastProperty.latitude,
        longitude: rentCastProperty.longitude
      } : undefined,
    },
    
    // Basic property details
    bedrooms: rentCastProperty.bedrooms || 0,
    bathrooms: rentCastProperty.bathrooms || 0,
    squareFeet: rentCastProperty.squareFootage || 0,
    propertyType: rentCastProperty.propertyType || 'Unknown',
    yearBuilt: rentCastProperty.yearBuilt || undefined,
    
    // Financial data structure - use rental price as current value
    financialData: {
      currentValue: rentCastProperty.price || 0, // Use rental price
      estimatedRent: rentCastProperty.price || 0, // Current rental price
      estimatedROI: 0, // Will be calculated
      estimatedCapRate: 0, // Will be calculated
      estimatedOccupancyRate: 95, // Default occupancy rate
      estimatedRevenue: (rentCastProperty.price || 0) * 12, // Annual rental revenue
      estimatedExpenses: 0, // Will be calculated
      estimatedProfit: 0, // Will be calculated
    },
    
    // Market data
    market: {
      medianPrice: rentCastProperty.price || 0,
      priceChangeYoY: 0, // Will be calculated from market data
      avgRentalYield: 0, // Will be calculated
      daysOnMarket: rentCastProperty.daysOnMarket || 0,
    },
    
    // Ownership and tracking
    status: 'active' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    
    // Legacy fields for compatibility
    estimatedValue: rentCastProperty.price || 0,
    estimatedRent: rentCastProperty.price || 0,
    estimatedROI: 0,
    estimatedCapRate: 0,
    estimatedOccupancyRate: 95,
    estimatedRevenue: (rentCastProperty.price || 0) * 12,
    estimatedExpenses: 0,
    estimatedProfit: 0,
    price: rentCastProperty.price || 0,
    county: rentCastProperty.county,
    history: rentCastProperty.history || {},
    
    // Additional compatibility fields
    beds: rentCastProperty.bedrooms || 0,
    baths: rentCastProperty.bathrooms || 0,
    sqft: rentCastProperty.squareFootage || 0,
  };
}

export const rentcastRouter = onRequest({
  cors: true,
  maxInstances: 10,
  region: 'us-central1',
}, async (req, res) => {
  try {
    const userId = await verifyAuth(req);
    const { method, path } = req;
    
    // Parse the path to determine the endpoint type
    // Handle both direct function calls and Firebase hosting rewrites
    let pathToParse = path;
    if (path.startsWith('/api/rentcast/')) {
      pathToParse = path.replace('/api/rentcast/', '/');
    } else if (path.startsWith('/api/rentcast')) {
      pathToParse = path.replace('/api/rentcast', '');
    }
    
    const pathSegments = pathToParse.split('/').filter(segment => segment);
    const endpoint = pathSegments[0]; // 'properties', 'market', 'analysis', etc.
    const identifier = pathSegments[1]; // property ID, ZIP code, etc.

    logger.info(`RentCast router: ${method} ${path}, userId: ${userId}, endpoint: ${endpoint}, identifier: ${identifier}`);

    switch (method) {
      case 'GET':
        if (endpoint === 'properties') {
          if (identifier) {
            // GET /api/rentcast/properties/{propertyId} - Get property by ID
            await handleGetPropertyById(req, res, identifier);
          } else {
            // GET /api/rentcast/properties - Search properties by address
            await handleSearchProperties(req, res);
          }
        } else if (endpoint === 'market') {
          if (identifier) {
            // GET /api/rentcast/market/{zipCode} - Get market data
            await handleGetMarketData(req, res, identifier);
          } else {
            // GET /api/rentcast/market - Get market overview for multiple ZIP codes
            await handleGetMultipleMarkets(req, res);
          }
        } else if (endpoint === 'analysis') {
          if (identifier) {
            // GET /api/rentcast/analysis/{propertyId} - Get investment analysis
            await handleGetInvestmentAnalysis(req, res, identifier);
          } else {
            res.status(400).json({ error: 'Property ID required for analysis' });
          }
        } else if (endpoint === 'neighborhood') {
          if (identifier) {
            // GET /api/rentcast/neighborhood/{zipCode} - Get neighborhood analysis
            await handleGetNeighborhoodAnalysis(req, res, identifier);
          } else {
            res.status(400).json({ error: 'ZIP code required for neighborhood analysis' });
          }
        } else {
          res.status(404).json({ error: 'Endpoint not found' });
        }
        break;

      case 'POST':
        if (endpoint === 'analysis' && identifier) {
          // POST /api/rentcast/analysis/{propertyId} - Create/update investment analysis
          await handleCreateInvestmentAnalysis(req, res, identifier);
        } else {
          res.status(404).json({ error: 'Endpoint not found' });
        }
        break;

      default:
        res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error: any) {
    logger.error('RentCast router error:', error);
    if (error.message === 'No valid authorization header') {
      handleAuthError(error, res);
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

async function handleSearchProperties(req: any, res: any) {
  const address = req.query.address as string;
  const zipCode = req.query.zipCode as string;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;

  // Accept either address or zipCode
  if (!address && !zipCode) {
    res.status(400).json({ error: 'Address or zipCode is required' });
    return;
  }

  try {
    // Debug logging
    logger.info('RentCast API Key available:', !!process.env.RENTCAST_API_KEY);
    logger.info('RentCast Base URL:', process.env.RENTCAST_BASE_URL);
    logger.info('Search params:', { address, zipCode, page, limit });
    
    // Build search parameters - prefer zipCode if available, otherwise use address
    const searchParams: any = { page, limit };
    if (zipCode) {
      searchParams.zipCode = zipCode;
    } else if (address) {
      // Try to extract ZIP code from address if it looks like one
      const zipMatch = address.match(/\b\d{5}(-\d{4})?\b/);
      if (zipMatch) {
        searchParams.zipCode = zipMatch[0];
        logger.info('Extracted ZIP code from address:', zipMatch[0]);
      } else {
        // For address searches, we need to provide a more helpful response
        // since RentCast API works better with ZIP codes
        logger.info('No ZIP code found in address, trying address search');
        searchParams.address = address;
      }
    }
    
    // Use the correct RentCast API endpoint for rental listings
    const response = await rentcastClient.get('/listings/rental/long-term', {
      params: searchParams,
    });
    
    // Convert RentCast response to Property interface format
    const convertedProperties = (response.data as any[]).map((rentCastProperty: any) => convertRentCastToProperty(rentCastProperty));
    
    res.json(convertedProperties);
  } catch (error: any) {
    logger.error('RentCast API Error:', error.response?.data || error.message);
    
    // Provide more helpful error messages
    if (error.response?.status === 404) {
      const isAddressSearch = !zipCode && address && !address.match(/\b\d{5}(-\d{4})?\b/);
      if (isAddressSearch) {
        res.status(404).json({
          error: 'No properties found for this address',
          suggestion: 'Try searching by ZIP code instead (e.g., 48226 for Detroit). Address searches work best with complete addresses including city and state.',
          searchTip: 'Popular Detroit ZIP codes: 48226, 48201, 48202'
        });
      } else {
        res.status(404).json({
          error: 'No properties found in this area',
          suggestion: 'Try a different ZIP code or nearby area'
        });
      }
    } else {
      res.status(error.response?.status || 500).json({
        error: 'Failed to fetch property data from RentCast'
      });
    }
  }
}

async function handleGetPropertyById(req: any, res: any, propertyId: string) {
  try {
    const userId = await verifyAuth(req);
    
    // Create call context based on request
    const context: CallContext = {
      trigger: 'user_request',
      priority: 'medium',
      userAgent: req.headers['user-agent']
    };
    
    // Use the intelligent API manager
    const propertyData = await rentcastAPIManager.getPropertyData(
      propertyId, 
      context, 
      userId
    );
    
    // Convert to Property interface format
    const convertedProperty = convertRentCastToProperty(propertyData);
    
    res.json(convertedProperty);
  } catch (error: any) {
    logger.error('RentCast API Error:', error.message);
    
    if (error.message.includes('Rate limit exceeded')) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: 60
      });
    } else {
      res.status(error.response?.status || 500).json({
        error: 'Failed to fetch property data from RentCast'
      });
    }
  }
}

async function handleGetMarketData(req: any, res: any, zipCode: string) {
  try {
    const userId = await verifyAuth(req);
    
    // Get market data using the market service
    const marketData = await marketService.getMarketOverview(zipCode, userId);
    
    res.json(marketData);
  } catch (error: any) {
    logger.error('Market data API error:', error.message);
    
    if (error.message.includes('Rate limit exceeded')) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: 60
      });
    } else {
      res.status(error.response?.status || 500).json({
        error: 'Failed to fetch market data'
      });
    }
  }
}

async function handleGetMultipleMarkets(req: any, res: any) {
  try {
    const userId = await verifyAuth(req);
    const zipCodes = req.query.zipCodes as string;
    
    if (!zipCodes) {
      res.status(400).json({ error: 'ZIP codes parameter is required' });
      return;
    }
    
    const zipCodeArray = zipCodes.split(',').map(zip => zip.trim());
    
    if (zipCodeArray.length > 10) {
      res.status(400).json({ error: 'Maximum 10 ZIP codes allowed per request' });
      return;
    }
    
    const marketDataArray = await marketService.getZipCodePerformance(zipCodeArray, userId);
    
    res.json({
      markets: marketDataArray,
      summary: {
        requested: zipCodeArray.length,
        returned: marketDataArray.length,
        timestamp: new Date()
      }
    });
  } catch (error: any) {
    logger.error('Multiple markets API error:', error.message);
    res.status(500).json({ error: 'Failed to fetch market data for multiple ZIP codes' });
  }
}

async function handleGetInvestmentAnalysis(req: any, res: any, propertyId: string) {
  try {
    const userId = await verifyAuth(req);
    
    // First get the property data
    const context: CallContext = {
      trigger: 'investment_analysis',
      priority: 'high',
      userAgent: req.headers['user-agent']
    };
    
    const propertyData = await rentcastAPIManager.getPropertyData(propertyId, context, userId);
    const property = convertRentCastToProperty(propertyData);
    
    // Perform investment analysis
    const investmentMetrics = await investmentAnalyzer.analyzeProperty(property);
    
    res.json({
      property,
      analysis: investmentMetrics,
      timestamp: new Date()
    });
  } catch (error: any) {
    logger.error('Investment analysis API error:', error.message);
    
    if (error.message.includes('Rate limit exceeded')) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: 60
      });
    } else {
      res.status(error.response?.status || 500).json({
        error: 'Failed to perform investment analysis'
      });
    }
  }
}

async function handleCreateInvestmentAnalysis(req: any, res: any, propertyId: string) {
  try {
    await verifyAuth(req); // Verify auth but don't need userId for this operation
    const propertyData = req.body.property;
    
    if (!propertyData) {
      res.status(400).json({ error: 'Property data is required in request body' });
      return;
    }
    
    // Perform investment analysis on provided property data
    const investmentMetrics = await investmentAnalyzer.analyzeProperty(propertyData);
    
    res.json({
      property: propertyData,
      analysis: investmentMetrics,
      timestamp: new Date()
    });
  } catch (error: any) {
    logger.error('Create investment analysis API error:', error.message);
    res.status(500).json({ error: 'Failed to create investment analysis' });
  }
}

async function handleGetNeighborhoodAnalysis(req: any, res: any, zipCode: string) {
  try {
    const userId = await verifyAuth(req);
    
    // Get comprehensive neighborhood analysis
    const neighborhoodData = await marketService.getNeighborhoodAnalysis(zipCode, userId);
    
    res.json(neighborhoodData);
  } catch (error: any) {
    logger.error('Neighborhood analysis API error:', error.message);
    
    if (error.message.includes('Rate limit exceeded')) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please try again later.',
        retryAfter: 60
      });
    } else {
      res.status(error.response?.status || 500).json({
        error: 'Failed to perform neighborhood analysis'
      });
    }
  }
} 