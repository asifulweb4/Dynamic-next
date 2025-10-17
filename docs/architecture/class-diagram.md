# MVP Class Diagram - Rent-to-Own Investment Portfolio App

## Core API Management Layer (Simplified)

```mermaid
classDiagram
    class RentCastAPIManager {
        -rateLimiter: RateLimiter
        +getPropertyData(propertyId: string): Promise~PropertyData~
        +getMarketData(zipCode: string): Promise~MarketData~
        +searchProperties(params: SearchParams): Promise~Array~Property~~
        +getComparables(propertyId: string): Promise~Array~Comparable~~
        +detectAndProcessChanges(propertyId: string, oldData: any, newData: any): Promise~boolean~
        +logAPICall(callLog: APICallLog): Promise~void~
    }

    class RateLimiter {
        -maxCalls: number
        -timeWindow: string
        -currentUsage: number
        +canMakeRequest(): boolean
        +recordRequest(): void
        +getStatus(): RateLimitStatus
    }

    class SearchParams {
        +state: string
        +zipCode: string
        +priceMin: number
        +priceMax: number
        +bedrooms: number
        +bathrooms: number
        +propertyType: string
        +daysOnMarket: number
        +squareFootage: number
        +yearBuilt: number
    }

    RentCastAPIManager --> RateLimiter
    RentCastAPIManager --> SearchParams
```

## MVP Data Models

```mermaid
classDiagram
    class Property {
        +id: string
        +rentcastId: string
        +address: Address
        +propertyDetails: PropertyDetails
        +financialData: FinancialData
        +ownerId: string
        +portfolioId: string
        +status: string
        +createdAt: Date
        +lastUpdated: Date
    }

    class Address {
        +street: string
        +city: string
        +state: string
        +zipCode: string
        +latitude: number
        +longitude: number
    }

    class PropertyDetails {
        +bedrooms: number
        +bathrooms: number
        +squareFootage: number
        +propertyType: string
        +yearBuilt: number
        +lotSize: number
    }

    class FinancialData {
        +currentValue: number
        +purchasePrice: number
        +rentEstimate: number
        +annualTaxes: number
        +insurance: number
        +confidence: number
    }

    class MarketData {
        +zipCode: string
        +medianPrice: number
        +medianRent: number
        +averageDaysOnMarket: number
        +priceAppreciation: number
        +rentGrowth: number
        +lastUpdated: Date
    }

    Property --> Address
    Property --> PropertyDetails
    Property --> FinancialData
```

## Investment Analysis (MVP)

```mermaid
classDiagram
    class InvestmentAnalyzer {
        +calculateBasicMetrics(property: Property): BasicMetrics
        +calculateRentToOwnMetrics(property: Property): RentToOwnMetrics
        +scoreSuitability(property: Property, market: MarketData): SuitabilityScore
        +calculateCashFlow(property: Property): CashFlowAnalysis
    }

    class BasicMetrics {
        +propertyId: string
        +capRate: number
        +cashOnCash: number
        +totalROI: number
        +monthlyRent: number
        +monthlyExpenses: number
        +monthlyCashFlow: number
    }

    class RentToOwnMetrics {
        +enhancedCapRate: number
        +optionFee: number
        +premiumRent: number
        +monthlyRentCredit: number
        +totalReturn: number
        +scenarioTenantPurchases: number
        +scenarioTenantDoesNotPurchase: number
        +expectedValue: number
    }

    class SuitabilityScore {
        +overallScore: number
        +priceScore: number
        +rentRatioScore: number
        +marketScore: number
        +recommendation: string
    }

    class CashFlowAnalysis {
        +year1CashFlow: number
        +year2CashFlow: number
        +year3CashFlow: number
        +totalCashFlow: number
        +breakEvenMonth: number
    }

    InvestmentAnalyzer --> BasicMetrics
    InvestmentAnalyzer --> RentToOwnMetrics
    InvestmentAnalyzer --> SuitabilityScore
    InvestmentAnalyzer --> CashFlowAnalysis
```

## User and Portfolio Management (MVP)

```mermaid
classDiagram
    class User {
        +id: string
        +email: string
        +name: string
        +createdAt: Date
        +preferences: UserPreferences
    }

    class UserPreferences {
        +riskTolerance: string
        +investmentGoals: Array~string~
        +preferredMarkets: Array~string~
        +budgetMin: number
        +budgetMax: number
    }

    class Portfolio {
        +id: string
        +ownerId: string
        +name: string
        +properties: Array~string~
        +totalValue: number
        +totalRent: number
        +averageCapRate: number
        +createdAt: Date
    }

    class PortfolioMetrics {
        +portfolioId: string
        +totalROI: number
        +monthlyIncome: number
        +totalInvested: number
        +diversificationScore: number
        +performanceVsMarket: number
    }

    User --> UserPreferences
    User --> Portfolio
    Portfolio --> PortfolioMetrics
```

## Service Layer (MVP)

