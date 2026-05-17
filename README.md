# Excel RAG Assistant

A beginner-friendly Retrieval-Augmented Generation (RAG) web application that allows you to upload Excel files and ask questions about your data using Groq AI.

## What is RAG?

**RAG (Retrieval-Augmented Generation)** is a technique used to give AI access to your specific data. Normal AI models don't know about your personal or company Excel files because they were never trained on them. 

RAG solves this by:
1. **Retrieving** the relevant information from your file when you ask a question.
2. **Augmenting** (adding) that information to the AI's prompt.
3. **Generating** an answer based on your specific data, rather than just the AI's general knowledge.

## Prerequisites

- Python 3.8+
- Node.js 18+
- A [Groq API Key](https://console.groq.com/keys)

## Running the Backend

1. Open your terminal and navigate to the `backend` folder:
   ```bash
   cd backend
   ```

2. Create a virtual environment (recommended):
   ```bash
   python -m venv venv
   # On Windows: venv\Scripts\activate
   # On macOS/Linux: source venv/bin/activate
   ```

3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Create a `.env` file in the `backend` folder by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```

5. **IMPORTANT:** Open the `.env` file and put your Groq API key inside it:
   ```
   GROQ_API_KEY=gsk_your_actual_api_key_here
   ```

6. Start the FastAPI server:
   ```bash
   uvicorn main:app --reload
   ```
   The backend will run on `http://localhost:8000`.

## Running the Frontend

1. Open a **new** terminal window and navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```

2. Install the dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```
   The frontend will run on `http://localhost:5173`.

## Example Questions to Ask

Once you upload an Excel file, you can ask questions like:
- "What is the total sales amount for John Doe?"
- "Which product has the highest quantity?"
- "Summarize the data for the Q1 period."
- "What is the email address of the customer named Sarah?"

*(The questions depend entirely on the content of the Excel file you upload!)*
