# Web del servidor de pruebas: compila el front y lo sirve con Caddy (Caddyfile).
# Se levanta con el docker-compose del backend (despliegue/DESPLIEGUE.md).
FROM node:22-alpine AS compilar
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=compilar /app/dist /srv
