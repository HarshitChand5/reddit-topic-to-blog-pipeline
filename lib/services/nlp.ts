// ─────────────────────────────────────────────────────────────
// NLP Utilities Module (zero-dependency)
// Provides stemming, synonym expansion, phrase matching, TF-IDF
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// Stopwords
// ─────────────────────────────────────────────────────────────

export const STOPWORDS = new Set([
    'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your',
    'yours', 'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her',
    'hers', 'herself', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs',
    'themselves', 'what', 'which', 'who', 'whom', 'this', 'that', 'these', 'those',
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'having', 'do', 'does', 'did', 'doing', 'a', 'an', 'the', 'and', 'but', 'if',
    'or', 'because', 'as', 'until', 'while', 'of', 'at', 'by', 'for', 'with',
    'about', 'against', 'between', 'through', 'during', 'before', 'after', 'above',
    'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under',
    'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why',
    'how', 'all', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such',
    'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
    'can', 'will', 'just', 'don', 'should', 'now', 'also', 'get', 'got', 'like',
    'really', 'would', 'could', 'one', 'even', 'make', 'made', 'know', 'think',
    'want', 'going', 'use', 'used', 'using', 'way', 'need', 'day', 'much',
    'well', 'back', 'still', 'new', 'first', 'last', 'long', 'great', 'little',
    'right', 'old', 'big', 'high', 'different', 'small', 'large', 'next', 'early',
    'young', 'important', 'come', 'came', 'look', 'people', 'thing', 'things',
    'good', 'give', 'take', 'many', 'try', 'tried', 'say', 'said', 'help',
    'every', 'any', 'tell', 'put', 'keep', 'let', 'begin', 'seem', 'show',
    'hear', 'play', 'run', 'move', 'live', 'believe', 'hold', 'bring', 'happen',
    'must', 'ask', 'write', 'yet', 'saw', 'left', 'around',
    'reddit', 'post', 'anyone', 'someone', 'something', 'nothing', 'everything',
]);

// ─────────────────────────────────────────────────────────────
// Porter Stemmer (simplified, zero-dependency)
// ─────────────────────────────────────────────────────────────

/**
 * Simplified Porter Stemmer for English.
 * Handles the most common suffixes to reduce words to root forms.
 * E.g. "programming" → "program", "keyboards" → "keyboard", "running" → "run"
 */
export function porterStem(word: string): string {
    if (word.length <= 2) return word;

    let w = word.toLowerCase();

    // Step 1a: Plurals
    if (w.endsWith('sses')) w = w.slice(0, -2);
    else if (w.endsWith('ies')) w = w.slice(0, -3) + 'i';
    else if (w.endsWith('ss')) { /* keep */ }
    else if (w.endsWith('s') && w.length > 3 && /[aeiouy]/.test(w.slice(0, -2))) {
        w = w.slice(0, -1);
    }

    // Step 1b: Past tense + gerunds
    const step1b = (stem: string): string => {
        if (stem.endsWith('eed')) {
            const base = stem.slice(0, -3);
            if (countVC(base) > 0) return base + 'ee';
            return stem;
        }
        if (stem.endsWith('ed')) {
            const base = stem.slice(0, -2);
            if (/[aeiouy]/.test(base)) return fixStem(base);
            return stem;
        }
        if (stem.endsWith('ing')) {
            const base = stem.slice(0, -3);
            if (/[aeiouy]/.test(base)) return fixStem(base);
            return stem;
        }
        return stem;
    };
    w = step1b(w);

    // Step 1c: y → i
    if (w.endsWith('y') && w.length > 2 && !isVowel(w, w.length - 2)) {
        w = w.slice(0, -1) + 'i';
    }

    // Step 2: Common derivational suffixes
    const step2Map: Record<string, string> = {
        'ational': 'ate', 'tional': 'tion', 'enci': 'ence', 'anci': 'ance',
        'izer': 'ize', 'abli': 'able', 'alli': 'al', 'entli': 'ent',
        'eli': 'e', 'ousli': 'ous', 'ization': 'ize', 'ation': 'ate',
        'ator': 'ate', 'alism': 'al', 'iveness': 'ive', 'fulness': 'ful',
        'ousness': 'ous', 'aliti': 'al', 'iviti': 'ive', 'biliti': 'ble',
        'logi': 'log',
    };

    for (const [suffix, replacement] of Object.entries(step2Map)) {
        if (w.endsWith(suffix)) {
            const base = w.slice(0, -suffix.length);
            if (countVC(base) > 0) w = base + replacement;
            break;
        }
    }

    // Step 3: More derivational suffixes
    const step3Map: Record<string, string> = {
        'icate': 'ic', 'ative': '', 'alize': 'al', 'iciti': 'ic',
        'ical': 'ic', 'ful': '', 'ness': '',
    };

    for (const [suffix, replacement] of Object.entries(step3Map)) {
        if (w.endsWith(suffix)) {
            const base = w.slice(0, -suffix.length);
            if (countVC(base) > 0) w = base + replacement;
            break;
        }
    }

    // Step 4: Remove known suffixes if stem is long enough
    const step4Suffixes = [
        'al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement',
        'ment', 'ent', 'ion', 'ou', 'ism', 'ate', 'iti', 'ous', 'ive', 'ize',
    ];

    for (const suffix of step4Suffixes) {
        if (w.endsWith(suffix)) {
            const base = w.slice(0, -suffix.length);
            if (countVC(base) > 1) {
                if (suffix === 'ion') {
                    if (base.endsWith('s') || base.endsWith('t')) w = base;
                } else {
                    w = base;
                }
            }
            break;
        }
    }

    // Step 5a: Remove trailing 'e'
    if (w.endsWith('e')) {
        const base = w.slice(0, -1);
        if (countVC(base) > 1) w = base;
        else if (countVC(base) === 1 && !endsWithCVC(base)) w = base;
    }

    // Step 5b: Remove double 'l'
    if (w.endsWith('ll') && countVC(w.slice(0, -1)) > 1) {
        w = w.slice(0, -1);
    }

    return w;
}

