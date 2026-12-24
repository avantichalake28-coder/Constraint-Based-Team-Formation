FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN VITE_API_BASE_URL=/ npm run build

FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /api
COPY backend/pom.xml ./
COPY backend/src/main ./src/main
RUN mvn -B -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre-alpine
RUN apk add --no-cache nginx
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=web /web/dist /srv/web
COPY --from=api /api/target/*.jar /srv/app.jar
ENV SERVER_ADDRESS=127.0.0.1 SERVER_PORT=8081 SPRING_PROFILES_ACTIVE=production \
    SPRINGDOC_API_DOCS_ENABLED=false SPRINGDOC_SWAGGER_UI_ENABLED=false \
    MANAGEMENT_ENDPOINT_HEALTH_SHOW_DETAILS=never
EXPOSE 8080
CMD ["sh","-c","nginx && exec java -XX:MaxRAMPercentage=55 -jar /srv/app.jar"]
