using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SmartBooking.API.Services;

public class TextSimilarityService
{
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "de", "des", "du", "la", "le", "les", "un", "une", "d", "l", "et", "&",
        "salon", "service", "services", "agence", "agences", "centre", "centres", "espace"
    };

    public (bool IsSimilar, double Score, string? MatchedCategory) CheckSimilarity(
        string newName,
        IEnumerable<string> existingCategories,
        double threshold = 0.80)
    {
        var normNew = NormalizeCategoryName(newName);
        if (string.IsNullOrWhiteSpace(normNew))
            return (false, 0, null);

        double highestScore = 0;
        string? closestMatch = null;

        foreach (var existing in existingCategories)
        {
            var normExisting = NormalizeCategoryName(existing);
            if (string.IsNullOrWhiteSpace(normExisting)) continue;

            // Exact normalized match
            if (normNew == normExisting)
            {
                return (true, 1.0, existing);
            }

            // Keyword core match (without stop words)
            var keywordsNew = GetKeywords(normNew);
            var keywordsExisting = GetKeywords(normExisting);

            if (keywordsNew.SetEquals(keywordsExisting) && keywordsNew.Count > 0)
            {
                return (true, 1.0, existing);
            }

            // If one is subset of another when both have significant keywords
            if (keywordsNew.Count > 0 && keywordsExisting.Count > 0)
            {
                if (keywordsNew.IsSubsetOf(keywordsExisting) || keywordsExisting.IsSubsetOf(keywordsNew))
                {
                    double overlap = (double)keywordsNew.Intersect(keywordsExisting).Count() /
                                     Math.Max(keywordsNew.Count, keywordsExisting.Count);
                    if (overlap >= 0.75)
                    {
                        return (true, overlap, existing);
                    }
                }
            }

            // Levenshtein similarity
            double levSim = ComputeLevenshteinSimilarity(normNew, normExisting);

            // Jaccard token / bigram similarity
            double jaccardSim = ComputeJaccardSimilarity(normNew, normExisting);

            double combinedScore = Math.Max(levSim, jaccardSim);

            if (combinedScore > highestScore)
            {
                highestScore = combinedScore;
                closestMatch = existing;
            }

            if (highestScore >= threshold)
            {
                return (true, highestScore, closestMatch);
            }
        }

        return (highestScore >= threshold, highestScore, highestScore >= threshold ? closestMatch : null);
    }

    public static string NormalizeCategoryName(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return "";

        var text = input.Trim().ToLowerInvariant();

        // Remove diacritics
        var normalizedString = text.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();

        foreach (var c in normalizedString)
        {
            var unicodeCategory = CharUnicodeInfo.GetUnicodeCategory(c);
            if (unicodeCategory != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(c);
            }
        }

        var clean = sb.ToString().Normalize(NormalizationForm.FormC);
        clean = Regex.Replace(clean, @"[^\w\s]", " ");
        clean = Regex.Replace(clean, @"\s+", " ").Trim();

        return clean;
    }

    private static HashSet<string> GetKeywords(string normalizedName)
    {
        var tokens = normalizedName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var keywords = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var t in tokens)
        {
            if (!StopWords.Contains(t) && t.Length > 1)
            {
                // Simple stemming for plurals (e.g. voitures -> voiture)
                var stem = t.EndsWith("s") && t.Length > 3 ? t[..^1] : t;
                keywords.Add(stem);
            }
        }

        return keywords;
    }

    private static double ComputeLevenshteinSimilarity(string s1, string s2)
    {
        if (string.IsNullOrEmpty(s1)) return string.IsNullOrEmpty(s2) ? 1.0 : 0.0;
        if (string.IsNullOrEmpty(s2)) return 0.0;

        int n = s1.Length;
        int m = s2.Length;
        var d = new int[n + 1, m + 1];

        for (int i = 0; i <= n; i++) d[i, 0] = i;
        for (int j = 0; j <= m; j++) d[0, j] = j;

        for (int i = 1; i <= n; i++)
        {
            for (int j = 1; j <= m; j++)
            {
                int cost = (s2[j - 1] == s1[i - 1]) ? 0 : 1;
                d[i, j] = Math.Min(
                    Math.Min(d[i - 1, j] + 1, d[i, j - 1] + 1),
                    d[i - 1, j - 1] + cost);
            }
        }

        int maxLen = Math.Max(n, m);
        int distance = d[n, m];
        return 1.0 - ((double)distance / maxLen);
    }

    private static double ComputeJaccardSimilarity(string s1, string s2)
    {
        var set1 = GetNgrams(s1, 2);
        var set2 = GetNgrams(s2, 2);

        if (set1.Count == 0 && set2.Count == 0) return 1.0;
        if (set1.Count == 0 || set2.Count == 0) return 0.0;

        int intersection = set1.Intersect(set2).Count();
        int union = set1.Union(set2).Count();

        return (double)intersection / union;
    }

    private static HashSet<string> GetNgrams(string str, int n)
    {
        var ngrams = new HashSet<string>();
        for (int i = 0; i <= str.Length - n; i++)
        {
            ngrams.Add(str.Substring(i, n));
        }
        return ngrams;
    }
}
