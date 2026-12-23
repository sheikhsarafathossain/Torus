# Multi-stage Dockerfile for Torus (ASP.NET Core .NET 10)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Torus.csproj ./
RUN dotnet restore Torus.csproj

COPY . .
RUN dotnet publish Torus.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./

# Default port for container hosts (Render/Railway/Fly inject PORT automatically)
ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080
EXPOSE 8080

# Program.cs binds http://0.0.0.0:$PORT
ENTRYPOINT ["dotnet", "Torus.dll"]
