import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Home, ScanLine, History, Info, Leaf, Upload, Camera,
  Sparkles, MessageCircle, X, Send, Trash2,
  CheckCircle2, AlertCircle, Sprout, Menu
} from 'lucide-react';
import './style.css';

const API = 'http://127.0.0.1:8001';

function getImageUrl(url) {
  if (!url) return '';
  if (url.startsWith('/')) return `${API}${url}`;

  return url
    .replace('127.0.0.1:8000', '127.0.0.1:8001')
    .replace('localhost:8000', '127.0.0.1:8001');
}

function App() {
  const [page, setPage] = useState('Home');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const [chatOpen, setChatOpen] = useState(false);
  const [lang, setLang] = useState('hinglish');

  const [messages, setMessages] = useState([
    {
      from: 'bot',
      text: 'Hi! Main Shanaya hoon, aapki PlantSakhi guide. 🌱 Batao, main aapki kya help kar sakti hoon?'
    }
  ]);

  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);

  const inputRef = useRef(null);
  const cameraRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Load diagnosis history
  async function loadHistory() {
    try {
      const response = await fetch(`${API}/api/history`);

      if (!response.ok) {
        throw new Error('Unable to load history');
      }

      const data = await response.json();
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('History error:', err);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  // Scroll chatbot to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth'
    });
  }, [messages]);

  // Cleanup preview URL
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Select image
  function selectFile(f) {
    if (!f) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      setError('Please choose a JPG, PNG or WEBP image.');
      return;
    }

    if (f.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setError('');
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResult(null);
  }

  // Clear selected image
  function clearImage() {
    setFile(null);
    setPreview('');
    setResult(null);
    setError('');

    if (inputRef.current) inputRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  }

  // Analyze plant using trained MobileNetV2
  async function analyze() {
    if (!file || busy) return;

    setBusy(true);
    setError('');
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API}/api/diagnose`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Image analysis failed.');
      }

      setResult(data);
      await loadHistory();

    } catch (err) {
      console.error('Diagnosis error:', err);

      setError(
        `${err.message} Make sure the backend is running on port 8001.`
      );
    } finally {
      setBusy(false);
    }
  }

  // Shanaya chatbot
  
async function sendChat() {
  const message = draft.trim();

  if (!message || chatBusy) return;

  const updatedMessages = [
    ...messages,
    { from: 'user', text: message }
  ];

  setMessages(updatedMessages);
  setDraft('');
  setChatBusy(true);

  try {
    const response = await fetch(`${API}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message,
        language: lang,

        history: updatedMessages.slice(-12),

        diagnosis: result?.disease_info
          ? {
              disease: result.disease,
              confidence: result.confidence,
              information: result.disease_info
            }
          : {}
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || 'Chat request failed.');
    }

    setMessages(prev => [
      ...prev,
      {
        from: 'bot',
        text: data.reply || 'Please try again.'
      }
    ]);

  } catch (err) {
    console.error('Chat error:', err);

    setMessages(prev => [
      ...prev,
      {
        from: 'bot',
        text: `Shanaya error: ${err.message}`
      }
    ]);

  } finally {
    setChatBusy(false);
  }
}

  // Delete history
  async function removeItem(id) {
    try {
      const response = await fetch(
        `${API}/api/history/${id}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        throw new Error('Unable to delete diagnosis.');
      }

      await loadHistory();

    } catch (err) {
      setError(err.message);
    }
  }

  const nav = [
    ['Home', Home],
    ['Scan', ScanLine],
    ['History', History],
    ['About', Info]
  ];

  const predictionSuccess = result?.status === 'success';
  const diseaseInfo = result?.disease_info;

  // Reusable list renderer for disease information
  function InfoList({ items, ordered = false }) {
    if (!Array.isArray(items) || items.length === 0) {
      return <p>Information not available.</p>;
    }

    const ListTag = ordered ? 'ol' : 'ul';

    return (
      <ListTag>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ListTag>
    );
  }

  return (
    <div className="app">

      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand">
          <Leaf size={27} />
          <b>PlantSakhi</b>
        </div>

        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={page === name ? 'active' : ''}
              onClick={() => {
                setPage(name);
                setMobileNav(false);
              }}
            >
              <Icon size={20} />
              {name}
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <span className="dot" />
          Your plant care companion
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main">

        <header className="mobile-head">
          <button onClick={() => setMobileNav(!mobileNav)}>
            <Menu />
          </button>

          <b>
            <Leaf /> PlantSakhi
          </b>
        </header>

        {/* HOME PAGE */}
        {page === 'Home' && (
          <section className="home-page">

            <div className="hero">
              <div>
                <p className="eyebrow">
                  PLANT HEALTH ASSISTANT
                </p>

                <h1>
                  Understand Your<br />
                  Plant. Protect Its<br />
                  Health.
                </h1>

                <p className="lead">
                  Photograph a leaf to get a probable disease,
                  along with practical treatment and prevention guidance.
                </p>

                <button
                  className="primary"
                  onClick={() => setPage('Scan')}
                >
                  <ScanLine size={19} />
                  Scan a Leaf
                </button>
              </div>

              <div className="leaf-art">
                <svg
                  viewBox="0 0 260 300"
                  role="img"
                  aria-label="Leaf illustration"
                >
                  <path
                    d="M130 28 C35 82 42 164 130 183 C218 164 225 82 130 28Z"
                    fill="#78aa35"
                  />

                  <path
                    d="M130 52V276"
                    stroke="#214b37"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />

                  <path
                    d="M130 183V52"
                    stroke="#5d8d2d"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>

            <div className="section-head">
              <h2>Recent diagnoses</h2>

              <button
                className="text-btn"
                onClick={() => setPage('History')}
              >
                View history
              </button>
            </div>

            {history.length === 0 ? (
              <div className="empty">
                <ScanLine size={34} />
                <b>No diagnoses yet</b>
                <span>
                  Scan a leaf and your results will appear here.
                </span>
              </div>
            ) : (
              <div className="history-grid">
                {history.slice(0, 3).map(item => (
                  <article className="history-card" key={item.id}>
                    <img
                      src={getImageUrl(item.image_url)}
                      alt="Plant diagnosis"
                    />

                    <div>
                      <b>
                        {item.disease?.replaceAll('_', ' ')}
                      </b>

                      <small>
                        {item.created_at
                          ? new Date(item.created_at).toLocaleString()
                          : 'Date unavailable'}
                      </small>

                      <span className="status">
                        {item.status === 'success'
                          ? 'Analysis complete'
                          : 'Analysis unavailable'}
                      </span>

                      {item.confidence && (
                        <small>
                          Confidence: {item.confidence}%
                        </small>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SCAN PAGE */}
        {page === 'Scan' && (
          <section className="scan-page">

            <div className="scan-layout">

              <div>
                <h1>Scan a leaf</h1>

                <p className="lead">
                  Upload a clear, close photo of one affected leaf.
                </p>

                <div
                  className="dropzone"
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    selectFile(e.dataTransfer.files[0]);
                  }}
                >

                  {preview ? (
                    <div className="preview-wrap">
                      <img
                        src={preview}
                        alt="Selected leaf"
                      />

                      <button
                        className="text-btn"
                        onClick={clearImage}
                      >
                        Remove image
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload size={36} />

                      <b>
                        Drag and drop a leaf photo here
                      </b>

                      <span>
                        JPG, PNG or WEBP, up to 5 MB
                      </span>

                      <div className="upload-actions">
                        <button
                          className="primary"
                          onClick={() => inputRef.current?.click()}
                        >
                          <Upload size={17} />
                          Choose Image
                        </button>

                        <button
                          className="secondary"
                          onClick={() => cameraRef.current?.click()}
                        >
                          <Camera size={17} />
                          Use Camera
                        </button>
                      </div>
                    </>
                  )}

                  <input
                    hidden
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={e => selectFile(e.target.files[0])}
                  />

                  <input
                    hidden
                    ref={cameraRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={e => selectFile(e.target.files[0])}
                  />
                </div>

                {error && (
                  <p className="error">
                    <AlertCircle size={16} />
                    {error}
                  </p>
                )}

                {/* AI RESULT */}
                {result && (
                  <div className="result">

                    <div className="result-title">
                      {predictionSuccess
                        ? <CheckCircle2 />
                        : <AlertCircle />
                      }

                      <b>
                        {predictionSuccess
                          ? 'AI prediction successful'
                          : 'Prediction unavailable'}
                      </b>
                    </div>

                    {predictionSuccess && result.disease && (
                      <>
                        <h2 className="predicted-disease">
                          {diseaseInfo?.name ||
                            result.disease.replaceAll('_', ' ')}
                        </h2>

                        <p className="confidence">
                          Model confidence:{' '}
                          <strong>{result.confidence}%</strong>
                        </p>

                        <p>
                          Your plant image has been analyzed
                          by the trained MobileNetV2 model.
                        </p>

                        {diseaseInfo ? (
                          <div className="disease-details">

                            {/* DISEASE OVERVIEW */}
                            <section className="disease-section">
                              <h3>Disease Overview</h3>

                              <p>
                                <strong>Plant:</strong>{' '}
                                {diseaseInfo.plant || 'Not specified'}
                              </p>

                              <p>
                                <strong>Type:</strong>{' '}
                                {diseaseInfo.type || 'Not specified'}
                              </p>

                              <p>
                                <strong>Severity:</strong>{' '}
                                {diseaseInfo.severity || 'Unknown'}
                              </p>

                              <p>
                                {diseaseInfo.description ||
                                  'No description available.'}
                              </p>
                            </section>

                            {/* SYMPTOMS */}
                            <section className="disease-section">
                              <h3>Visible Symptoms</h3>
                              <InfoList items={diseaseInfo.symptoms} />
                            </section>

                            {/* CAUSES */}
                            <section className="disease-section">
                              <h3>Possible Causes</h3>
                              <InfoList items={diseaseInfo.causes} />
                            </section>

                            {/* TREATMENT */}
                            <section className="disease-section treatment-section">
                              <h3>Recommended Treatment</h3>
                              <InfoList
                                items={diseaseInfo.treatment}
                                ordered
                              />
                            </section>

                            {/* PREVENTION */}
                            <section className="disease-section prevention-section">
                              <h3>Prevention Tips</h3>
                              <InfoList items={diseaseInfo.prevention} />
                            </section>

                          </div>
                        ) : (
                          <p>
                            Disease information is not available for this class.
                          </p>
                        )}
                      </>
                    )}

                    <p>{result.message}</p>

                    <small>
                      {predictionSuccess
                        ? 'Saved to your diagnosis history. Verify the result against real plant symptoms.'
                        : 'Your uploaded image was saved, but no diagnosis was generated.'}
                    </small>
                  </div>
                )}
              </div>

              {/* TIPS */}
              <aside className="tips">

                <div className="tip-card">
                  <h3>Tips for a clear photo</h3>

                  <ul>
                    <li>
                      Fill the frame with one leaf, in daylight.
                    </li>

                    <li>
                      Hold the camera steady and focus on the affected area.
                    </li>

                    <li>
                      Include both healthy and damaged tissue when possible.
                    </li>
                  </ul>
                </div>

                <div className="tip-card">
                  <h3>Before you analyze</h3>

                  <ul>
                    <li>Use a clear, well-lit image.</li>
                    <li>Avoid blurry photos and heavily obstructed leaves.</li>
                    <li>Confirm the correct leaf image is selected.</li>
                  </ul>
                </div>

                <button
                  className="primary analyze"
                  disabled={!file || busy}
                  onClick={analyze}
                >
                  <Sparkles size={18} />
                  {busy ? 'Analyzing Plant...' : 'Analyze Plant'}
                </button>

              </aside>

            </div>
          </section>
        )}

        {/* HISTORY PAGE */}
        {page === 'History' && (
          <section className="content-page">

            <h1>Diagnosis history</h1>

            <p className="lead">
              Your previous plant scans, saved on this device.
            </p>

            {history.length === 0 ? (
              <div className="empty">
                <History size={34} />
                <b>No history yet</b>
                <span>Your saved scans will appear here.</span>
              </div>
            ) : (
              <div className="history-list">

                {history.map(item => (
                  <article className="history-card" key={item.id}>

                    <img
                      src={getImageUrl(item.image_url)}
                      alt="Plant"
                    />

                    <div>
                      <b>
                        {item.disease?.replaceAll('_', ' ')}
                      </b>

                      <small>
                        {item.created_at
                          ? new Date(item.created_at).toLocaleString()
                          : 'Date unavailable'}
                      </small>

                      <span className="status">
                        {item.status === 'success'
                          ? 'Analysis complete'
                          : 'Analysis unavailable'}
                      </span>

                      {item.confidence && (
                        <small>
                          Confidence: {item.confidence}%
                        </small>
                      )}
                    </div>

                    <button
                      className="icon-btn"
                      onClick={() => removeItem(item.id)}
                      title="Delete"
                    >
                      <Trash2 />
                    </button>

                  </article>
                ))}

              </div>
            )}
          </section>
        )}

        {/* ABOUT PAGE */}
        {page === 'About' && (
          <section className="content-page">

            <h1>About PlantSakhi</h1>

            <p className="lead">
              A friendly plant-health companion to help you
              understand leaf symptoms and care for healthier plants.
            </p>

            <div className="about-card">
              <Sprout size={35} />

              <h2>Grow healthier, one leaf at a time.</h2>

              <p>
                PlantSakhi helps you upload plant photos,
                keep a scan history and ask Shanaya for
                general plant-care guidance.

                Disease predictions are generated using
                a trained MobileNetV2 model covering
                15 plant disease and healthy-leaf classes.
              </p>
            </div>

          </section>
        )}

      </main>

      {/* SHANAYA CHAT BUTTON */}
      <button
        className="chat-fab"
        onClick={() => setChatOpen(!chatOpen)}
      >
        {chatOpen ? <X /> : <MessageCircle />}
        Ask Shanaya
      </button>

      {/* SHANAYA CHAT PANEL */}
      {chatOpen && (
        <div className="chat-panel">

          <div className="chat-head">
            <div className="avatar">♧</div>

            <div>
              <b>Shanaya</b>
              <small>PlantSakhi Assistant · Online</small>
            </div>

            <button onClick={() => setChatOpen(false)}>
              <X />
            </button>
          </div>

          {/* LANGUAGE SELECTOR */}
          <div className="languages">
            {[
              ['hinglish', 'Hinglish'],
              ['hindi', 'Hindi'],
              ['english', 'English']
            ].map(([value, label]) => (
              <button
                key={value}
                className={lang === value ? 'selected' : ''}
                onClick={() => setLang(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* CHAT MESSAGES */}
          <div className="chat-messages">

           
{messages.map((message, index) => (
  <div
    className={`bubble ${message.from}`}
    key={index}
  >
    {message.from === 'bot' ? (
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {message.text}
      </ReactMarkdown>
    ) : (
      message.text
    )}
  </div>
))}


            {chatBusy && (
              <div className="bubble bot">
                Shanaya is typing...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* CHAT INPUT */}
          <form
            className="chat-input"
            onSubmit={e => {
              e.preventDefault();
              sendChat();
            }}
          >
            <input
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Ask Shanaya..."
            />

            <button
              className="send"
              type="submit"
              disabled={chatBusy || !draft.trim()}
            >
              <Send size={19} />
            </button>
          </form>

        </div>
      )}

    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
