# Firebase Cloud Functions Architecture

## Overview

The Firebase Cloud Functions serve as the backend API layer for the Dynamic Next rental property platform. They provide secure, scalable endpoints for property data management, market analysis, investment calculations, and portfolio operations. All functions are built with TypeScript and follow a modular, feature-based architecture.

## Function Categories

### 1. Portfolio Management (`portfolioRouter`)

**Function Name:** `portfolioRouter`  
**Trigger:** HTTPS Request  
**Region:** us-central1  
**Authentication:** Required (Firebase Auth)

The portfolio router handles all CRUD operations for user property portfolios. It manages the complete lifecycle of properties in a user's investment portfolio.

#### API Endpoints

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| `GET` | `/api/portfolio` | Get all portfolio properties for authenticated user | None | `{ portfolio: Property[] }` |
| `GET` | `/api/portfolio/{propertyId}` | Check if property exists in user's portfolio | None | `{ isInPortfolio: boolean }` |
| `POST` | `/api/portfolio/{propertyId}` | Add property to portfolio | `{ property: Property }` | `{ message: string, propertyId: string, property: Property }` |
| `PUT` | `/api/portfolio/{propertyId}` | Refresh property data from RentCast API | None | `{ message: string, propertyId: string, property: Property }` |
| `DELETE` | `/api/portfolio/{propertyId}` | Remove property from portfolio (soft delete) | None | `{ message: string, propertyId: string }` |

#### Key Features

- **Intelligent Data Refresh**: Uses RentCastAPIManager for smart caching and rate limiting
- **Soft Deletion**: Properties are marked as 'withdrawn' rather than deleted for audit trail
- **Data Preservation**: Maintains user-specific rent-to-own metrics during refreshes
- **Firestore Integration**: Stores properties in `properties` collection with user ownership

### 2. RentCast API Integration (`rentcastRouter`)

**Function Name:** `rentcastRouter`  
**Trigger:** HTTPS Request  
**Region:** us-central1  
**Authentication:** Required (Firebase Auth)

The RentCast router provides intelligent access to external property data with built-in caching, rate limiting, and data transformation.

#### API Endpoints

| Method | Endpoint | Description | Query Parameters | Response |
|--------|----------|-------------|------------------|----------|
| `GET` | `/api/rentcast/properties` | Search properties by address/ZIP | `address`, `zipCode`, `page`, `limit` | `Property[]` |
| `GET` | `/api/rentcast/properties/{propertyId}` | Get specific property by ID | None | `Property` |
| `GET` | `/api/rentcast/market/{zipCode}` | Get market data for ZIP code | None | `MarketData` |
| `GET` | `/api/rentcast/market` | Get market data for multiple ZIP codes | `zipCodes` (comma-separated) | `{ markets: MarketData[], summary: object }` |
| `GET` | `/api/rentcast/analysis/{propertyId}` | Get investment analysis for property | None | `{ property: Property, analysis: InvestmentMetrics }` |
| `POST` | `/api/rentcast/analysis/{propertyId}` | Create investment analysis from property data | `{ property: Property }` | `{ property: Property, analysis: InvestmentMetrics }` |
| `GET` | `/api/rentcast/neighborhood/{zipCode}` | Get comprehensive neighborhood analysis | None | `NeighborhoodData` |

#### Key Features

- **Data Transformation**: Converts RentCast API responses to standardized Property interface
- **Intelligent Caching**: Context-aware caching with different TTLs based on request priority
- **Rate Limiting**: Built-in protection against API rate limits
- **Error Handling**: Comprehensive error responses with helpful suggestions
- **Market Analysis**: Integration with MarketService for enhanced data

### 3. Market Data Service (`updateMarketData`)

**Function Name:** `updateMarketData`  
**Trigger:** Scheduled (Daily at 2 AM EST)  
**Region:** us-central1  
**Authentication:** System (no user auth required)

Scheduled function that automatically updates market data for all target ZIP codes in Southeast Michigan.

#### Configuration

