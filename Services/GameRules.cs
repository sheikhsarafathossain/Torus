using System.Security.Cryptography;
using Torus.Models;

namespace Torus.Services;

public static class GameRules
{
    public static readonly string[] DefaultMoves = ["Rock", "Paper", "Scissors"];

    private static readonly string[] NiceMovePool =
    [
        "Osiris", "Fire", "Borg", "Valkyrie", "Phoenix", "Kraken", "Nova", "Obsidian",
        "Zephyr", "Chronos", "Hydra", "Aegis", "Titan", "Echo", "Orion", "Vortex",
        "Cobalt", "Siren", "Phantom", "Pulse", "Mythos", "Atlas", "Nebula", "Solaris",
        "Kestrel", "Warden", "Cipher", "Ember", "Glacier", "Quasar", "Rune", "Specter",
        "Talisman", "Zenith", "Banshee", "Bastion", "Gargoyle", "Helios", "Mirage", "Onyx",
        "Paladin", "Rift", "Shogun", "Thorn", "Umbra", "Yggdrasil", "Tempest", "Draco",
        "Griffin", "Aether", "Basilisk", "Catalyst", "Eclipse", "Falcon", "Golem", "Harpy",
        "Icarus", "Jester", "Karma", "Leviathan", "Mantis", "Nautilus", "Oracle", "Prism",
        "Raven", "Sphinx", "Trident", "Viper", "Wraith", "Astral", "Bolt", "Comet",
        "Dagger", "Frost", "Gaia", "Hammer", "Iron", "Lotus", "Meteor", "Nomad",
        "Omen", "Pyre", "Quartz", "Relic", "Saber", "Thunder", "Vector", "Wolf"
    ];

    public static (bool IsValid, string[] Normalized, string? Error) ValidateAndNormalize(string[]? moves)
    {
        if (moves is null || moves.Length == 0)
        {
            return (true, DefaultMoves, null);
        }

        if (moves.Length < 3)
        {
            return (false, [], "You need at least 3 moves.");
        }

        if (moves.Length % 2 == 0)
        {
            return (false, [], $"Move count must be an odd number greater than or equal to 3 (got {moves.Length}).");
        }

        if (moves.Length > 99)
        {
            return (false, [], "Please keep the number of moves at 99 or fewer.");
        }

        var normalized = new string[moves.Length];
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        for (var i = 0; i < moves.Length; i++)
        {
            var cleaned = (moves[i] ?? string.Empty).Trim();
            if (cleaned.Length == 0)
            {
                return (false, [], $"Move #{i + 1} cannot be empty.");
            }

            if (cleaned.Length > 32)
            {
                return (false, [], $"Move \"{cleaned[..16]}...\" is too long (max 32 characters).");
            }

            if (!seen.Add(cleaned))
            {
                return (false, [], $"Duplicate move name detected: \"{cleaned}\". Every move must have a unique title.");
            }

            normalized[i] = cleaned;
        }

        return (true, normalized, null);
    }

    public static int FindMoveIndex(string[] moves, string candidate)
    {
        var trimmed = (candidate ?? string.Empty).Trim();
        for (var i = 0; i < moves.Length; i++)
        {
            if (string.Equals(moves[i], trimmed, StringComparison.OrdinalIgnoreCase))
            {
                return i;
            }
        }

        return -1;
    }

    /// <summary>
    /// Evaluates a single round using cyclic nontransitive dominance:
    /// For odd n = moves.Length and h = (n - 1) / 2:
    /// - Move i BEATS the h moves directly BEFORE it (wrapping around).
    /// - Move i LOSES to the h moves directly AFTER it (wrapping around).
    /// For [Rock, Paper, Scissors]: Paper beats Rock, Scissors beats Paper, Rock beats Scissors.
    /// </summary>
    public static (string Result, string Reason, int Distance) Evaluate(string[] moves, int playerIndex, int computerIndex)
    {
        var n = moves.Length;
        var half = (n - 1) / 2;
        var playerMove = moves[playerIndex];
        var computerMove = moves[computerIndex];

        if (playerIndex == computerIndex)
        {
            return ("draw", $"Both chose {playerMove} — it's a tie!", 0);
        }

        var behindDistance = (playerIndex - computerIndex + n) % n;
        if (behindDistance >= 1 && behindDistance <= half)
        {
            return ("win", $"{playerMove} beats {computerMove} (step {behindDistance} of {half} behind in order).", behindDistance);
        }

        var aheadDistance = (computerIndex - playerIndex + n) % n;
        return ("lose", $"{computerMove} beats {playerMove} (step {aheadDistance} of {half} ahead in order).", aheadDistance);
    }

    public static string[] GetBeats(string[] moves, int index)
    {
        var n = moves.Length;
        var half = (n - 1) / 2;
        var beats = new string[half];
        for (var step = 1; step <= half; step++)
        {
            beats[step - 1] = moves[(index - step + n) % n];
        }
        return beats;
    }

    public static string[] GetLosesTo(string[] moves, int index)
    {
        var n = moves.Length;
        var half = (n - 1) / 2;
        var losesTo = new string[half];
        for (var step = 1; step <= half; step++)
        {
            losesTo[step - 1] = moves[(index + step) % n];
        }
        return losesTo;
    }

    public static RulesSummaryResponse BuildRulesSummary(string[] moves)
    {
        var n = moves.Length;
        var half = (n - 1) / 2;
        var matchups = new MoveMatchup[n];

        for (var i = 0; i < n; i++)
        {
            matchups[i] = new MoveMatchup(
                moves[i],
                i,
                GetBeats(moves, i),
                GetLosesTo(moves, i)
            );
        }

        var explanation =
            $"With {n} ordered moves, each move beats the {half} move{(half == 1 ? "" : "s")} immediately before it (wrapping around) " +
            $"and loses to the {half} move{(half == 1 ? "" : "s")} immediately after it.";

        return new RulesSummaryResponse(n, half, explanation, matchups);
    }

    public static string[] GenerateNiceNames(int count, IEnumerable<string>? exclude = null)
    {
        var clamped = Math.Clamp(count, 1, 50);
        var used = new HashSet<string>(
            (exclude ?? []).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()),
            StringComparer.OrdinalIgnoreCase
        );

        var candidates = NiceMovePool
            .Where(name => !used.Contains(name))
            .ToList();

        for (var i = candidates.Count - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (candidates[i], candidates[j]) = (candidates[j], candidates[i]);
        }

        var result = new List<string>(clamped);
        foreach (var name in candidates)
        {
            if (result.Count >= clamped)
            {
                break;
            }
            result.Add(name);
            used.Add(name);
        }

        string[] prefixes = ["Solar", "Lunar", "Cyber", "Elder", "Storm", "Void", "Jade", "Crimson", "Arcane", "Prime"];
        string[] nouns = ["Fang", "Crest", "Spire", "Guard", "Blade", "Pulse", "Crown", "Spark", "Core", "Wing"];
        var guard = 0;
        while (result.Count < clamped && guard < 500)
        {
            guard++;
            var combo = $"{prefixes[RandomNumberGenerator.GetInt32(prefixes.Length)]} {nouns[RandomNumberGenerator.GetInt32(nouns.Length)]}";
            if (used.Add(combo))
            {
                result.Add(combo);
            }
        }

        return [.. result];
    }
}
