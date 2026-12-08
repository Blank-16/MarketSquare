FROM maven:3.10.0-eclipse-temurin-27-alpine AS build
WORKDIR /workspace
COPY pom.xml ./
RUN --mount=type=cache,target=/root/.m2 mvn -B dependency:go-offline
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests package

FROM eclipse-temurin:25-jre-alpine
RUN addgroup -S marketplace && adduser -S marketplace -G marketplace
WORKDIR /app
COPY --from=build --chown=marketplace:marketplace /workspace/target/marketplace-backend-*.jar app.jar
USER marketplace
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75 -XX:+UseCompactObjectHeaders -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
