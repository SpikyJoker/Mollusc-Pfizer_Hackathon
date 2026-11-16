#!/bin/bash

# This script generates TypeScript interfaces from Pydantic models
# It ensures frontend and backend types stay in sync

# Get the absolute path to the workspace directory
WORKSPACE_DIR="/workspaces/Codespaces-Rolsa-Technologies-Test"
BACKEND_DIR="$WORKSPACE_DIR/backend"
FRONTEND_DIR="$WORKSPACE_DIR/frontend"

# Create the shared types directory if it doesn't exist
SHARED_TYPES_DIR="$FRONTEND_DIR/src/shared/api-types"
mkdir -p $SHARED_TYPES_DIR

# Path to the TypeScript generator script
GENERATOR_SCRIPT="$BACKEND_DIR/utils/pydantic_to_typescript.py"

# Make the generator script executable
chmod +x $GENERATOR_SCRIPT

# Generate TypeScript interfaces from models.py
echo "Generating TypeScript interfaces from models.py..."
python $GENERATOR_SCRIPT "$BACKEND_DIR/models.py" "$SHARED_TYPES_DIR/models.ts"

# Generate TypeScript interfaces from schema.py
echo "Generating TypeScript interfaces from schema.py..."
python $GENERATOR_SCRIPT "$BACKEND_DIR/schema.py" "$SHARED_TYPES_DIR/schema.ts"

# Create an index file to re-export all types
echo "// Re-export all generated types
export * from './models';
export * from './schema';" > "$SHARED_TYPES_DIR/index.ts"

echo "TypeScript interface generation complete!"
echo "Generated types are available at: $SHARED_TYPES_DIR"