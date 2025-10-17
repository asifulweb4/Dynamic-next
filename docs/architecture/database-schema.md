
## Firestore Collections

- `firestore.rules` for security rules

### Core Collections

| Collection | Purpose | Key Fields |
|------------|---------|------------|
| `properties` | User portfolio properties | `ownerId`, `status`, `financialData` |
| `market_data` | Cached market analysis | `zipCode`, `lastUpdated`, `rentToOwnSuitability` |
| `property_cache` | RentCast API response cache | `data`, `timestamp` |
| `investment_metrics` | Calculated investment analysis | `propertyId`, `calculatedAt` |

### Logging Collections

| Collection | Purpose | Key Fields |
|------------|---------|------------|
| `api_calls` | API usage tracking | `userId`, `endpoint`, `responseTime`, `success` |
| `property_changes` | Property data change history | `propertyId`, `field`, `oldValue`, `newValue` |
| `market_update_logs` | Scheduled update results | `successCount`, `errorCount`, `timestamp` |
| `neighborhood_analysis` | Cached neighborhood data | `zipCode`, `demographics`, `competitionAssessment` |
