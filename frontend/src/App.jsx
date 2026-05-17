import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import { Upload, FileSpreadsheet, Send, Database, AlertCircle, CheckCircle2, Loader2, Bot, User } from 'lucide-react'
import './App.css'

function App() {
  const [file, setFile] = useState(null)
  const [status, setStatus] = useState('no-file') // no-file, indexing, ready
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([
    { role: 'bot', content: 'Hello! Please upload an Excel file (.xlsx or .xls) to get started.' }
  ])
  const [isLoading, setIsLoading] = useState(false)
  
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setError('')
      setSuccess('')
    }
  }

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file first.')
      return
    }

    // Automatically validate file type before upload
    const allowedExtensions = ['.xlsx', '.xls'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.includes(fileExtension)) {
      setError('Invalid file type. Only .xlsx and .xls files are allowed.');
      setStatus('no-file');
      return;
    }

    const formData = new FormData()
    formData.append('file', file)

    setStatus('indexing')
    setError('')
    setSuccess('')

    console.log('Uploading file:', file.name, 'Size:', file.size, 'bytes');

    try {
      const response = await axios.post('http://localhost:8000/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })
      
      console.log('Upload response:', response.data);
      setStatus('ready')
      setSuccess(`File indexed successfully! Processed ${response.data.rows_processed} rows.`)
      setMessages(prev => [...prev, { 
        role: 'bot', 
        content: `I've successfully read your file "${file.name}". What would you like to know about it?` 
      }])
    } catch (err) {
      console.error('Upload error details:', err)
      setStatus('no-file')
      
      // Extract a clear error message from the response
      const errorMessage = err.response?.data?.detail 
        || err.message 
        || 'An unknown error occurred during upload.';
        
      setError(`Upload failed: ${errorMessage}`)
    }
  }

  const handleAsk = async (e) => {
    e.preventDefault()
    if (!question.trim() || status !== 'ready') return

    const userQuestion = question
    setQuestion('')
    setMessages(prev => [...prev, { role: 'user', content: userQuestion }])
    setIsLoading(true)
    setError('')

    try {
      const response = await axios.post('http://localhost:8000/ask', {
        question: userQuestion
      })
      
      setMessages(prev => [...prev, { role: 'bot', content: response.data.answer }])
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.detail || 'Failed to get an answer.')
      setMessages(prev => [...prev, { 
        role: 'bot', 
        content: 'Sorry, I encountered an error while trying to answer that.' 
      }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="app-container">
      <header className="header">
        <div className="title-container">
          <Database className="text-primary-color" size={32} color="#6366f1" />
          <h1 className="title">DataSense AI</h1>
        </div>
        
        <div className={`status-badge ${status}`}>
          {status === 'no-file' && <><AlertCircle size={16} /> No file uploaded</>}
          {status === 'indexing' && <><Loader2 className="animate-spin" size={16} /> Indexing data...</>}
          {status === 'ready' && <><CheckCircle2 size={16} /> Ready to answer</>}
        </div>
      </header>

      <main className="main-content">
        <aside className="sidebar">
          <div className="glass-panel upload-section">
            <h2>Data Source</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Upload your Excel spreadsheet to chat with its data.
            </p>
            
            <div className="file-input-wrapper">
              <button className="btn btn-secondary">
                <FileSpreadsheet size={20} />
                {file ? file.name : 'Choose Excel File'}
              </button>
              <input 
                type="file" 
                accept=".xlsx, .xls" 
                onChange={handleFileChange}
              />
            </div>

            <button 
              className="btn btn-primary" 
              onClick={handleUpload}
              disabled={!file || status === 'indexing'}
            >
              {status === 'indexing' ? (
                <><Loader2 size={20} className="animate-spin" /> Processing...</>
              ) : (
                <><Upload size={20} /> Upload & Index</>
              )}
            </button>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}
            
            {success && (
              <div className="success-message">
                {success}
              </div>
            )}
          </div>
        </aside>

        <section className="glass-panel chat-container">
          <div className="chat-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.role}`}>
                <div className={`avatar ${msg.role}`}>
                  {msg.role === 'user' ? <User size={20} color="white" /> : <Bot size={20} color="white" />}
                </div>
                <div className="message-content">
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="message bot">
                <div className="avatar bot">
                  <Bot size={20} color="white" />
                </div>
                <div className="message-content">
                  <div className="loading-dots">
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chat-input-container" onSubmit={handleAsk}>
            <input
              type="text"
              className="chat-input"
              placeholder={status === 'ready' ? "Ask a question about your data..." : "Upload a file to start asking questions"}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={status !== 'ready' || isLoading}
            />
            <button 
              type="submit" 
              className="send-btn"
              disabled={status !== 'ready' || isLoading || !question.trim()}
            >
              <Send size={20} />
            </button>
          </form>
        </section>
      </main>
    </div>
  )
}

export default App