```mermaid
classDiagram
    class PropertyService {
        -apiManager: RentCastAPIManager
        +searchProperties(filters: SearchParams): Promise~Array~Property~~
        +getPropertyDetails(propertyId: string): Promise~Property~
        +analyzeProperty(propertyId: string): Promise~InvestmentAnalysis~
        +addToPortfolio(propertyId: string, portfolioId: string): Promise~void~
    }

    class PortfolioService {
        +getPortfolio(userId: string): Promise~Portfolio~
        +addProperty(portfolioId: string, propertyId: string): Promise~void~
        +removeProperty(portfolioId: string, propertyId: string): Promise~void~
        +calculateMetrics(portfolioId: string): Promise~PortfolioMetrics~
    }

    class MarketService {
        -apiManager: RentCastAPIManager
        +getMarketOverview(zipCode: string): Promise~MarketData~
        +getZipCodePerformance(zipCodes: Array~string~): Promise~Array~MarketData~~
        +getNeighborhoodAnalysis(zipCode: string): Promise~NeighborhoodData~
    }

    class CalculatorService {
        +calculateTraditionalMetrics(property: Property): BasicMetrics
        +calculateRentToOwnMetrics(property: Property): RentToOwnMetrics
        +compareProperties(properties: Array~Property~): ComparisonResult
        +runScenarioAnalysis(property: Property, scenarios: Array~Scenario~): ScenarioResult
    }

    PropertyService --> RentCastAPIManager
    PropertyService --> InvestmentAnalyzer
    PortfolioService --> Portfolio
    PortfolioService --> PortfolioMetrics
    MarketService --> RentCastAPIManager
    CalculatorService --> BasicMetrics
    CalculatorService --> RentToOwnMetrics
```

## Data Processing (Simplified)

```mermaid
classDiagram
    class DataProcessor {
        +processPropertyData(rawData: any): Property
        +processMarketData(rawData: any): MarketData
        +calculateDerivedMetrics(property: Property): void
        +updatePropertyTimeSeries(propertyId: string, data: any): Promise~void~
    }

    class ChangeDetector {
        +hasSignificantChange(oldData: any, newData: any): boolean
        +getChangedFields(oldData: any, newData: any): Array~string~
        +calculateChangePercentage(oldValue: number, newValue: number): number
    }

    class APICallLog {
        +id: string
        +endpoint: string
        +propertyId: string
        +timestamp: Date
        +result: string
        +responseTime: number
    }

    DataProcessor --> ChangeDetector
    DataProcessor --> APICallLog
```

## Frontend Components (MVP Structure)

```mermaid
classDiagram
    class AuthService {
        +signInWithGoogle(): Promise~User~
        +signOut(): Promise~void~
        +getCurrentUser(): User
    }

    class PropertySearchComponent {
        -propertyService: PropertyService
        +searchProperties(filters: SearchFilters): Promise~Array~Property~~
        +applyFilters(filters: SearchFilters): void
        +sortResults(sortBy: string): void
    }

    class PropertyDetailsComponent {
        -propertyService: PropertyService
        -calculatorService: CalculatorService
        +loadPropertyData(propertyId: string): Promise~void~
        +calculateMetrics(): Promise~void~
        +addToPortfolio(): Promise~void~
    }

    class DashboardComponent {
        -portfolioService: PortfolioService
        -marketService: MarketService
        +loadPortfolioSummary(): Promise~void~
        +loadMarketPulse(): Promise~void~
        +refreshData(): Promise~void~
    }

    class PortfolioComponent {
        -portfolioService: PortfolioService
        +loadPortfolioProperties(): Promise~void~
        +calculatePerformanceMetrics(): Promise~void~
        +removeProperty(propertyId: string): Promise~void~
    }

    class MarketAnalysisComponent {
        -marketService: MarketService
        +loadMarketOverview(): Promise~void~
        +loadZipCodeMatrix(): Promise~void~
        +loadNeighborhoodData(zipCode: string): Promise~void~
    }

    class CalculatorComponent {
        -calculatorService: CalculatorService
        +calculateTraditionalMetrics(inputs: any): BasicMetrics
        +calculateRentToOwnMetrics(inputs: any): RentToOwnMetrics
        +compareProperties(propertyIds: Array~string~): ComparisonResult
    }

    PropertySearchComponent --> PropertyService
    PropertyDetailsComponent --> PropertyService
    PropertyDetailsComponent --> CalculatorService
    DashboardComponent --> PortfolioService
    DashboardComponent --> MarketService
    PortfolioComponent --> PortfolioService
    MarketAnalysisComponent --> MarketService
    CalculatorComponent --> CalculatorService
```

This MVP class diagram focuses on the essential functionality needed for your initial release:

**Removed for MVP:**
- Complex notification systems
- Advanced analytics and reporting
- Watchlist management
- Time-series change tracking (simplified)
- User behavior analytics
- Advanced alert systems
- Multi-portfolio management
- Team collaboration features

**Kept for MVP:**
- Core property search and analysis
- Basic portfolio management
- Investment calculators
- Market data integration
- Google authentication
- Essential RentCast API integration
- Basic rent-to-own metrics calculation
- Simple change detection

This streamlined architecture will allow you to launch quickly while maintaining the ability to add more sophisticated features as your user base grows.