- **Schedule**: `0 2 * * *` (Daily at 2 AM)
- **Timezone**: America/Detroit
- **Target ZIP Codes**: 48239, 48915, 48045, 48180, 48183, 48197, 48174, 48228, 48219

#### Process Flow

1. Iterates through all configured ZIP codes
2. Fetches fresh market data from RentCast API
3. Enhances data with Southeast Michigan specific analysis
4. Caches results in Firestore `market_data` collection
5. Logs success/failure statistics

## Service Classes

### MarketService

**Location:** `src/services/market-service.ts`  
**Purpose:** Comprehensive market analysis and data management

#### Key Methods

- `getMarketOverview(zipCode, userId)`: Get enhanced market data for a ZIP code
- `getZipCodePerformance(zipCodes, userId)`: Batch analysis of multiple ZIP codes
- `getNeighborhoodAnalysis(zipCode, userId)`: Detailed neighborhood demographics and competition
- `updateAllMarketData()`: Scheduled update of all target markets

#### Features

- **Smart Caching**: 24-hour cache with freshness validation
- **Southeast Michigan Focus**: Specialized analysis for Detroit, Lansing, and suburban markets
- **Batch Processing**: Rate-limited parallel processing of multiple ZIP codes
- **Demographic Integration**: Population, income, and housing statistics
- **Competition Assessment**: Rent-to-own market penetration analysis

### InvestmentAnalyzer

**Location:** `src/services/investment-analyzer.ts`  
**Purpose:** Comprehensive property investment analysis and rent-to-own suitability scoring

#### Key Methods

- `analyzeProperty(property)`: Complete investment analysis
- `calculateBasicMetrics(property)`: Standard real estate metrics (cap rate, ROI, cash flow)
- `calculateRentToOwnMetrics(property)`: Rent-to-own specific analysis
- `scoreSuitability(property, marketData)`: 0-100 suitability score with breakdown
- `calculateCashFlow(property)`: Multi-scenario cash flow projections

#### Features

- **Southeast Michigan Configuration**: Market-specific parameters and thresholds
- **Multi-Scenario Analysis**: Exercise vs. non-exercise cash flow projections
- **Risk Assessment**: Market volatility, maintenance, and tenant default risk
- **Financial Calculations**: IRR, NPV, payback period using FormulaJS library
- **Tenant Profiling**: Income and credit score recommendations

### RentCastAPIManager

**Location:** `src/shared/rentcast-api-manager.ts`  
**Purpose:** Intelligent API management with caching, rate limiting, and change detection

#### Key Features

- **Rate Limiting**: 50 calls/minute, 1000 calls/day per user
- **Context-Aware Caching**: Different TTLs based on request priority (5 min - 2 hours)
- **Change Detection**: Tracks significant property data changes over time
- **Usage Analytics**: Comprehensive API call logging and statistics
- **Error Recovery**: Graceful handling of rate limits and API failures

#### Cache Strategy

| Priority | Cache TTL | Use Case |
|----------|-----------|----------|
| High | 5 minutes | User-initiated refreshes |
| Medium | 30 minutes | Portfolio updates |
| Low | 2 hours | Background analysis |

## Shared Utilities

### Authentication (`src/shared/auth.ts`)

- `verifyAuth(req)`: Validates Firebase ID tokens and returns user ID
- `handleAuthError(error, res)`: Standardized authentication error responses
- **Emulator Support**: Test token handling for local development

### Firebase Admin (`src/shared/firebase-admin.ts`)

- Centralized Firebase Admin SDK initialization
- Firestore database instance (`db`)
- Server timestamp utilities (`getServerTimestamp`, `timestampToDate`)

### RentCast Client (`src/shared/rentcast-client.ts`)

- Pre-configured Axios client for RentCast API
- Automatic API key injection
- Base URL configuration

## Data Models

### Property Interface

The core `Property` interface supports both legacy RentCast data and enhanced rent-to-own analysis:

```typescript
interface Property {
  id: string;
  address: AddressStructure;
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  financialData: FinancialMetrics;
  rentToOwnMetrics?: RentToOwnAnalysis;
  marketContext?: MarketData;
  status: 'active' | 'sold' | 'under_contract' | 'withdrawn';
  // ... additional fields
}
```