function isVowel(word: string, i: number): boolean {
    return 'aeiouy'.includes(word[i]);
}

function countVC(word: string): number {
    let count = 0;
    let isV = false;
    for (let i = 0; i < word.length; i++) {
        if (isVowel(word, i)) {
            isV = true;
        } else if (isV) {
            count++;
            isV = false;
        }
    }
    return count;
}

function endsWithCVC(word: string): boolean {
    const len = word.length;
    if (len < 3) return false;
    return !isVowel(word, len - 1) &&
        isVowel(word, len - 2) &&
        !isVowel(word, len - 3) &&
        !('wxy'.includes(word[len - 1]));
}

function fixStem(stem: string): string {
    if (stem.endsWith('at') || stem.endsWith('bl') || stem.endsWith('iz')) {
        return stem + 'e';
    }
    const last = stem[stem.length - 1];
    const secondLast = stem[stem.length - 2];
    if (last === secondLast && !'lsz'.includes(last) && !isVowel(stem, stem.length - 1)) {
        return stem.slice(0, -1);
    }
    if (countVC(stem) === 1 && endsWithCVC(stem)) {
        return stem + 'e';
    }
    return stem;
}

// ─────────────────────────────────────────────────────────────
// Synonym / Abbreviation Expansion
// ─────────────────────────────────────────────────────────────

/** Bidirectional synonym map. Expands abbreviations and common aliases. */
const SYNONYM_MAP: Record<string, string[]> = {
    // Tech abbreviations
    'ml': ['machine', 'learning'],
    'ai': ['artificial', 'intelligence'],
    'js': ['javascript'],
    'ts': ['typescript'],
    'py': ['python'],
    'dl': ['deep', 'learning'],
    'nlp': ['natural', 'language', 'processing'],
    'css': ['cascading', 'style', 'sheets', 'styling'],
    'html': ['hypertext', 'markup'],
    'api': ['application', 'programming', 'interface'],
    'ui': ['user', 'interface'],
    'ux': ['user', 'experience'],
    'db': ['database'],
    'sql': ['structured', 'query', 'language', 'database'],
    'nosql': ['non-relational', 'database', 'mongodb', 'redis'],
    'devops': ['development', 'operations', 'deployment', 'ci', 'cd'],
    'saas': ['software', 'service'],
    'iot': ['internet', 'things'],
    'vr': ['virtual', 'reality'],
    'ar': ['augmented', 'reality'],
    'os': ['operating', 'system'],
    'gpu': ['graphics', 'processing', 'unit'],
    'cpu': ['central', 'processing', 'unit'],
    'seo': ['search', 'engine', 'optimization'],
    'k8s': ['kubernetes'],
    'aws': ['amazon', 'web', 'services', 'cloud'],
    'gcp': ['google', 'cloud', 'platform'],

    // Common synonyms
    'beginner': ['newbie', 'starter', 'noob', 'beginner', 'newcomer', 'learning'],
    'best': ['top', 'recommended', 'favorite', 'popular'],
    'learn': ['study', 'tutorial', 'course', 'guide', 'learning'],
    'recommend': ['suggest', 'recommendation', 'advice'],
    'programming': ['coding', 'developer', 'development', 'software'],
    'framework': ['library', 'toolkit'],
    'laptop': ['notebook', 'computer', 'pc'],
    'phone': ['smartphone', 'mobile', 'cellphone'],
    'cheap': ['budget', 'affordable', 'inexpensive'],
    'fast': ['quick', 'speed', 'performance', 'efficient'],
    'job': ['career', 'employment', 'hiring', 'work'],
    'salary': ['pay', 'compensation', 'income', 'wage'],
    'freelance': ['freelancing', 'contract', 'gig', 'independent'],
    'remote': ['work-from-home', 'wfh', 'telecommute'],
    'startup': ['start-up', 'entrepreneurship', 'founder'],
    'investment': ['investing', 'stocks', 'portfolio', 'trading'],
    'crypto': ['cryptocurrency', 'bitcoin', 'blockchain'],
    'fitness': ['workout', 'exercise', 'gym', 'training'],
    'diet': ['nutrition', 'eating', 'meal', 'food'],
    'keyboard': ['keeb', 'keycaps', 'switches', 'mechanical'],
    'monitor': ['display', 'screen'],
    'headphones': ['headset', 'earbuds', 'earphones', 'audio'],
    'ergonomic': ['ergonomics', 'comfort', 'posture', 'rsi'],
};

