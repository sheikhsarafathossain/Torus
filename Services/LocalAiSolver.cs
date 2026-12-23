using System.Text;
using System.Text.RegularExpressions;
using Torus.Models;

namespace Torus.Services;

public static partial class LocalAiSolver
{
    public static string Answer(string question, string[] moves, LastRoundContext? lastRound)
    {
        var q = (question ?? string.Empty).Trim();
        var lower = q.ToLowerInvariant();
        var n = moves.Length;
        var half = (n - 1) / 2;

        if (lower.Length == 0)
        {
            return "Ask me anything about the current move order, matchups, optimal strategy, or how HMAC fairness verification works!";
        }

        if (StrategyRegex().IsMatch(lower))
        {
            return
                $"With {n} symmetric cyclic moves, there is **no single winning move** — every move beats exactly {half} move{(half == 1 ? "" : "s")} and loses to {half}.\n\n" +
                $"• **Optimal Strategy (Nash Equilibrium):** Play uniformly at random, picking each move with probability **1/{n} (~{Math.Round(100.0 / n, 1)}%)**. Against the computer (which uses a CSPRNG), your expected outcome is balanced: **{half}/{n} win**, **{half}/{n} lose**, **1/{n} draw**.\n" +
                $"• **Why:** Any predictable bias allows an opponent to counter you by shifting {half} step{(half == 1 ? "" : "s")} ahead in the move ring.";
        }

        if (HmacRegex().IsMatch(lower))
        {
            return
                "The computer proves fairness using **HMAC-SHA256 commit-and-reveal**:\n\n" +
                "1. **Before you click**, the server picks its move with a cryptographic RNG, generates a random 256-bit secret `Key`, and sends you only `HMAC-SHA256(Key, ComputerMove)`.\n" +
                "2. **You choose** your move while that hash is locked on screen.\n" +
                "3. **After you play**, the server reveals `ComputerMove` and `Key`.\n" +
                "4. Your browser recomputes `HMAC-SHA256(Key, ComputerMove)` locally via Web Crypto. Because changing the move changes the hash unpredictably, the computer couldn't swap its choice after seeing yours.";
        }

        if (RulesRegex().IsMatch(lower))
        {
            var sample = GameRules.BuildRulesSummary(moves);
            var preview = string.Join("\n", sample.Matchups.Take(Math.Min(7, n)).Select(m =>
                $"• **{m.Move}** beats {FormatList(m.Beats)} — loses to {FormatList(m.LosesTo)}"));
            var extra = n > 7 ? $"\n• …and {n - 7} more moves following the same cyclic rule." : "";

            return
                $"{sample.RuleExplanation}\n\n" +
                $"Current order: **{string.Join(" → ", moves)}** (cycles back to **{moves[0]}**).\n\n" +
                $"{preview}{extra}\n\n" +
                $"Because wins wrap around in a cycle (A beats B, B beats C, but C beats A), the dominance relation is **nontransitive**.";
        }

        var mentioned = FindMentionedMoves(q, moves);

        if (mentioned.Count >= 2)
        {
            var a = mentioned[0];
            var b = mentioned[1];
            var (result, reason, _) = GameRules.Evaluate(moves, a.Index, b.Index);

            var verdict = result switch
            {
                "win" => $"**Yes — {a.Name} beats {b.Name}!**",
                "lose" => $"**No — {b.Name} beats {a.Name}.**",
                _ => $"It's a **draw** ({a.Name} vs {b.Name})."
            };

            return $"{verdict}\n\n{reason}\n\nIn the current {n}-move cycle, each move defeats the {half} move{(half == 1 ? "" : "s")} immediately before it.";
        }

        if (mentioned.Count == 1)
        {
            var target = mentioned[0];
            var beats = GameRules.GetBeats(moves, target.Index);
            var losesTo = GameRules.GetLosesTo(moves, target.Index);

            var asksCounter = CounterRegex().IsMatch(lower);
            var asksOffense = OffenseRegex().IsMatch(lower) && !asksCounter;

            if (asksCounter)
            {
                return
                    $"To **win against {target.Name}**, play {FormatList(losesTo)}.\n\n" +
                    $"• **{target.Name} loses to:** {FormatList(losesTo)}\n" +
                    $"• **{target.Name} beats:** {FormatList(beats)}";
            }

            if (asksOffense)
            {
                return
                    $"**{target.Name}** beats {FormatList(beats)}.\n\n" +
                    $"• **{target.Name} loses to:** {FormatList(losesTo)}";
            }

            return
                $"Here is the full matchup for **{target.Name}** (position #{target.Index + 1} of {n}):\n\n" +
                $"• **Beats:** {FormatList(beats)}\n" +
                $"• **Loses to:** {FormatList(losesTo)}\n" +
                $"• **Draws against:** {target.Name}";
        }

        if (lastRound is not null && LastRoundRegex().IsMatch(lower))
        {
            return
                $"In your last round, you played **{lastRound.PlayerMove}** vs the computer's **{lastRound.ComputerMove}** — result: **{lastRound.Result.ToUpperInvariant()}**." +
                (string.IsNullOrWhiteSpace(lastRound.Hmac) ? "" : $"\n\nCommitted HMAC: `{lastRound.Hmac[..Math.Min(16, lastRound.Hmac.Length)]}…` — click **Verify** on the arena card to check the full proof.");
        }
        if (asksAboutUnknownMove(lower))
        {
            return
                $"I couldn't find that move in the current setup. Your active {n} moves are:\n\n" +
                $"**{string.Join(", ", moves)}**\n\n" +
                "Open **Settings** to add, rename, or drag-reorder moves, then ask me again!";
        }

        var first = moves[0];
        var second = moves[1];
        return
            $"I'm currently tracking **{n} moves**: {string.Join(", ", moves)}.\n\n" +
            $"Try asking:\n" +
            $"• \"What move wins against {first}?\"\n" +
            $"• \"Does {second} beat {first}?\"\n" +
            $"• \"What is the best possible strategy?\"\n" +
            $"• \"How does HMAC verify fairness?\"";
    }

