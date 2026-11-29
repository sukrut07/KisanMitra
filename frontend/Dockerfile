FROM node:24-alpine
WORKDIR /srv
COPY package*.json ./
RUN npm ci
COPY . .
ARG API_ORIGIN=http://backend:8000
ENV API_ORIGIN=$API_ORIGIN
RUN npm run build
CMD ["npm","run","start","--","--hostname","0.0.0.0"]
