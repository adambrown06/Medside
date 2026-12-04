# Contributing to Clinical Reasoning Simulator (Medside)

Thank you for contributing! This project is a formative clinical reasoning simulator with human-in-the-loop faculty oversight.

## Development Setup
1. **Backend:**
   ```bash
   cd backend
   python -m venv .venv
   .venv/Scripts/activate   # macOS/Linux: source .venv/bin/activate
   pip install -e ".[dev]"
   ```
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Before Submitting a Pull Request
- Run the backend test suite: `cd backend && pytest`
- Validate case fixtures: `cd backend && python -m app.cli validate`
- Never commit `.env` files, API keys, or confidential/PHI data.
- Keep clinical case content marked as formative/unreviewed unless verified by faculty.
