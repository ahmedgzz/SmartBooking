using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SmartBooking.API.Services;

public class ContentModerationResult
{
    public bool IsFlagged { get; set; }
    public string Reason { get; set; } = "";
    public string DetectedPattern { get; set; } = "";
}

public class ContentModerationService
{
    // Common abusive terms, profanities, and Tunisian transliterations
    private static readonly string[] BadPhrases = new[]
    {
        // English
        "fuck you", "fuck off", "shut up", "son of a bitch", "piece of shit", "bull shit", "eat shit", "go to hell",
        // French
        "fils de pute", "ta gueule", "ferme ta gueule", "ferme la", "va te faire", "nul a chier", "trou du cul",
        "pauvre con", "sale con", "sale pute", "sale salope", "escroc", "voleur", "arnaqueur", "bandi",
        // Tunisian / Derja
        "klem zeyed", "klem zayed", "klem zeyid", "saben", "sebb", "seban",
        "klem chare3", "klem chera3", "nik omok", "nik ommok", "nik mok", "ya kalb", "ya hmar", "ya 7mar",
        "rabek", "robbek", "din rabek"
    };

    private static readonly string[] BadWords = new[]
    {
        // English profanities & insults
        "fuck", "fucking", "fucked", "fucker", "fuckers", "fucks", "fck", "fk",
        "shit", "shitty", "bullshit", "bitch", "bitches", "bitchy", "asshole", "assholes",
        "bastard", "bastards", "cunt", "cunts", "dick", "dicks", "pussy", "pussies",
        "slut", "sluts", "whore", "whores", "faggot", "nigger", "scam", "scammer", "fraud",

        // French profanities & insults
        "pute", "putes", "putain", "salope", "salopes", "salopard", "salopards",
        "connard", "connards", "conne", "connes", "connasse", "connasses",
        "batard", "batards", "bâtard", "bâtards",
        "merde", "merdes", "merdeux", "merdique", "chier", "chiant", "chiante",
        "encule", "enculer", "enculee", "enculés", "enculé", "salaud", "salauds",
        "idiot", "idiots", "idiote", "cretin", "crétin", "crétins", "abruti", "abrutis", "abrutie",
        "fdp", "ntm", "nique", "niquer", "niquez", "degueulasse", "dégueulasse",
        "tare", "taré", "tares", "tarés", "debile", "débile", "debiles", "foutre", "bordel",

        // Tunisian / Arabic transliterations
        "khra", "khraa", "khara", "5ra", "5raa",
        "zeb", "zebb", "zib", "zibb",
        "asba", "3asba", "3asbaa", "asbaa",
        "nayek", "nayyek", "mnayek", "mnehyek", "nik", "nikomk", "nikommok", "nikomik",
        "miboun", "meboun", "mayboun",
        "9a7ba", "qa7ba", "ka7ba", "kahba", "gahba",
        "mankouh", "mankou7", "mankouha",
        "kalb", "kalba", "kelb", "kelba",
        "khanzir", "5anzir",
        "tahhan", "ta77an", "ta7an", "9awad", "gawad", "kawad",
        "mnejis", "mnajas"
    };

    public ContentModerationResult Moderate(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return new ContentModerationResult { IsFlagged = false };
        }

        var normalized = NormalizeText(text);

        // 1. Check Bad Phrases
        foreach (var phrase in BadPhrases)
        {
            var normalizedPhrase = NormalizeText(phrase);
            if (!string.IsNullOrWhiteSpace(normalizedPhrase) && normalized.Contains(normalizedPhrase))
            {
                return new ContentModerationResult
                {
                    IsFlagged = true,
                    Reason = $"Contenu offensant détecté (expression inappropriée : \"{phrase}\")",
                    DetectedPattern = phrase
                };
            }
        }

        // 2. Check individual Bad Words with token & fuzzy matching
        var rawWords = Regex.Split(text.Trim().ToLowerInvariant(), @"\s+");
        var normalizedWords = Regex.Split(normalized, @"\s+");
        var allTokens = rawWords.Concat(normalizedWords).Distinct();

        foreach (var word in allTokens)
        {
            var cleanWord = Regex.Replace(word, @"[^a-z0-9]", "");
            if (cleanWord.Length < 2) continue;

            // Direct match
            foreach (var bad in BadWords)
            {
                var cleanBad = Regex.Replace(NormalizeText(bad), @"[^a-z0-9]", "");
                if (string.IsNullOrEmpty(cleanBad)) continue;

                if (cleanWord == cleanBad || (cleanBad.Length >= 3 && cleanWord.Contains(cleanBad)))
                {
                    return new ContentModerationResult
                    {
                        IsFlagged = true,
                        Reason = $"Langage offensant ou inapproprié détecté : \"{bad}\"",
                        DetectedPattern = bad
                    };
                }
            }

            // Collapsed repeated characters match (e.g., "fuuuuck" -> "fuck", "zzzeeebbb" -> "zeb")
            var collapsed = CollapseRepeatedChars(cleanWord);
            foreach (var bad in BadWords)
            {
                var cleanBad = Regex.Replace(NormalizeText(bad), @"[^a-z0-9]", "");
                var collapsedBad = CollapseRepeatedChars(cleanBad);
                if (string.IsNullOrEmpty(collapsedBad)) continue;

                if (collapsed == collapsedBad || (collapsedBad.Length >= 3 && collapsed.Contains(collapsedBad)))
                {
                    return new ContentModerationResult
                    {
                        IsFlagged = true,
                        Reason = $"Langage offensant détecté (variante : \"{bad}\")",
                        DetectedPattern = bad
                    };
                }
            }
        }

        return new ContentModerationResult { IsFlagged = false };
    }

    public static string NormalizeText(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return "";

        var text = input.Trim().ToLowerInvariant();

        // Leet-speak / number-to-letter transliterations
        text = text.Replace('3', 'a') // 3 often stands for ayn / a
                   .Replace('7', 'h') // 7 stands for ha
                   .Replace('5', 'k') // 5 stands for kha
                   .Replace('9', 'q') // 9 stands for qaf
                   .Replace('0', 'o')
                   .Replace('1', 'i')
                   .Replace('$', 's')
                   .Replace('@', 'a');

        // Remove diacritics / accents
        var normalizedString = text.Normalize(NormalizationForm.FormD);
        var stringBuilder = new StringBuilder();

        foreach (var c in normalizedString)
        {
            var unicodeCategory = CharUnicodeInfo.GetUnicodeCategory(c);
            if (unicodeCategory != UnicodeCategory.NonSpacingMark)
            {
                stringBuilder.Append(c);
            }
        }

        var clean = stringBuilder.ToString().Normalize(NormalizationForm.FormC);

        // Normalize multiple spaces and non-alphanumeric punctuation
        clean = Regex.Replace(clean, @"[^\w\s]", " ");
        clean = Regex.Replace(clean, @"\s+", " ").Trim();

        return clean;
    }

    private static string CollapseRepeatedChars(string word)
    {
        if (string.IsNullOrEmpty(word)) return "";
        var sb = new StringBuilder();
        char prev = '\0';
        foreach (var c in word)
        {
            if (c != prev)
            {
                sb.Append(c);
                prev = c;
            }
        }
        return sb.ToString();
    }
}
