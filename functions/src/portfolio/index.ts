import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { verifyAuth, handleAuthError } from '../shared/auth';
import { rentcastAPIManager } from '../shared/rentcast-api-manager';
import { Property } from '../types/property';
import { db } from '../shared/firebase-admin';
// Firebase Admin is initialized in shared/firebase-admin.ts

export const portfolioRouter = onRequest({
  cors: true,
  maxInstances: 10,
  region: 'us-central1',
}, async (req, res) => {
  try {
    const userId = await verifyAuth(req);
    const { method, path } = req;
    
    // Extract property ID from path if it exists
    // Handle both direct function calls and Firebase hosting rewrites
    let pathToParse = path;
    if (path.startsWith('/api/portfolio/')) {
      pathToParse = path.replace('/api/portfolio/', '/');
    } else if (path.startsWith('/api/portfolio')) {
      pathToParse = path.replace('/api/portfolio', '');
    }
    
    // Path will be like "/api/portfolio" or "/api/portfolio/123"
    const pathSegments = pathToParse.split('/').filter(segment => segment);
    const propertyId = pathSegments.length > 0 ? pathSegments[0] : null;

    logger.info(`Portfolio router: ${method} ${path}, userId: ${userId}, propertyId: ${propertyId}`);

    switch (method) {
      case 'GET':
        if (propertyId) {
          // GET /api/portfolio/{propertyId} - Check if property is in portfolio
          await handleCheckPortfolio(req, res, userId, propertyId);
        } else {
          // GET /api/portfolio - Get all portfolio properties
          await handleGetPortfolio(req, res, userId);
        }
        break;

      case 'POST':
        if (propertyId) {
          // POST /api/portfolio/{propertyId} - Add property to portfolio
          await handleAddToPortfolio(req, res, userId, propertyId);
        } else {
          res.status(405).json({ error: 'Method not allowed' });
        }
        break;

      case 'PUT':
        if (propertyId) {
          // PUT /api/portfolio/{propertyId} - Refresh property data
          await handleRefreshProperty(req, res, userId, propertyId);
        } else {
          res.status(405).json({ error: 'Method not allowed' });
        }
        break;

      case 'DELETE':
        if (propertyId) {
          // DELETE /api/portfolio/{propertyId} - Remove property from portfolio
          await handleRemoveFromPortfolio(req, res, userId, propertyId);
        } else {
          res.status(405).json({ error: 'Method not allowed' });
        }
        break;

      default:
        res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error: any) {
    logger.error('Portfolio router error:', error);
    if (error.message === 'No valid authorization header') {
      handleAuthError(error, res);
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

async function handleGetPortfolio(req: any, res: any, userId: string) {
  try {
    // Get all properties owned by this user from the properties collection
    const propertiesSnapshot = await db.collection('properties')
      .where('ownerId', '==', userId)
      .where('status', '==', 'active')
      .get();
    
    if (propertiesSnapshot.empty) {
      res.json({ portfolio: [] });
      return;
    }

    // Return properties directly in the new format
    const portfolio = propertiesSnapshot.docs.map(doc => {
      const property = doc.data() as Property;
      return property;
    });

    res.json({ portfolio });
  } catch (error: any) {
    logger.error('Get portfolio error:', error);
    res.status(500).json({ error: 'Failed to get portfolio' });
  }
}

async function handleCheckPortfolio(req: any, res: any, userId: string, propertyId: string) {
  try {
    // Check if property exists in the new properties collection for this user
    const propertyDoc = await db.collection('properties').doc(propertyId).get();
    
    const isInPortfolio = propertyDoc.exists && 
                         propertyDoc.data()?.ownerId === userId && 
                         propertyDoc.data()?.status === 'active';

    res.json({ isInPortfolio });
  } catch (error: any) {
    logger.error('Check portfolio error:', error);
    res.status(500).json({ error: 'Failed to check portfolio' });
  }
}

async function handleAddToPortfolio(req: any, res: any, userId: string, propertyId: string) {
  try {
    // Use property data from request body (now in Property format)
    const propertyData = req.body.property;
    
    if (!propertyData) {
      res.status(400).json({ error: 'Property data is required in request body' });
      return;
    }

    // Create the property with required fields
    const property: Property = {
      ...propertyData,
      id: propertyId,
      ownerId: userId,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Store in the properties collection
    await db.collection('properties').doc(propertyId).set(property);

    res.status(201).json({ 
      message: 'Property added to portfolio',
      propertyId,
      property: property
    });
  } catch (error: any) {
    logger.error('Add to portfolio error:', error);
    res.status(500).json({ error: 'Failed to add to portfolio' });
  }
}

async function handleRefreshProperty(req: any, res: any, userId: string, propertyId: string) {
  try {
    // Check if property exists and is owned by user
    const propertyDoc = await db.collection('properties').doc(propertyId).get();
    
    if (!propertyDoc.exists || propertyDoc.data()?.ownerId !== userId) {
      res.status(404).json({ error: 'Property not found in portfolio' });
      return;
    }

    // Use the intelligent API manager to get fresh data
    const context = {
      trigger: 'user_request' as const,
      priority: 'high' as const,
      userAgent: req.headers['user-agent']
    };

    const freshData = await rentcastAPIManager.getPropertyData(propertyId, context, userId);
    
    // Get existing property to preserve rent-to-own metrics and user data
    const existingProperty = propertyDoc.data() as Property;
    
    // Update with fresh data while preserving rent-to-own analysis
    const updatedProperty: Property = {
      ...existingProperty,
      // Update basic property details from fresh data
      bedrooms: freshData.bedrooms || existingProperty.bedrooms,
      bathrooms: freshData.bathrooms || existingProperty.bathrooms,
      squareFeet: freshData.squareFeet || existingProperty.squareFeet,
      financialData: {
        ...existingProperty.financialData,
        currentValue: freshData.estimatedValue || freshData.price || existingProperty.financialData.currentValue,
        estimatedRent: freshData.estimatedRent || freshData.rental?.monthly || existingProperty.financialData.estimatedRent,
        estimatedCapRate: freshData.estimatedCapRate || freshData.rental?.capRate || existingProperty.financialData.estimatedCapRate,
      },
      updatedAt: new Date(),
      // Preserve legacy fields for compatibility
      price: freshData.price,
      rental: freshData.rental,
      shortTerm: freshData.shortTerm,
      market: freshData.market
    };

    // Save updated property
    await db.collection('properties').doc(propertyId).set(updatedProperty);

    res.status(200).json({ 
      message: 'Property data refreshed',
      propertyId,
      property: updatedProperty
    });
  } catch (error: any) {
    logger.error('Refresh property error:', error);
    res.status(500).json({ error: 'Failed to refresh property' });
  }
}

async function handleRemoveFromPortfolio(req: any, res: any, userId: string, propertyId: string) {
  try {
    // Check if property exists and is owned by user
    const propertyDoc = await db.collection('properties').doc(propertyId).get();
    
    if (!propertyDoc.exists || propertyDoc.data()?.ownerId !== userId) {
      // If property doesn't exist or not owned by user, consider the delete successful (idempotent)
      res.status(200).json({ 
        message: 'Property removed from portfolio',
        propertyId 
      });
      return;
    }

    // Mark property as withdrawn instead of deleting (for audit trail)
    await db.collection('properties').doc(propertyId).update({
      status: 'withdrawn',
      updatedAt: new Date()
    });

    res.status(200).json({ 
      message: 'Property removed from portfolio',
      propertyId 
    });
  } catch (error: any) {
    logger.error('Remove from portfolio error:', error);
    res.status(500).json({ error: 'Failed to remove from portfolio' });
  }
} 