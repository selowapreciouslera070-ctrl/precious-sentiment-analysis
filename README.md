# 💜 Precious Sentiment Analysis

An AI-powered application that analyzes text and classifies it as **Positive**, **Negative**, or **Neutral** — turning customer reviews and feedback into clear, actionable insights using real NLP and data visualization.

Built by **Lerato Selowa**.

## What it does

Upload a dataset of customer reviews (CSV, TXT, or Excel) — or just use the built-in sample reviews — and the app will:
- Classify each review as Positive, Negative, or Neutral using **VADER**, a real sentiment analysis model (no API key required — runs fully offline)
- Show an interactive dashboard with sentiment distribution and word frequency charts
- Detect a rough "emotion" per review and extract keywords
- Generate a business-style insights report with common complaints, appreciated features, and recommendations
- Let you download the report as a PDF

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript, Chart.js, PapaParse (CSV), SheetJS (Excel), jsPDF
- **Backend:** Python, Flask, VADER Sentiment (`vaderSentiment`)

## Project Structure

```
precious-sentiment-analysis/
├── app.py              # Flask backend + sentiment analysis logic
├── requirements.txt
├── .gitignore
└── static/
    ├── index.html
    ├── style.css
    └── script.js
```

## Running it locally

1. **Create a virtual environment (recommended)**
   ```bash
   python -m venv venv
   source venv/Scripts/activate   # Git Bash on Windows
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the server**
   ```bash
   python app.py
   ```

4. Open **http://localhost:5000** in your browser.

No API key or setup is needed — sentiment analysis runs locally using VADER, and sample reviews are built in.

## Deploying (Render)

1. Push this folder to a GitHub repo.
2. On [render.com](https://render.com): **New + → Web Service** → connect the repo.
3. **Build Command:** `pip install -r requirements.txt`
4. **Start Command:** `gunicorn app:app`

No environment variables are required for the core sentiment analysis to work.

## How the sentiment analysis works

This project uses **VADER (Valence Aware Dictionary and sEntiment Reasoner)** — a lexicon-and-rule-based sentiment model tuned specifically for short, informal text like reviews and social posts. Each review gets a compound score between -1 (very negative) and +1 (very positive), which is then classified into Positive / Negative / Neutral using standard thresholds.

Keyword extraction uses simple frequency counting after removing common stopwords. Emotion detection and business recommendations use keyword-based rules rather than a separate ML model, keeping the whole app fast, free, and dependency-light.

## License

MIT