/**
 * Expand a single token using the synonym map.
 * Returns additional tokens (does NOT replace the original).
 */
export function expandSynonyms(token: string): string[] {
    const stemmed = porterStem(token);
    const expansions: string[] = [];

    for (const [key, synonyms] of Object.entries(SYNONYM_MAP)) {
        const stemmedKey = porterStem(key);
        if (stemmed === stemmedKey || token === key) {
            expansions.push(...synonyms);
        }
        // Also check if the token matches one of the synonyms → add the key
        if (synonyms.some(s => porterStem(s) === stemmed || s === token)) {
            expansions.push(key);
        }
    }

    return [...new Set(expansions.filter(e => e !== token))];
}

// ─────────────────────────────────────────────────────────────
// Enhanced Tokenizer
// ─────────────────────────────────────────────────────────────

/**
 * Tokenize text: lowercase, strip punctuation, remove stopwords, stem, dedupe.
 * Preserves hyphenated technical terms (e.g. "saas-based", "no-code").
 */
export function tokenize(text: string): string[] {
    const raw = text
        .toLowerCase()
        .replace(/[^\w\s-]/g, ' ')
        .split(/[\s,]+/)
        .filter(t => t.length > 1 && !STOPWORDS.has(t));

    const stemmed = raw.map(t => porterStem(t));
    return [...new Set(stemmed)];
}

/**
 * Tokenize with synonym expansion for keyword queries.
 * Returns a richer token set that captures abbreviations and aliases.
 */
export function tokenizeWithSynonyms(text: string): string[] {
    const raw = text
        .toLowerCase()
        .replace(/[^\w\s-]/g, ' ')
        .split(/[\s,]+/)
        .filter(t => t.length > 1 && !STOPWORDS.has(t));

    const allTokens: string[] = [];
    for (const t of raw) {
        allTokens.push(porterStem(t));
        // Add synonym expansions (stemmed)
        const synonyms = expandSynonyms(t);
        for (const syn of synonyms) {
            allTokens.push(porterStem(syn));
        }
    }

    return [...new Set(allTokens)];
}

// ─────────────────────────────────────────────────────────────
// N-Gram Generation
// ─────────────────────────────────────────────────────────────

/**
 * Generate n-grams from tokens. Supports bigrams and trigrams.
 */
export function nGrams(tokens: string[], n: number = 2): string[] {
    const grams: string[] = [];
    for (let i = 0; i <= tokens.length - n; i++) {
        grams.push(tokens.slice(i, i + n).join(' '));
    }
    return grams;
}

/**
 * Generate both bigrams and trigrams for richer multi-word matching.
 */
export function multiGrams(tokens: string[]): string[] {
    return [...nGrams(tokens, 2), ...nGrams(tokens, 3)];
}

// ─────────────────────────────────────────────────────────────
// Term Frequency & TF-IDF
// ─────────────────────────────────────────────────────────────

/**
 * Build a term-frequency map from a token array.
 */
export function termFrequency(tokens: string[]): Map<string, number> {
    const tf = new Map<string, number>();
    for (const t of tokens) {
        tf.set(t, (tf.get(t) || 0) + 1);
    }
    return tf;
}

