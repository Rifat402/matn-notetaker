# syntax=docker/dockerfile:1.7
# Reads a local Shamela 4 library, mounted read-only at /shamela.

FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
# Runs the unit and integration tests before packaging.
RUN mvn -B package

FROM eclipse-temurin:25-jre AS runtime
RUN groupadd --system reader && useradd --system --gid reader --no-create-home reader
WORKDIR /app
COPY --from=build /src/target/lib lib
COPY --from=build /src/target/library-reader.jar .
USER reader
ENV SHAMELA_DATABASE_DIR=/shamela \
    PORT=8091
EXPOSE 8091
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s \
  CMD ["java", "-cp", "/app/library-reader.jar", "app.matn.shamela.HealthCheck"]
# SQLite JDBC loads a native library.
CMD ["java", "-XX:MaxRAMPercentage=50", "--enable-native-access=ALL-UNNAMED", "-jar", "/app/library-reader.jar"]
