# Stage 1: Build Angular application
FROM node:26-bookworm-slim AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .

RUN npm run build -- --configuration production

# Stage 2: NGINX production server
FROM nginx:stable-alpine

COPY nginx/default.conf /etc/nginx/conf.d/default.conf

# Copy Angular build files
COPY --from=build /app/dist/event-management/browser/ /usr/share/nginx/html/

# Angular CSR entry page
COPY --from=build /app/dist/event-management/browser/index.csr.html /usr/share/nginx/html/index.html

EXPOSE 80 443

