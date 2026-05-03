# Craftura

Enhancv-style resume ATS + template editor with Next.js (frontend) and FastAPI (backend).

## Dev Setup

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
python -m venv .venv
. .venv/Scripts/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Environment

Copy `.env.example` to `.env` and fill in values. The same `.env` is read by both frontend and backend when running locally.

## Image-only PDFs (scanned) support

If your resume PDF is scanned or image-based, normal PDF text extraction may return empty text (`rawText len = 0`).

The backend uses this order:
- Text-layer extraction (pdfplumber/PyMuPDF/PDFium)
- Donut/vision extraction (Hugging Face) if enabled
- OCR (Tesseract) only if explicitly enabled

- Recommended: keep Donut enabled (`ENABLE_DONUT=true`) and set `HUGGINGFACE_DONUT_MODEL` as needed.
- If you don't want any vision/OCR: upload a text-based PDF or a DOCX.
- If you still need OCR as a last resort: set `ENABLE_OCR=true` and configure Tesseract (Windows) below.

- Install Tesseract OCR:
	- `winget install -e --id UB-Mannheim.TesseractOCR`
	- (or install from the UB-Mannheim Tesseract OCR installer)
- Ensure `tesseract.exe` is on your `PATH`, OR set `TESSERACT_CMD` in `.env`:
	- Example: `TESSERACT_CMD=C:\\Program Files\\Tesseract-OCR\\tesseract.exe`

After installing/configuring, restart the backend and re-run the parse call.
