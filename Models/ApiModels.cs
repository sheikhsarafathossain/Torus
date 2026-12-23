namespace Torus.Models;

public sealed record StartRoundRequest(string[]? Moves);

public sealed record StartRoundResponse(
    string RoundId,
    string Hmac,
    string Algorithm,
    int MoveCount,
    string[] Moves
);

public sealed record PlayRoundRequest(string RoundId, string PlayerMove);

public sealed record PlayRoundResponse(
    string RoundId,
    string PlayerMove,
    string ComputerMove,
    string Result,
    string Reason,
    string[] PlayerBeats,
    string[] PlayerLosesTo,
    string Hmac,
    string Key,
    string Algorithm,
    string Message,
    string OpenSslCommand,
    string PowerShellCommand
);

public sealed record ValidateMovesRequest(string[] Moves);

public sealed record MoveMatchup(string Move, int Index, string[] Beats, string[] LosesTo);

public sealed record RulesSummaryResponse(
    int MoveCount,
    int HalfSpan,
    string RuleExplanation,
    MoveMatchup[] Matchups
);

public sealed record RandomNamesResponse(string[] Names);

public sealed record LastRoundContext(
    string PlayerMove,
    string ComputerMove,
    string Result,
    string? Hmac
);

public sealed record AiAskRequest(
    string Question,
    string[]? Moves,
    LastRoundContext? LastRound
);

public sealed record AiAskResponse(
    string Answer,
    string Source,
    string Model,
    string? Note
);

public sealed record AiStatusResponse(
    bool ExternalConfigured,
    string Model,
    string Mode,
    string EndpointHost
);

public sealed record ErrorResponse(string Error);