/**
 * Compute TF-IDF weighted term-frequency map.
 * Uses IDF approximation based on corpus of documents (the posts being scored).
 *
 * @param tokens - Tokens from a single document
 * @param docCount - Total number of documents in the corpus
 * @param docFreq - Map: token → number of documents containing that token
 */
export function tfidf(
    tokens: string[],
    docCount: number,
    docFreq: Map<string, number>
): Map<string, number> {
    const tf = termFrequency(tokens);
    const tfidfMap = new Map<string, number>();

    for (const [term, freq] of tf) {
        const df = docFreq.get(term) || 1;
        const idf = Math.log((docCount + 1) / (df + 1)) + 1; // smoothed IDF
        tfidfMap.set(term, freq * idf);
    }

    return tfidfMap;
}

/**
 * Build a document-frequency map from multiple documents.
 * Each document is a token array.
 */
export function buildDocFreq(documents: string[][]): Map<string, number> {
    const df = new Map<string, number>();
    for (const doc of documents) {
        const uniqueTokens = new Set(doc);
        for (const token of uniqueTokens) {
            df.set(token, (df.get(token) || 0) + 1);
        }
    }
    return df;
}

// ─────────────────────────────────────────────────────────────
// Cosine Similarity
// ─────────────────────────────────────────────────────────────

/**
 * Cosine similarity between two term-frequency (or TF-IDF) maps. Returns 0–1.
 */
export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
    let dotProduct = 0;
    let magA = 0;
    let magB = 0;

    for (const [term, freq] of a) {
        magA += freq * freq;
        if (b.has(term)) {
            dotProduct += freq * b.get(term)!;
        }
    }
    for (const [, freq] of b) {
        magB += freq * freq;
    }

    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ─────────────────────────────────────────────────────────────
// Sliding-Window Phrase Coverage
// ─────────────────────────────────────────────────────────────

/**
 * Measures what fraction of keyword tokens appear in the text, with bonus
 * for tokens appearing in contiguous order (phrase match).
 *
 * Returns 0–1 where 1 means perfectly ordered full phrase match.
 *
 * @param keywordTokens - Stemmed tokens from the keyword
 * @param textTokens - Stemmed tokens from the text
 */
export function phraseCoverage(keywordTokens: string[], textTokens: string[]): number {
    if (keywordTokens.length === 0 || textTokens.length === 0) return 0;

    // --- Token coverage: what fraction of keyword tokens appear in text? ---
    const matchedTokens = keywordTokens.filter(kt =>
        textTokens.some(tt => tt === kt || tt.includes(kt) || kt.includes(tt))
    );
    const tokenCoverage = matchedTokens.length / keywordTokens.length;

    // --- Contiguous phrase match: find the longest contiguous subsequence ---
    let longestRun = 0;
    for (let start = 0; start < textTokens.length; start++) {
        let kwIdx = 0;
        let run = 0;
        for (let i = start; i < textTokens.length && kwIdx < keywordTokens.length; i++) {
            if (textTokens[i] === keywordTokens[kwIdx] ||
                textTokens[i].includes(keywordTokens[kwIdx]) ||
                keywordTokens[kwIdx].includes(textTokens[i])) {
                run++;
                kwIdx++;
            } else if (run > 0) {
                break; // gap found, stop this window
            }
        }
        longestRun = Math.max(longestRun, run);
    }
    const phraseContiguity = longestRun / keywordTokens.length;

    // Weighted combination: 60% token coverage + 40% contiguity bonus
    return Math.min(0.6 * tokenCoverage + 0.4 * phraseContiguity, 1.0);
}

/**
 * Check if the text contains the exact keyword phrase (case-insensitive).
 * Also checks with stemmed versions.
 */
export function containsExactPhrase(text: string, keyword: string): boolean {
    const lowerText = text.toLowerCase();
    const lowerKw = keyword.toLowerCase();

    // Direct exact match
    if (lowerText.includes(lowerKw)) return true;

    // Stemmed phrase match: stem each word in the keyword and check
    // if consecutive stemmed words in the text contain this subsequence
    const kwWords = lowerKw.split(/\s+/).map(w => porterStem(w));
    const textWords = lowerText.split(/\s+/).map(w => porterStem(w.replace(/[^\w-]/g, '')));

    for (let i = 0; i <= textWords.length - kwWords.length; i++) {
        let match = true;
        for (let j = 0; j < kwWords.length; j++) {
            if (textWords[i + j] !== kwWords[j]) {
                match = false;
                break;
            }
        }
        if (match) return true;
    }

    return false;
}
