using Torus.Models;
using Torus.Services;


EnvLoader.Load(
    Path.Combine(Directory.GetCurrentDirectory(), ".env"),
    Path.Combine(AppContext.BaseDirectory, ".env")
);

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT");
var configuredUrl = Environment.GetEnvironmentVariable("APP_URL");
if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")))
{
    if (!string.IsNullOrWhiteSpace(port))
    {
        builder.WebHost.UseUrls($"http://0.0.0.0:{port.Trim()}");
    }
    else if (!string.IsNullOrWhiteSpace(configuredUrl))
    {
        builder.WebHost.UseUrls(configuredUrl.Trim());
    }
}

builder.Services.AddHttpClient("AiBot");
builder.Services.AddSingleton<RoundService>();
builder.Services.AddSingleton<AiBotService>();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();



app.MapGet("/api/health", () => Results.Ok(new { status = "ok", service = "Torus" }));

app.MapGet("/api/moves/defaults", () => Results.Ok(GameRules.BuildRulesSummary(GameRules.DefaultMoves)));

app.MapGet("/api/moves/random-names", (int? count, string? exclude) =>
{
    var excludeList = string.IsNullOrWhiteSpace(exclude)
        ? []
        : exclude.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    var names = GameRules.GenerateNiceNames(count ?? 2, excludeList);
    return Results.Ok(new RandomNamesResponse(names));
});

app.MapPost("/api/moves/rules", (ValidateMovesRequest request) =>
{
    var (isValid, normalized, error) = GameRules.ValidateAndNormalize(request.Moves);
    if (!isValid)
    {
        return Results.BadRequest(new ErrorResponse(error!));
    }

    return Results.Ok(GameRules.BuildRulesSummary(normalized));
});

app.MapPost("/api/game/start", (StartRoundRequest? request, RoundService roundService) =>
{
    var (isValid, normalized, error) = GameRules.ValidateAndNormalize(request?.Moves);
    if (!isValid)
    {
        return Results.BadRequest(new ErrorResponse(error!));
    }

    var round = roundService.StartRound(normalized);
    return Results.Ok(round);
});

app.MapPost("/api/game/play", (PlayRoundRequest request, RoundService roundService) =>
{
    var (success, response, error, statusCode) = roundService.PlayRound(request.RoundId, request.PlayerMove);
    if (!success)
    {
        return Results.Json(new ErrorResponse(error!), statusCode: statusCode);
    }

    return Results.Ok(response);
});


app.MapGet("/api/ai/status", (AiBotService aiBot) => Results.Ok(aiBot.GetStatus()));

app.MapPost("/api/ai/ask", async (AiAskRequest request, AiBotService aiBot, CancellationToken ct) =>
{
    var (isValid, normalized, error) = GameRules.ValidateAndNormalize(request.Moves);
    if (!isValid)
    {
        return Results.BadRequest(new ErrorResponse(error!));
    }

    if (string.IsNullOrWhiteSpace(request.Question))
    {
        return Results.BadRequest(new ErrorResponse("Please enter a question for the AI Help Bot."));
    }

    var answer = await aiBot.AskAsync(request, normalized, ct);
    return Results.Ok(answer);
});


app.MapFallbackToFile("index.html");

app.Run();
