Live Demo: [https://scholar-humanize-ai.vercel.app](https://scholar-humanize-ai.vercel.app)
# ScholarHumanize AI - Academic Transformation Protocol

ScholarHumanize AI is a production-grade academic humanization engine designed to transform AI-generated research content into nuanced, undetectable, and plagiarism-free human writing.

## 🚀 Key Features

- **9x Accuracy Epochs**: A multi-pass neural refinement loop that simulates intensive training cycles to eliminate AI patterns.
- **Plagiarism-Free Protocol**: Advanced conceptual re-mapping to ensure 100% original content that passes global originality scans.
- **Multi-Level Academic Tuning**: Optimized for Undergraduate, Graduate, PhD, and IEEE/Journal standards.
- **Real-Time AI Detection**: Built-in neural engine to analyze "burstiness" and "perplexity" in real-time.
- **Deep Humanization Mode**: Aggressive structural overhaul for stubborn AI-generated prose.
- **Secure Architecture**: Encrypted transformation history and secure Firebase authentication.

## 🛠 Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS 4.0
- **Animations**: Framer Motion (Motion)
- **AI Engine**: Google Gemini 3.1 Pro (Humanization) & Gemini 3 Flash (Detection/Plagiarism)
- **Backend**: Firebase Authentication & Firestore
- **File Parsing**: PDF.js (PDF) & Mammoth (DOCX)

## 📖 How It Works

1. **Input**: Paste AI-generated text or upload a research file (PDF, DOCX, TXT).
2. **Configuration**: Select your academic level, tone, and accuracy epochs (default 9x).
3. **Transformation**: The system executes multiple "Epoch Passes," each pass refining the text to remove robotic syntax and inject human variability.
4. **Validation**: Use the built-in AI Detector and Plagiarism Scanner to verify the output.

## 🛠 Setup & Installation

1. **Environment Variables**:
   - Create a `.env` file based on `.env.example`.
   - Add your `GEMINI_API_KEY`.
   - Configure Firebase in `firebase-applet-config.json`.

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Run Development Server**:
   ```bash
   npm run dev
   ```

## ⚖️ Academic Integrity

ScholarHumanize is designed as a research assistant to help students and researchers express their original ideas more effectively. Users are responsible for ensuring their use of this tool complies with their institution's academic integrity policies.

---
© 2026 ScholarHumanize Protocol. All Rights Reserved.
