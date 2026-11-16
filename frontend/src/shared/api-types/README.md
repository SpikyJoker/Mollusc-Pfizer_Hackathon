# API Types - Shared TypeScript Definitions

This directory contains automatically generated TypeScript interfaces that correspond to the Pydantic models defined in the backend. 

## Purpose

The purpose of this system is to ensure type consistency between the frontend and backend. By automatically generating TypeScript interfaces from Pydantic models, we ensure that:

1. API requests and responses are properly typed
2. Changes in backend models are reflected in the frontend
3. Type errors are caught during compilation rather than at runtime

## How It Works

1. Backend Pydantic models are defined in `backend/models.py` and `backend/schema.py`
2. The `pydantic_to_typescript.py` script extracts these models and converts them to TypeScript interfaces
3. The generated TypeScript interfaces are saved in this directory
4. Frontend code imports these interfaces for type safety

## Usage

### For Frontend Developers

Import the types from this directory when working with API data:

```typescript
// Example usage in a component or service
import { UserResponse, AccountData } from '@/shared/api-types';

// Typed API call
async function fetchUserAccount(userId: string): Promise<AccountData> {
  const response = await axios.get<AccountData>(`/api/accounts/${userId}`);
  return response.data;
}
```

### Regenerating Types

TypeScript interfaces are automatically regenerated during the build process, but you can manually regenerate them by running:

```bash
npm run sync-types
```

## Important Notes

- **DO NOT EDIT** the generated files directly. Any changes will be overwritten the next time types are synchronized.
- If you need to extend or modify a type, create a new interface that extends the generated one.
- When adding new Pydantic models to the backend, they will automatically appear here after running `npm run sync-types`.

## Custom Type Extensions

If you need to extend the generated types, create custom interfaces in your own files:

```typescript
// Example of extending a generated type
import { UserResponse } from '@/shared/api-types';

export interface EnhancedUser extends UserResponse {
  fullName: string; // Custom property
}
```