using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Torus.Models;

namespace Torus.Services;

public sealed class AiBotService(IHttpClientFactory httpClientFactory, ILogger<AiBotService> logger)
{
    private static string ApiUrl => NormalizeChatCompletionsUrl(Environment.GetEnvironmentVariable("AI_API_URL"));
    private static string ApiKey => (Environment.GetEnvironmentVariable("AI_API_KEY") ?? string.Empty).Trim();
    private static string Model => string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("AI_MODEL"))
        ? "gpt-4o-mini"
        : Environment.GetEnvironmentVariable("AI_MODEL")!.Trim();

    private static int TimeoutSeconds =>
        int.TryParse(Environment.GetEnvironmentVariable("AI_TIMEOUT_SECONDS"), out var t) && t is >= 3 and <= 120
            ? t
            : 20;

    private static bool IsLocalEndpoint(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        (uri.IsLoopback || string.Equals(uri.Host, "host.docker.internal", StringComparison.OrdinalIgnoreCase));

    public AiStatusResponse GetStatus()
    {
        var url = ApiUrl;
        var host = Uri.TryCreate(url, UriKind.Absolute, out var uri) ? uri.Host : "unconfigured";
        var configured = !string.IsNullOrWhiteSpace(ApiKey) || (IsLocalEndpoint(url) && !string.IsNullOrWhiteSpace(url));

        return new AiStatusResponse(
            configured,
            configured ? Model : "Local Solver",
            configured ? "external" : "local-fallback",
            host
        );
    }

    public async Task<AiAskResponse> AskAsync(AiAskRequest request, string[] moves, CancellationToken cancellationToken)
    {
        var question = (request.Question ?? string.Empty).Trim();
        var status = GetStatus();

        if (!status.ExternalConfigured)
        {
            var localAnswer = LocalAiSolver.Answer(question, moves, request.LastRound);
            return new AiAskResponse(
                localAnswer,
                "local-fallback",
                "Local Solver",
                "Set AI_API_KEY in .env to enable live LLM responses."
            );
        }

        try
        {
            var systemPrompt = BuildSystemPrompt(moves, request.LastRound);
            var payload = new
            {
                model = Model,
                temperature = 0.2,
                max_tokens = 450,
                messages = new object[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = question }
                }
            };

            var client = httpClientFactory.CreateClient("AiBot");
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(TimeoutSeconds));

            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, ApiUrl)
            {
                Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
            };

            if (!string.IsNullOrWhiteSpace(ApiKey))
            {
                httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ApiKey);
            }

            var referer = Environment.GetEnvironmentVariable("AI_HTTP_REFERER");
            if (!string.IsNullOrWhiteSpace(referer))
            {
                httpRequest.Headers.TryAddWithoutValidation("HTTP-Referer", referer.Trim());
            }

            var appTitle = Environment.GetEnvironmentVariable("AI_APP_TITLE");
            if (!string.IsNullOrWhiteSpace(appTitle))
            {
                httpRequest.Headers.TryAddWithoutValidation("X-Title", appTitle.Trim());
            }

            using var httpResponse = await client.SendAsync(httpRequest, cts.Token);
            var body = await httpResponse.Content.ReadAsStringAsync(cts.Token);

            if (!httpResponse.IsSuccessStatusCode)
            {
                logger.LogWarning("AI API returned {StatusCode}: {Body}", (int)httpResponse.StatusCode, Truncate(body, 240));
                var fallback = LocalAiSolver.Answer(question, moves, request.LastRound);
                return new AiAskResponse(
                    fallback,
                    "local-fallback",
                    "Local Solver",
                    $"External AI returned HTTP {(int)httpResponse.StatusCode}; answered with Local Solver."
                );
            }

            var extracted = ExtractMessageContent(body);
            if (string.IsNullOrWhiteSpace(extracted))
            {
                var fallback = LocalAiSolver.Answer(question, moves, request.LastRound);
                return new AiAskResponse(
                    fallback,
                    "local-fallback",
                    "Local Solver",
                    "External AI returned an empty response; answered with Local Solver."
                );
            }

            return new AiAskResponse(extracted.Trim(), "ai", Model, null);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            logger.LogWarning(ex, "AI API call failed; using Local Solver fallback.");
            var fallback = LocalAiSolver.Answer(question, moves, request.LastRound);
            return new AiAskResponse(
                fallback,
                "local-fallback",
                "Local Solver",
                "External AI is currently unreachable; answered with Local Solver."
            );
        }
    }

    private static string BuildSystemPrompt(string[] moves, LastRoundContext? lastRound)
    {
        var digest = LocalAiSolver.BuildMatchupDigest(moves);
        var lastRoundBlock = lastRound is null
            ? "No completed round yet."
            : $"Last completed round: Player played '{lastRound.PlayerMove}', Computer played '{lastRound.ComputerMove}', Result: {lastRound.Result.ToUpperInvariant()}.";

        return $"""
            You are the concise, friendly AI Strategy & Rules Coach for a provably fair nontransitive Rock-Paper-Scissors web game.
            Always base your answers strictly on the EXACT current move configuration below:

            {digest}
            {lastRoundBlock}

            Key facts:
            - The computer picks moves uniformly at random using a CSPRNG and commits HMAC-SHA256(Key, ComputerMove) BEFORE the player selects a move.
            - Never claim to know the computer's upcoming hidden move.
            - For any symmetric odd-n cyclic game, the unique Nash equilibrium strategy is uniform random play (1/{moves.Length} probability per move), with expected payoff 0.
            - Answer clearly and concisely using short bullets or bold move names when helpful. Double-check every "beats" / "loses to" claim against the table above.
            """;
    }

    private static string NormalizeChatCompletionsUrl(string? raw)
    {
        var url = string.IsNullOrWhiteSpace(raw) ? "https://api.openai.com/v1/chat/completions" : raw.Trim();
        if (url.EndsWith("/chat/completions", StringComparison.OrdinalIgnoreCase))
        {
            return url;
        }

        return url.TrimEnd('/') + "/chat/completions";
    }

    private static string? ExtractMessageContent(string json)
    {
        using var doc = JsonDocument.Parse(json);
        if (!doc.RootElement.TryGetProperty("choices", out var choices) || choices.GetArrayLength() == 0)
        {
            return null;
        }

        var first = choices[0];
        if (!first.TryGetProperty("message", out var message) || !message.TryGetProperty("content", out var content))
        {
            return null;
        }

        if (content.ValueKind == JsonValueKind.String)
        {
            return content.GetString();
        }

        if (content.ValueKind == JsonValueKind.Array)
        {
            var sb = new StringBuilder();
            foreach (var part in content.EnumerateArray())
            {
                if (part.TryGetProperty("text", out var text) && text.ValueKind == JsonValueKind.String)
                {
                    sb.Append(text.GetString());
                }
            }
            return sb.ToString();
        }

        return null;
    }

    private static string Truncate(string s, int max) =>
        s.Length <= max ? s : s[..max] + "...";
}