    public static string BuildMatchupDigest(string[] moves)
    {
        var sb = new StringBuilder();
        var summary = GameRules.BuildRulesSummary(moves);
        sb.AppendLine($"Moves ({summary.MoveCount} total, ordered 0..{summary.MoveCount - 1}): {string.Join(", ", moves)}");
        sb.AppendLine($"Rule: {summary.RuleExplanation}");
        sb.AppendLine("Complete matchup table:");
        foreach (var m in summary.Matchups)
        {
            sb.AppendLine($"- [{m.Index}] {m.Move} BEATS: {string.Join(", ", m.Beats)} | LOSES TO: {string.Join(", ", m.LosesTo)}");
        }
        return sb.ToString();
    }

    private static List<(string Name, int Index, int Position)> FindMentionedMoves(string question, string[] moves)
    {
        var found = new List<(string Name, int Index, int Position)>();
        for (var i = 0; i < moves.Length; i++)
        {
            var move = moves[i];
            var pattern = $@"(?<![\p{{L}}\p{{N}}]){Regex.Escape(move)}(?![\p{{L}}\p{{N}}])";
            var match = Regex.Match(question, pattern, RegexOptions.IgnoreCase);
            if (match.Success)
            {
                found.Add((move, i, match.Index));
            }
        }

        found.Sort((a, b) => a.Position.CompareTo(b.Position));
        return found;
    }

    private static string FormatList(string[] items)
    {
        if (items.Length == 0) return "none";
        if (items.Length == 1) return $"**{items[0]}**";
        if (items.Length == 2) return $"**{items[0]}** and **{items[1]}**";
        return string.Join(", ", items[..^1].Select(x => $"**{x}**")) + $", and **{items[^1]}**";
    }

    private static bool asksAboutUnknownMove(string lower) =>
        lower.Contains("beat") || lower.Contains("win against") || lower.Contains("lose to") || lower.Contains("counter");

    [GeneratedRegex(@"\b(strateg\w*|best\s+move|optimal|nash|how\s+to\s+win|bets\s+possible|chance|probabilit\w*|odds|random)\b", RegexOptions.IgnoreCase)]
    private static partial Regex StrategyRegex();

    [GeneratedRegex(@"\b(hmac|fair\w*|cheat\w*|rigg\w*|verify|verif\w*|proof|hash|sha|secret|key|trust)\b", RegexOptions.IgnoreCase)]
    private static partial Regex HmacRegex();

    [GeneratedRegex(@"\b(rule\w*|explain|nontransitiv\w*|non-transitiv\w*|cycle|ring|order|table|all\s+matchup\w*|how\s+does\s+this\s+game|how\s+to\s+play)\b", RegexOptions.IgnoreCase)]
    private static partial Regex RulesRegex();

    [GeneratedRegex(@"\b(wins?\s+against|beats?\s+|defeats?\s+|counters?\s+|loses?\s+to|weak\s+to|weakness|stop\s+)\b", RegexOptions.IgnoreCase)]
    private static partial Regex CounterRegex();

    [GeneratedRegex(@"\b(does\s+.+\s+beat|can\s+.+\s+beat|who\s+does|what\s+does|strength\w*|strong\s+against)\b", RegexOptions.IgnoreCase)]
    private static partial Regex OffenseRegex();

    [GeneratedRegex(@"\b(last\s+round|previous\s+round|what\s+happened|my\s+last\s+move)\b", RegexOptions.IgnoreCase)]
    private static partial Regex LastRoundRegex();
}