### Investment Metrics

Comprehensive investment analysis structure:

```typescript
interface InvestmentMetrics {
  propertyId: string;
  basicMetrics: BasicMetrics;        // Cap rate, ROI, cash flow
  rentToOwnMetrics: RentToOwnMetrics; // Option fees, premium rent
  suitabilityScore: SuitabilityScore; // 0-100 scoring with breakdown
  cashFlowProjection: CashFlowAnalysis; // Multi-scenario projections
  calculatedAt: Date;
}
```

## Configuration

### Southeast Michigan Markets

The system is specifically configured for Southeast Michigan real estate markets:

```typescript
const SEMichiganConfig = {
  targetZipCodes: ['48239', '48915', '48045', '48180', '48183', '48197', '48174', '48228', '48219'],
  priceRanges: {
    detroit: { min: 75000, max: 200000, appreciationRate: 0.035 },
    lansing: { min: 150000, max: 275000, appreciationRate: 0.028 },
    suburbs: { min: 120000, max: 350000, appreciationRate: 0.032 }
  }
};
```

## Error Handling

### Standard HTTP Status Codes

- `200`: Success
- `201`: Created (new portfolio property)
- `400`: Bad Request (missing parameters)
- `401`: Unauthorized (invalid/missing auth token)
- `404`: Not Found (property/market data not found)
- `405`: Method Not Allowed
- `429`: Rate Limit Exceeded
- `500`: Internal Server Error

### Error Response Format

```json
{
  "error": "Human-readable error message",
  "suggestion": "Helpful suggestion for resolution",
  "retryAfter": 60  // For rate limit errors
}
```

## Performance Optimizations

### Caching Strategy

1. **Multi-Level Caching**: Property cache, market data cache, and analysis cache
2. **Context-Aware TTL**: Different cache durations based on request context
3. **Batch Operations**: Parallel processing with rate limiting for multiple requests

### Rate Limiting

1. **User-Based Limits**: Per-user tracking of API usage
2. **Intelligent Queuing**: Automatic retry with exponential backoff
3. **Cache-First Strategy**: Always check cache before making external API calls

### Database Optimization

1. **Composite Indexes**: Optimized queries for user portfolios and market data
2. **Batch Writes**: Efficient bulk operations for property changes
3. **Soft Deletes**: Maintain data integrity while supporting user operations

## Deployment

### Build Process

```bash
npm run build    # Compile TypeScript to JavaScript
npm run deploy   # Clean, build, and deploy to Firebase
```

### Environment Variables

- `RENTCAST_API_KEY`: RentCast API authentication key
- `RENTCAST_BASE_URL`: RentCast API base URL (default: https://api.rentcast.io/v1)

### Monitoring

- **Function Logs**: Available via Firebase Console and `firebase functions:log`
- **API Usage**: Tracked in `api_calls` collection
- **Error Tracking**: Comprehensive error logging with context
- **Performance Metrics**: Response times and success rates

## Usage Examples

### Adding Property to Portfolio

```javascript
const response = await fetch('/api/portfolio/12345', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + idToken,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    property: {
      id: '12345',
      address: { street: '123 Main St', city: 'Detroit', state: 'MI', zipCode: '48239' },
      bedrooms: 3,
      bathrooms: 2,
      squareFeet: 1200,
      financialData: { currentValue: 150000, estimatedRent: 1200, /* ... */ }
    }
  })
});
```

### Getting Investment Analysis

```javascript
const analysis = await fetch('/api/rentcast/analysis/12345', {
  headers: { 'Authorization': 'Bearer ' + idToken }
});
const data = await analysis.json();
// Returns: { property: Property, analysis: InvestmentMetrics }
```

### Market Data Query

```javascript
const marketData = await fetch('/api/rentcast/market/48239', {
  headers: { 'Authorization': 'Bearer ' + idToken }
});
// Returns comprehensive MarketData for ZIP code 48239
```

This architecture provides a robust, scalable foundation for the rental property investment platform with comprehensive market analysis, intelligent caching, and specialized rent-to-own investment calculations.
