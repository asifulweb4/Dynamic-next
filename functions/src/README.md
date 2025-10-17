# Cloud Functions Structure

This directory contains all Firebase Cloud Functions organized by feature/domain.

## Directory Structure

```
src/
├── index.ts              # Main entry point - exports all functions
├── shared/
│   └── auth.ts          # Shared authentication utilities
├── rentcast/
│   └── index.ts         # RentCast API related functions
└── portfolio/
    └── index.ts         # portfolio CRUD operations
```

## Function Categories

### RentCast Functions (`/rentcast`)
- `getRentCastProperty` - Fetch property data from RentCast API

### portfolio Functions (`/portfolio`)
- `portfolioRouter` - RESTful API router for all portfolio CRUD operations

**API Endpoints:**
- `GET /api/portfolio` - Get all portfolio for a user
- `GET /api/portfolio/{id}` - Get a specific favorite by ID
- `POST /api/portfolio` - Create a new favorite
- `PUT /api/portfolio/{id}` - Update a favorite
- `DELETE /api/portfolio/{id}` - Delete a favorite

### Shared Utilities (`/shared`)
- `verifyAuth` - Verify Firebase authentication
- `handleAuthError` - Handle authentication errors consistently

## Adding New Functions

To add new function categories:

1. Create a new directory under `src/` (e.g., `src/users/`)
2. Create an `index.ts` file in that directory
3. Export your functions from that file
4. Add the export to the main `src/index.ts` file

Example:
```typescript
// src/users/index.ts
export * from './user-management';
export * from './user-preferences';

// src/index.ts
export * from './users';
```

## Authentication

All functions use Firebase Authentication. Include the `Authorization: Bearer <idToken>` header in your requests.

## Error Handling

Functions follow consistent error handling patterns:
- 401: Authentication errors
- 400: Bad request (missing required fields)
- 403: Access denied (user doesn't own the resource)
- 404: Resource not found
- 405: Method not allowed
- 500: Internal server errors 