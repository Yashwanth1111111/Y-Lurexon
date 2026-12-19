FROM node:22-alpine AS ui
WORKDIR /ui
COPY Frontend/package*.json ./
RUN npm ci
COPY Frontend/ .
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /api
COPY Backend/backend/ .
COPY --from=ui /ui/dist/ src/main/resources/static/
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=api /api/target/backend-*.jar app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
