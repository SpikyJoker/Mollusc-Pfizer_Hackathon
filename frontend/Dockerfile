# Use an official Node runtime
FROM node:22-slim

# Set the working directory in the container
WORKDIR /app

# Copy package files and install dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --include=optional --maxsockets=10 --fetch-retries=5 --fetch-timeout=180000 \
    && node -e "require('rollup'); require('lightningcss'); require('@tailwindcss/oxide')"

# Copy the rest of the application source code
COPY . .
RUN npm run build

# Expose port 3000
EXPOSE 3000

# Run Vite dev server, binding to all network interfaces on port 3000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]
