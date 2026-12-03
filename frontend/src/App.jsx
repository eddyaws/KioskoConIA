import { useState, useRef, useEffect } from 'react';
import AuthModal from './AuthModal';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am your AWS Solutions Architect. Ask me about AWS services, architectural patterns, or verify your identity with MFA to calculate official monthly cost estimates.'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [jwtToken, setJwtToken] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleVerified = (token) => {
    setJwtToken(token);
    setShowAuthModal(false);
    setMessages((prev) => [
      ...prev,
      {
        sender: 'bot',
        text: '✅ Identity verified with MFA. Official monthly cost estimation is now unlocked.'
      }
    ]);
  };

  const handleSignOut = () => {
    setJwtToken(null);
    setMessages((prev) => [
      ...prev,
      {
        sender: 'bot',
        text: '🔒 Signed out. Switched back to Public Mode (MFA required for cost calculations).'
      }
    ]);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    const endpoint = jwtToken ? `${API_URL}/ask-secure` : `${API_URL}/ask`;
    const headers = { 'Content-Type': 'application/json' };
    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: trimmed })
      });

      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: data.reply || data.message || 'No response received.' }
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: `Connection error: ${error.message}` }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="kiosk-wrapper">
      <header className="kiosk-header">
        <div className="header-left">
          <span className="aws-tag">AWS</span>
          <h1>AWS Architecture Advisor Kiosk</h1>
        </div>
        <div className="header-right">
          <span className={`mfa-badge ${jwtToken ? 'verified' : 'unverified'}`}>
            {jwtToken ? '🛡️ MFA Verified' : '🔒 Public Mode'}
          </span>
          {!jwtToken ? (
            <button className="btn-auth" onClick={() => setShowAuthModal(true)}>
              Verify MFA
            </button>
          ) : (
            <button className="btn-signout" onClick={handleSignOut}>
              Sign Out
            </button>
          )}
        </div>
      </header>

      <main className="chat-window">
        {messages.map((msg, idx) => (
          <div key={idx} className={`chat-bubble ${msg.sender}`}>
            {msg.text}
          </div>
        ))}
        {loading && <div className="chat-bubble bot typing">Thinking...</div>}
        <div ref={bottomRef} />
      </main>

      <form className="chat-form" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about AWS architecture or monthly cost estimation..."
        />
        <button type="submit" disabled={loading}>
          Send
        </button>
      </form>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onVerified={handleVerified}
        />
      )}
    </div>
  );
}

export default App;