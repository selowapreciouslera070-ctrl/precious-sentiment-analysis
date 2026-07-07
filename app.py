# =========================================================
# Precious Sentiment Analysis — Backend
# Real NLP sentiment analysis using VADER (no API key needed —
# runs fully offline, deterministic, and free).
# =========================================================

import re
from collections import Counter

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app)

analyzer = SentimentIntensityAnalyzer()

# ---------- Built-in sample reviews so the app works with zero setup ----------
SAMPLE_REVIEWS = [
    "Great service, the staff were friendly and quick to help.",
    "Extremely slow and unhelpful, I would not recommend this at all.",
    "It was okay, nothing special but got the job done.",
    "Absolutely fantastic experience, I will definitely come back!",
    "The product broke after two days, very disappointed.",
    "Decent quality for the price, no complaints so far.",
    "Terrible customer support, nobody answered my emails.",
    "I love how easy the app is to use, great design.",
    "Delivery was late and the packaging was damaged.",
    "Amazing value for money, highly recommend to everyone.",
    "The interface is confusing and hard to navigate.",
    "Support team resolved my issue quickly and professionally.",
    "Not bad, but I expected a bit more for this price.",
    "Excellent quality and fast shipping, very happy with my purchase.",
    "The app keeps crashing, really frustrating experience.",
]

STOPWORDS = set("""
a an the is are was were be been being to of and or but if in on at for with
this that these those it its it's i you he she we they them his her their our
my your as by from not no so very just really also than then too can will
would could should have has had do does did get got very much more most
""".split())

EMOTION_KEYWORDS = {
    "joy": ["love", "happy", "great", "amazing", "fantastic", "excellent", "wonderful", "delighted"],
    "anger": ["terrible", "angry", "furious", "worst", "horrible", "unacceptable"],
    "sadness": ["disappointed", "sad", "unhappy", "regret", "upset"],
    "satisfaction": ["good", "decent", "satisfied", "recommend", "quality", "professional"],
    "frustration": ["slow", "confusing", "frustrating", "broken", "crashing", "waited", "damaged", "late"],
}


def classify_sentiment(compound):
    if compound >= 0.05:
        return "Positive"
    if compound <= -0.05:
        return "Negative"
    return "Neutral"


def extract_keywords(text, top_n=8):
    words = re.findall(r"[a-zA-Z']+", text.lower())
    words = [w for w in words if w not in STOPWORDS and len(w) > 2]
    return [w for w, _ in Counter(words).most_common(top_n)]


def detect_emotion(text):
    text_lower = text.lower()
    scores = {emotion: 0 for emotion in EMOTION_KEYWORDS}
    for emotion, words in EMOTION_KEYWORDS.items():
        for w in words:
            if w in text_lower:
                scores[emotion] += 1
    best = max(scores, key=scores.get)
    return best.capitalize() if scores[best] > 0 else "Neutral"


def analyze_single(text):
    scores = analyzer.polarity_scores(text)
    sentiment = classify_sentiment(scores["compound"])
    confidence = round(abs(scores["compound"]) * 100, 1)
    confidence = max(confidence, 50.0)  # floor so neutral text still shows a reasonable confidence
    return {
        "text": text,
        "sentiment": sentiment,
        "scores": scores,
        "confidence": confidence,
        "emotion": detect_emotion(text),
        "keywords": extract_keywords(text, top_n=5),
    }


def build_summary(pos, neg, neu, total, top_positive_words, top_negative_words):
    pos_pct = round((pos / total) * 100, 1) if total else 0
    neg_pct = round((neg / total) * 100, 1) if total else 0
    overall = "positive" if pos > neg else "negative" if neg > pos else "mixed"

    lines = [
        f"Out of {total} reviews analyzed, {pos_pct}% were positive and {neg_pct}% were negative, "
        f"giving an overall {overall} sentiment trend."
    ]
    if top_positive_words:
        lines.append(f"Customers most often praised: {', '.join(top_positive_words[:5])}.")
    if top_negative_words:
        lines.append(f"The most common complaints referenced: {', '.join(top_negative_words[:5])}.")
    return " ".join(lines)


def build_recommendations(neg_ratio, top_negative_words):
    recs = []
    if neg_ratio > 0.3:
        recs.append("Negative feedback is significant (over 30%) — prioritize addressing top complaint themes.")
    if "slow" in top_negative_words or "waited" in top_negative_words or "late" in top_negative_words:
        recs.append("Multiple complaints mention delays — review response times and delivery/support SLAs.")
    if "confusing" in top_negative_words or "crashing" in top_negative_words:
        recs.append("Usability and stability issues were mentioned — consider a UX and QA review.")
    if not recs:
        recs.append("Sentiment is trending healthy — keep monitoring for emerging themes over time.")
    return recs


# ---------------- Routes ----------------

@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.route("/api/sample-reviews")
def sample_reviews():
    return jsonify({"reviews": SAMPLE_REVIEWS})


@app.route("/api/analyze", methods=["POST"])
def analyze():
    data = request.get_json(force=True)
    text = (data or {}).get("text", "").strip()
    if not text:
        return jsonify({"error": "Text is required."}), 400
    result = analyze_single(text)
    result["summary"] = (
        f"This message reads as {result['sentiment'].lower()} "
        f"(confidence {result['confidence']}%), with an underlying tone of {result['emotion'].lower()}."
    )
    return jsonify(result)


@app.route("/api/analyze-batch", methods=["POST"])
def analyze_batch():
    data = request.get_json(force=True)
    reviews = (data or {}).get("reviews", [])
    reviews = [r.strip() for r in reviews if isinstance(r, str) and r.strip()]

    if not reviews:
        return jsonify({"error": "At least one review is required."}), 400

    results = [analyze_single(r) for r in reviews]

    total = len(results)
    pos = sum(1 for r in results if r["sentiment"] == "Positive")
    neg = sum(1 for r in results if r["sentiment"] == "Negative")
    neu = sum(1 for r in results if r["sentiment"] == "Neutral")
    overall_score = round(sum(r["scores"]["compound"] for r in results) / total, 3)

    positive_words = Counter()
    negative_words = Counter()
    all_words = Counter()
    for r in results:
        for w in r["keywords"]:
            all_words[w] += 1
            if r["sentiment"] == "Positive":
                positive_words[w] += 1
            elif r["sentiment"] == "Negative":
                negative_words[w] += 1

    top_positive = [w for w, _ in positive_words.most_common(6)]
    top_negative = [w for w, _ in negative_words.most_common(6)]
    word_frequency = [{"word": w, "count": c} for w, c in all_words.most_common(10)]

    summary = build_summary(pos, neg, neu, total, top_positive, top_negative)
    recommendations = build_recommendations(neg / total if total else 0, top_negative)

    return jsonify({
        "total": total,
        "positive": pos,
        "negative": neg,
        "neutral": neu,
        "overall_score": overall_score,
        "word_frequency": word_frequency,
        "top_positive_words": top_positive,
        "top_negative_words": top_negative,
        "summary": summary,
        "recommendations": recommendations,
        "reviews": results,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
