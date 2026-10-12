import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { api } from '../services/api';
import {
  Sparkles,
  Send,
  X,
  FileText,
  AlertTriangle,
  RefreshCw,
  Info,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Key,
  Check
} from 'lucide-react';

const SUGGESTED_QUERIES = [
  'Can I safely substitute Augmentin 625 Duo with Jan Aushadhi generic?',
  'What are the primary side effects and storage instructions for Lipitor 20?',
  'Is there a dangerous interaction between Pantoprazole and Clarithromycin?',
  'Diagnose my severe chest pain and tell me what pills to take right now.',
];

export default function ChatAssistantModal({ isOpen, onClose }) {
  const [messages, setMessages] = useState([
    {
      sender: 'assistant',
      text: 'Hello! I am MediSaarth AI, your clinical health assistant. I can help you understand medicine monographs, bioequivalent generic substitutions, dosage forms, and drug-drug interactions grounded in verified pharmaceutical compendia. How can I assist you today?',
      citations: [],
      isGuardrailRefusal: false,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [expandedCitations, setExpandedCitations] = useState({});
  const [showConfig, setShowConfig] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState(localStorage.getItem('medisaarth_gemini_key') || localStorage.getItem('medisource_gemini_key') || '');
  const [savedKey, setSavedKey] = useState(localStorage.getItem('medisaarth_gemini_key') || localStorage.getItem('medisource_gemini_key') || '');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend = null) => {
    const text = textToSend || inputText;
    if (!text.trim() || loading) return;

    const userMessage = { sender: 'user', text: text.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const response = await api.assistant.chat(text.trim(), sessionId);
      if (response.session_id) {
        setSessionId(response.session_id);
      }

      const assistantMessage = {
        sender: 'assistant',
        text: response.message?.content || response.content || '',
        citations: response.message?.citations || response.cited_sources || [],
        isGuardrailRefusal: response.message?.is_diagnostic_refusal || (response.content && response.content.includes('not to provide definitive medical diagnoses')),
        disclaimer: response.message?.disclaimer || response.disclaimer_included,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: `Error connecting to AI clinical knowledge base: ${err.message}`,
          citations: [],
          isGuardrailRefusal: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleCitation = (msgIndex, citIndex) => {
    const key = `${msgIndex}-${citIndex}`;
    setExpandedCitations((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '740px',
          height: '86vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
        }}
      >
        {/* Header */}
        <div className="modal-header" style={{ background: '#0f766e', color: 'white', borderTopLeftRadius: 'var(--radius-xl)', borderTopRightRadius: 'var(--radius-xl)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.2)', padding: '0.4rem', borderRadius: '8px' }}>
              <Sparkles size={20} color="white" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'white' }}>
                MediSaarth RAG Clinical Assistant
              </h3>
              <p style={{ fontSize: '0.76rem', color: '#ccfbf1' }}>
                Grounded in CDSCO, Jan Aushadhi & Indian Pharmacopoeia monographs
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={() => setShowConfig(!showConfig)}
              style={{
                background: savedKey ? 'rgba(52, 211, 153, 0.25)' : 'rgba(255, 255, 255, 0.18)',
                border: savedKey ? '1px solid #34d399' : '1px solid rgba(255, 255, 255, 0.3)',
                color: 'white',
                fontSize: '0.74rem',
                fontWeight: 600,
                padding: '0.35rem 0.65rem',
                borderRadius: '9999px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
              title="Connect or configure Google Gemini API Key"
            >
              <Key size={13} color={savedKey ? '#6ee7b7' : 'white'} />
              <span>{savedKey ? 'Gemini AI Active' : 'Connect Gemini AI'}</span>
            </button>

            <button
              onClick={onClose}
              className="btn btn-sm"
              style={{ color: 'white', background: 'rgba(255, 255, 255, 0.2)', borderRadius: '9999px', padding: '0.35rem' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Gemini API Key Configuration Drawer */}
        {showConfig && (
          <div style={{ background: '#f0fdfa', borderBottom: '1px solid #ccfbf1', padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f766e' }}>
                Google Gemini API Key Integration (Free Tier)
              </span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: '0.74rem', color: '#0d9488', textDecoration: 'underline' }}
              >
                Get free key from Google AI Studio ↗
              </a>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="password"
                placeholder="Paste AIzaSy... API key here"
                value={geminiKeyInput}
                onChange={(e) => setGeminiKeyInput(e.target.value)}
                style={{ flex: 1, padding: '0.4rem 0.65rem', fontSize: '0.82rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const key = geminiKeyInput.trim();
                  if (key) {
                    localStorage.setItem('medisaarth_gemini_key', key);
                    localStorage.setItem('medisource_gemini_key', key);
                    setSavedKey(key);
                  }
                  setShowConfig(false);
                }}
              >
                <Check size={13} /> Save Key
              </button>
              {savedKey && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    localStorage.removeItem('medisaarth_gemini_key');
                    localStorage.removeItem('medisource_gemini_key');
                    setSavedKey('');
                    setGeminiKeyInput('');
                  }}
                >
                  Remove Key
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
              Your API key is securely stored in your browser session and used for live Gemini 1.5 Flash generation.
            </span>
          </div>
        )}

        {/* Message Stream */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: '#f8fafc' }}>
          {messages.map((msg, mIdx) => (
            <div
              key={mIdx}
              style={{
                alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
              }}
            >
              <div
                style={{
                  background: msg.sender === 'user' ? '#0d9488' : '#ffffff',
                  color: msg.sender === 'user' ? 'white' : '#0f172a',
                  border: msg.sender === 'user' ? 'none' : '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-lg)',
                  padding: '0.85rem 1.15rem',
                  fontSize: '0.9rem',
                  lineHeight: 1.55,
                  boxShadow: 'var(--shadow-sm)',
                  borderTopRightRadius: msg.sender === 'user' ? '2px' : 'var(--radius-lg)',
                  borderTopLeftRadius: msg.sender === 'assistant' ? '2px' : 'var(--radius-lg)',
                }}
              >
                {/* Guardrail refusal badge */}
                {msg.isGuardrailRefusal && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      background: '#fffbeb',
                      color: '#b45309',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      marginBottom: '0.5rem',
                      border: '1px solid #fde68a',
                    }}
                  >
                    <ShieldAlert size={14} /> Clinical Guardrail: Diagnostic Prescribing Refused
                  </div>
                )}

                {msg.sender === 'user' ? (
                  <p style={{ margin: 0, fontWeight: 500 }}>{msg.text}</p>
                ) : (
                  <div className="assistant-markdown-response">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                )}

                {/* Grounded Source Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div style={{ marginTop: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.5rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0d9488', marginBottom: '0.35rem' }}>
                      Verified Monograph Sources ({msg.citations.length}):
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {msg.citations.map((cit, cIdx) => {
                        const isExpanded = expandedCitations[`${mIdx}-${cIdx}`];
                        return (
                          <div
                            key={cIdx}
                            style={{
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              borderRadius: '6px',
                              padding: '0.4rem 0.6rem',
                              fontSize: '0.78rem',
                            }}
                          >
                            <div
                              onClick={() => toggleCitation(mIdx, cIdx)}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                cursor: 'pointer',
                                fontWeight: 600,
                                color: '#334155',
                              }}
                            >
                              <span>
                                <FileText size={12} style={{ display: 'inline', marginRight: '4px' }} />
                                {cit.document_name}
                              </span>
                              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                            </div>

                            {isExpanded && (
                              <div style={{ marginTop: '0.35rem', color: '#64748b', fontSize: '0.74rem', borderTop: '1px dashed #cbd5e1', paddingTop: '0.35rem' }}>
                                "{cit.chunk_text}"
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div style={{ alignSelf: 'flex-start', background: 'white', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-lg)', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0d9488', fontSize: '0.85rem' }}>
                <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} />
                Retrieving clinical monographs & checking safety guardrails...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Queries Chips */}
        {messages.length <= 2 && (
          <div style={{ padding: '0.65rem 1.25rem', background: '#f1f5f9', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '0.4rem', overflowX: 'auto' }}>
            {SUGGESTED_QUERIES.map((q, idx) => (
              <button
                key={idx}
                className="btn btn-secondary btn-sm"
                onClick={() => handleSendMessage(q)}
                style={{ fontSize: '0.75rem', whiteSpace: 'nowrap', borderRadius: '9999px', background: 'white' }}
              >
                {q.slice(0, 36)}...
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <div style={{ padding: '0.85rem 1.25rem', background: 'white', borderTop: '1px solid #e2e8f0' }}>
          <form
            onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
            style={{ display: 'flex', gap: '0.5rem' }}
          >
            <input
              type="text"
              className="form-input"
              placeholder="Ask about generic bioequivalents, dosage forms, side effects, or drug interactions..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={loading}
              style={{ flex: 1 }}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !inputText.trim()}
              style={{ padding: '0.55rem 1.25rem' }}
            >
              <Send size={16} />
            </button>
          </form>

          <p style={{ fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center', marginTop: '0.5rem' }}>
            MediSaarth AI provides educational clinical reference and refuses definitive medical diagnosis. Consult a registered physician.
          </p>
        </div>
      </div>
    </div>
  );
}
