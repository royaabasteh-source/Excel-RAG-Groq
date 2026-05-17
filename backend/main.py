import os
import shutil
import tempfile
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
from dotenv import load_dotenv

from langchain_community.document_loaders import DataFrameLoader
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_groq import ChatGroq
from langchain_classic.chains import create_retrieval_chain
from langchain_classic.chains.combine_documents import create_stuff_documents_chain
from langchain_core.prompts import ChatPromptTemplate

# Load environment variables from .env file
load_dotenv()

app = FastAPI(title="Excel RAG API")

# Add CORS so frontend can call backend locally
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variable to store the vector store in memory
vector_store = None

class QuestionRequest(BaseModel):
    question: str

@app.get("/health")
def health_check():
    """Endpoint for checking server status"""
    return {"status": "ok"}

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Endpoint for Excel upload and indexing"""
    global vector_store
    
    # Check file extension
    if not (file.filename.endswith(".xlsx") or file.filename.endswith(".xls")):
        raise HTTPException(status_code=400, detail="Only .xlsx and .xls files are allowed")

    try:
        print(f"Received file upload request: {file.filename}")
        # Save uploaded file to a temporary file to read it with pandas
        suffix = os.path.splitext(file.filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            shutil.copyfileobj(file.file, temp_file)
            temp_path = temp_file.name

        try:
            # Read Excel data with pandas
            print(f"Reading Excel file: {temp_path}")
            df = pd.read_excel(temp_path)
        except Exception as read_err:
            print(f"Error reading Excel file: {read_err}")
            raise HTTPException(status_code=400, detail="Failed to read the Excel file. It might be corrupted or in an unsupported format.")
            
        # Check for empty sheet
        if df.empty:
            raise HTTPException(status_code=400, detail="The uploaded Excel file is empty.")

        # Fill missing values to avoid 'nan' strings
        df = df.fillna("")
        
        # Convert all columns to string to avoid serialization issues
        df = df.astype(str)
        
        # We need a 'page_content' column for DataFrameLoader.
        # Combine all columns into a single string per row, ignoring empty values.
        # This effectively converts Excel rows into text chunks.
        content_col = "combined_content"
        df[content_col] = df.apply(lambda row: " | ".join(f"{col}: {val}" for col, val in row.items() if str(val).strip() != ""), axis=1)

        # Load documents from the dataframe
        loader = DataFrameLoader(df, page_content_column=content_col)
        documents = loader.load()
        
        if not documents:
            raise HTTPException(status_code=400, detail="No readable text content found in the Excel rows.")

        print(f"Loaded {len(documents)} rows from {file.filename}")

        # Create embeddings using sentence-transformers via HuggingFace
        print("Creating embeddings...")
        embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        
        # Store embeddings with FAISS
        print("Indexing into FAISS vector database...")
        vector_store = FAISS.from_documents(documents, embeddings)
        print("Indexing completed successfully.")
        
        return {"message": "File uploaded and indexed successfully", "rows_processed": len(documents)}
    
    except HTTPException as http_exc:
        # Re-raise HTTPExceptions so they return the correct status code and detail
        raise http_exc
    except Exception as e:
        print(f"Unexpected error during upload: {e}")
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred during processing: {str(e)}")
    finally:
        # Ensure temp file is cleaned up even if an error occurs
        if 'temp_path' in locals() and os.path.exists(temp_path):
            os.remove(temp_path)
            print(f"Cleaned up temporary file: {temp_path}")

@app.post("/ask")
def ask_question(req: QuestionRequest):
    """Endpoint for asking questions about the uploaded file"""
    global vector_store
    
    if vector_store is None:
        raise HTTPException(status_code=400, detail="No document has been indexed yet. Please upload a file first.")
    
    # Ensure API key is set
    groq_api_key = os.getenv("GROQ_API_KEY")
    if not groq_api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is not set in environment variables.")

    try:
        # Initialize Groq API (using a fast, capable model)
        llm = ChatGroq(
            temperature=0, 
            model_name="llama3-8b-8192", 
            groq_api_key=groq_api_key
        )

        # Setup prompt
        system_prompt = (
            "You are a helpful and clear assistant. "
            "Use the following pieces of retrieved context from an Excel file to answer the question. "
            "If the answer is not in the context, say that you don't know or cannot find the information in the uploaded file. "
            "Keep the answer concise and easy to understand.\n\n"
            "Context:\n{context}"
        )
        prompt = ChatPromptTemplate.from_messages([
            ("system", system_prompt),
            ("human", "{input}"),
        ])

        # Create question answering chains
        question_answer_chain = create_stuff_documents_chain(llm, prompt)
        
        # Create retriever (fetches top 5 most similar rows)
        retriever = vector_store.as_retriever(search_kwargs={"k": 5})
        
        # Combine retriever and QA chain
        rag_chain = create_retrieval_chain(retriever, question_answer_chain)

        # Ask question
        response = rag_chain.invoke({"input": req.question})
        
        return {"answer": response["answer"]}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
