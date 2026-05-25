FROM node:22-alpine AS deps

WORKDIR /app

COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS build

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY nest-cli.json tsconfig*.json ./
COPY prisma.config.ts ./
COPY contracts ./contracts
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package*.json ./
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/contracts ./contracts
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/dist ./dist

# Run as non-root user for security
USER node

EXPOSE 3001

# Seed runs only when SEED_ON_BOOT=true (first-time setup)
CMD ["sh", "-c", \
  "npx prisma db push && \
  if [ \"$SEED_ON_BOOT\" = \"true\" ]; then npm run seed; fi && \
  node dist/src/main.js"]

