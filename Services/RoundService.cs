using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Torus.Models;

namespace Torus.Services;

public sealed class RoundService
{
    private static readonly TimeSpan RoundTtl = TimeSpan.FromMinutes(30);
    private const int CleanupThreshold = 400;

    private readonly ConcurrentDictionary<string, PendingRound> _rounds = new();

    private sealed record PendingRound(
        string RoundId,
        string[] Moves,
        int ComputerIndex,
        string Key,
        string Hmac,
        DateTimeOffset CreatedAtUtc
    );

    public StartRoundResponse StartRound(string[] moves)
    {
        if (_rounds.Count >= CleanupThreshold)
        {
            PruneExpired();
        }

        var roundId = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var key = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)); 
        var computerIndex = RandomNumberGenerator.GetInt32(moves.Length);
        var computerMove = moves[computerIndex];

        var hmac = ComputeHmacHex(key, computerMove);

        var round = new PendingRound(
            roundId,
            [.. moves],
            computerIndex,
            key,
            hmac,
            DateTimeOffset.UtcNow
        );

        _rounds[roundId] = round;

        return new StartRoundResponse(roundId, hmac, "HMAC-SHA256", moves.Length, round.Moves);
    }

    public (bool Success, PlayRoundResponse? Response, string? Error, int StatusCode) PlayRound(string roundId, string playerMove)
    {
        if (string.IsNullOrWhiteSpace(roundId))
        {
            return (false, null, "Missing round ID. Please start a new round.", 400);
        }

        if (!_rounds.TryRemove(roundId, out var round))
        {
            return (false, null, "This round has already been played or expired. A fresh HMAC commitment has been prepared.", 404);
        }

        if (DateTimeOffset.UtcNow - round.CreatedAtUtc > RoundTtl)
        {
            return (false, null, "This round expired before your move was submitted.", 410);
        }

        var playerIndex = GameRules.FindMoveIndex(round.Moves, playerMove);
        if (playerIndex < 0)
        {
            return (false, null, $"Move \"{playerMove}\" is not part of the committed round configuration.", 400);
        }

        var canonicalPlayerMove = round.Moves[playerIndex];
        var computerMove = round.Moves[round.ComputerIndex];
        var (result, reason, _) = GameRules.Evaluate(round.Moves, playerIndex, round.ComputerIndex);

        var safeMove = computerMove.Replace("'", "'\\''");
        var psMove = computerMove.Replace("'", "''");
        var openSslCmd = $"printf '%s' '{safeMove}' | openssl dgst -sha256 -hmac '{round.Key}'";
        var psCmd = $"$h = [System.Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes('{round.Key}')); [BitConverter]::ToString($h.ComputeHash([Text.Encoding]::UTF8.GetBytes('{psMove}'))).Replace('-','')";

        var response = new PlayRoundResponse(
            round.RoundId,
            canonicalPlayerMove,
            computerMove,
            result,
            reason,
            GameRules.GetBeats(round.Moves, playerIndex),
            GameRules.GetLosesTo(round.Moves, playerIndex),
            round.Hmac,
            round.Key,
            "HMAC-SHA256",
            computerMove,
            openSslCmd,
            psCmd
        );

        return (true, response, null, 200);
    }

    public static string ComputeHmacHex(string key, string message)
    {
        var keyBytes = Encoding.UTF8.GetBytes(key);
        var messageBytes = Encoding.UTF8.GetBytes(message);
        var hash = HMACSHA256.HashData(keyBytes, messageBytes);
        return Convert.ToHexString(hash);
    }

    private void PruneExpired()
    {
        var cutoff = DateTimeOffset.UtcNow - RoundTtl;
        foreach (var kvp in _rounds)
        {
            if (kvp.Value.CreatedAtUtc < cutoff)
            {
                _rounds.TryRemove(kvp.Key, out _);
            }
        }
    }
}
