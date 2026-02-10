document.addEventListener('DOMContentLoaded', function() {
    class WritingFeedbackTool {
        constructor() {
            this.writingModes = {
                general: { maxWords: 500 },
                academic: { maxWords: 800 },
                professional: { maxWords: 600 },
                creative: { maxWords: 1000 }
            };

            // common words whitelist to reduce false positives
            this.commonWords = new Set([
                'the','be','to','of','and','a','in','that','have','i','it','for','not','on','with',
                'he','as','you','do','at','this','but','his','by','from','they','we','say','her','she',
                'or','an','will','my','one','all','would','there','their','what','so','up','out','if',
                'about','who','get','which','go','me','when','make','can','like','time','no','just','him',
                'know','take','people','into','year','your','good','some','could','them','see','other',
                'than','then','now','look','only','come','its','over','think','also','back','after','use',
                'two','how','our','work','first','well','way','even','new','want','because','any','these',
                'give','day','most','us'
            ]);

            this.init();
        }

        init() {
            this.editor = document.getElementById('writingEditor');
            this.modeSelect = document.getElementById('writingMode');
            this.wordCountEl = document.getElementById('wordCount');
            this.charCountEl = document.getElementById('charCount');
            this.readingTimeEl = document.getElementById('readingTime');
            
            this.bindEvents();
            this.updateAll();
        }

        bindEvents() {
            // REAL-TIME ON EVERY KEYSTROKE - NO DELAY
            this.editor.addEventListener('input', () => {
                this.updateAll();
            });
            
            this.modeSelect.addEventListener('change', () => {
                document.getElementById('maxWords').textContent = this.writingModes[this.modeSelect.value].maxWords;
                this.updateAll();
            });
        }

        updateAll() {
            const text = this.editor.value;
            const words = text.trim().split(/\s+/).filter(w => w.length > 0);
            const wordCount = words.length;
            const charCount = text.length;
            const readingTime = wordCount > 0 ? (wordCount / 200).toFixed(1) : 0;

            // UPDATE STATS IMMEDIATELY
            this.wordCountEl.textContent = wordCount;
            this.charCountEl.textContent = charCount;
            this.readingTimeEl.textContent = readingTime;

            // ANALYSIS
            const analysis = this.analyzeText(words, text);
            this.updateReadability(analysis.readability);
            this.updateSentiment(analysis.sentiment);
            this.updateWarnings(analysis.warnings);
            this.updateSuggestions(analysis.suggestions);
        }

        analyzeText(words, text) {
            const wordCount = words.length;
            
            // GIBBERISH DETECTION - combined heuristics (reduces false positives/negatives)
            const gibberish = this.isGibberish(words);
            
            // SIMPLE READABILITY (works for English)
            let readability = 80;
            if (wordCount > 0 && !gibberish) {
                const sentences = text.split(/[.!?]+/).filter(s => s.trim());
                const avgSentenceWords = sentences.length > 0 ? wordCount / sentences.length : 15;
                const longWords = words.filter(w => w.replace(/[^a-zA-Z]/g, '').length > 6).length;
                
                readability = 90 - (avgSentenceWords * 1.2) - (longWords / Math.max(1, wordCount) * 30);
                readability = Math.max(0, Math.min(100, readability));
            }

            // SENTIMENT (very simple keyword-based)
            const lowerText = text.toLowerCase();
            const positive = ['great','excellent','amazing','wonderful','love','happy','good','awesome','best'].filter(w => lowerText.includes(w)).length;
            const negative = ['bad','terrible','awful','hate','sad','poor','worst'].filter(w => lowerText.includes(w)).length;
            
            const sentiment = {
                positive: Math.min(80, positive * 10),
                neutral: 70,
                negative: Math.min(80, negative * 10)
            };

            const warnings = [];
            const suggestions = [];

            if (gibberish) {
                warnings.push('Keyboard smash or gibberish detected');
                suggestions.push('Try typing clear words and sentences; avoid long runs of consonants or repeated letters.');
                return { readability: 0, sentiment, warnings, suggestions, gibberish: true };
            }

            if (wordCount === 0) {
                suggestions.push('Start writing!');
                return { readability: 0, sentiment, warnings, suggestions, gibberish: false };
            }

            if (wordCount < 5) {
                suggestions.push('Good start - keep going!');
            }

            // Real warnings for real English
            const sentences = text.split(/[.!?]+/).filter(s => s.trim());
            if (sentences.length === 1 && wordCount > 50) {
                warnings.push('Add paragraph breaks');
            }
            if (words.filter(w => w.replace(/[^a-zA-Z]/g, '').length > 8).length / Math.max(1, wordCount) > 0.3) {
                suggestions.push('Use simpler words');
            }

            return { readability, sentiment, warnings, suggestions, gibberish: false };
        }

        isGibberish(words) {
            if (!words || words.length < 4) return false; // insufficient data

            // Normalize: remove non-letters, lowercase
            const cleaned = words.map(w => w.replace(/[^a-zA-Z]/g, '').toLowerCase()).filter(Boolean);
            if (cleaned.length === 0) return false;

            // 1) Unknown-word ratio vs common-word whitelist
            const unknownWords = cleaned.filter(w => w.length > 1 && !this.commonWords.has(w));
            const unknownRatio = unknownWords.length / cleaned.length;

            // 2) Vowel ratio (low vowel ratio suggests non-words)
            let totalLetters = 0, totalVowels = 0;
            cleaned.forEach(w => {
                totalLetters += w.length;
                totalVowels += (w.match(/[aeiou]/g) || []).length;
            });
            const vowelRatio = totalLetters > 0 ? totalVowels / totalLetters : 0;

            // 3) Smash / repeated-character / keyboard pattern flags
            const smashPattern = /([a-z])\1{3,}/i;
            const keyboardPattern = /(qwerty|asdf|zxcv|qaz|wsx|edc|rfv|tgb|yhn|ujm|bnm|12345|7890)/i;
            let smashCount = 0;
            let longConsonantClusterCount = 0;
            cleaned.forEach(w => {
                if (smashPattern.test(w) || keyboardPattern.test(w)) smashCount++;
                if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(w)) longConsonantClusterCount++;
            });

            const smashRatio = smashCount / cleaned.length;
            const clusterRatio = longConsonantClusterCount / cleaned.length;

            // 4) Words without vowels (penalize if many)
            const noVowelWords = cleaned.filter(w => !/[aeiou]/.test(w) && w.length > 2).length;
            const noVowelRatio = noVowelWords / cleaned.length;

            // Signals aggregated to avoid single-signal false positives
            const signals = [];
            if (unknownRatio > 0.65) signals.push('unknownRatio');
            if (vowelRatio < 0.25) signals.push('lowVowel');
            if (smashRatio > 0.15) signals.push('smash');
            if (clusterRatio > 0.15) signals.push('consonantCluster');
            if (noVowelRatio > 0.25) signals.push('noVowelWords');

            // Consider very short avg word length combined with unknowns
            const avgWordLen = totalLetters / cleaned.length;
            if (avgWordLen < 2.5 && unknownRatio > 0.4) signals.push('veryShortWords');

            // Final decision: need at least two independent signals to mark gibberish
            return signals.length >= 2;
        }

        updateReadability(score) {
            const scoreEl = document.getElementById('readabilityScore');
            const feedbackEl = document.getElementById('readabilityFeedback');
            
            scoreEl.textContent = Math.round(score);
            scoreEl.className = 'score';
            
            if (score >= 80) {
                scoreEl.classList.add('readability-good');
                feedbackEl.innerHTML = 'Perfect readability!';
            } else if (score >= 60) {
                scoreEl.classList.add('readability-fair');
                feedbackEl.innerHTML = 'Good - readable text';
            } else {
                scoreEl.classList.add('readability-poor');
                feedbackEl.innerHTML = 'Consider shorter sentences';
            }
        }

        updateSentiment(sentiment) {
            document.getElementById('positiveSentiment').style.width = sentiment.positive + '%';
            document.getElementById('neutralSentiment').style.width = sentiment.neutral + '%';
            document.getElementById('negativeSentiment').style.width = sentiment.negative + '%';
        }

        updateWarnings(warnings) {
            const container = document.getElementById('warningsList');
            if (warnings.length === 0) {
                container.innerHTML = '<div class="tip">No issues found!</div>';
            } else {
                container.innerHTML = warnings.map(w => `<div class="warning-item">${w}</div>`).join('');
            }
        }

        updateSuggestions(suggestions) {
            const container = document.getElementById('suggestionsList');
            if (suggestions.length === 0) {
                container.innerHTML = '<div class="tip">Great writing!</div>';
            } else {
                container.innerHTML = suggestions.map(s => `<div class="tip">${s}</div>`).join('');
            }
        }
    }

    // START THE TOOL
    new WritingFeedbackTool();
});