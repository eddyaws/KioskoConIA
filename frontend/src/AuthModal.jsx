import { useState } from 'react';
import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoUserAttribute
} from 'amazon-cognito-identity-js';

function getUserPool() {
  const userPoolId = import.meta.env.VITE_USER_POOL_ID;
  const clientId = import.meta.env.VITE_USER_POOL_CLIENT_ID;

  if (!userPoolId || !clientId) {
    throw new Error('Missing VITE_USER_POOL_ID or VITE_USER_POOL_CLIENT_ID in frontend/.env');
  }

  return new CognitoUserPool({
    UserPoolId: userPoolId.trim(),
    ClientId: clientId.trim()
  });
}

export default function AuthModal({ onClose, onVerified }) {
  const [step, setStep] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [cognitoUser, setCognitoUser] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = (e) => {
    e.preventDefault();
    if (!email || !password) {
      setFeedback('Please enter both email and password.');
      return;
    }

    try {
      const pool = getUserPool();
      setLoading(true);
      setFeedback('Creating account...');

      const attributes = [new CognitoUserAttribute({ Name: 'email', Value: email.trim() })];
      pool.signUp(email.trim(), password, attributes, null, (err, result) => {
        setLoading(false);
        if (err) {
          setFeedback(err.message || JSON.stringify(err));
          return;
        }
        setCognitoUser(result.user);
        setCode('');
        setStep('confirm_email');
        setFeedback('Verification code sent to your email inbox.');
      });
    } catch (err) {
      setLoading(false);
      setFeedback(err.message);
    }
  };

  const handleConfirmEmail = (e) => {
    e.preventDefault();
    if (!code) return;
    setLoading(true);
    cognitoUser.confirmRegistration(code.trim(), true, (err) => {
      setLoading(false);
      if (err) {
        setFeedback(err.message);
        return;
      }
      setCode('');
      setStep('login');
      setFeedback('Email confirmed! Now click Sign In to configure your MFA.');
    });
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (!email || !password) {
      setFeedback('Please enter your email and password.');
      return;
    }

    try {
      const pool = getUserPool();
      setLoading(true);
      setFeedback('Signing in...');

      const authDetails = new AuthenticationDetails({
        Username: email.trim(),
        Password: password
      });

      const user = new CognitoUser({
        Username: email.trim(),
        Pool: pool
      });
      setCognitoUser(user);

      user.authenticateUser(authDetails, {
        onSuccess: (session) => {
          setLoading(false);
          onVerified(session.getIdToken().getJwtToken());
        },
        onFailure: (err) => {
          setLoading(false);
          setFeedback(err.message);
        },
        mfaSetup: () => {
          user.associateSoftwareToken({
            associateSecretCode: (secretCode) => {
              setLoading(false);
              setTotpSecret(secretCode);
              setCode('');
              setStep('setup_totp');
              setFeedback('Add this setup key to Google Authenticator or Microsoft Authenticator.');
            },
            onFailure: (err) => {
              setLoading(false);
              setFeedback(err.message);
            }
          });
        },
        totpRequired: () => {
          setLoading(false);
          setCode('');
          setStep('mfa_challenge');
          setFeedback('Enter the 6-digit code from your authenticator app.');
        }
      });
    } catch (err) {
      setLoading(false);
      setFeedback(err.message);
    }
  };

  const handleVerifySetupTotp = (e) => {
    e.preventDefault();
    if (!code) return;
    setLoading(true);
    cognitoUser.verifySoftwareToken(code.trim(), 'KioskDevice', {
      onSuccess: (session) => {
        setLoading(false);
        onVerified(session.getIdToken().getJwtToken());
      },
      onFailure: (err) => {
        setLoading(false);
        setFeedback(err.message);
      }
    });
  };

  const handleSubmitMfa = (e) => {
    e.preventDefault();
    if (!code) return;
    setLoading(true);
    cognitoUser.sendMFACode(
      code.trim(),
      {
        onSuccess: (session) => {
          setLoading(false);
          onVerified(session.getIdToken().getJwtToken());
        },
        onFailure: (err) => {
          setLoading(false);
          setFeedback(err.message);
        }
      },
      'SOFTWARE_TOKEN_MFA'
    );
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <button type="button" className="modal-close" onClick={onClose}>×</button>
        <h2>Cognito + MFA Verification</h2>
        <p className="modal-subtitle">
          Required to unlock the official AWS monthly cost estimator.
        </p>

        {step === 'login' && (
          <div className="modal-body">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password (min. 8 chars, Upper, Number, Symbol)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="modal-actions">
              <button type="button" className="btn-primary" onClick={handleLogin} disabled={loading}>
                Sign In
              </button>
              <button type="button" className="btn-secondary" onClick={handleRegister} disabled={loading}>
                Create Account
              </button>
            </div>
          </div>
        )}

        {step === 'confirm_email' && (
          <div className="modal-body">
            <p className="step-info">Enter the 6-digit confirmation code sent to your email:</p>
            <input
              type="text"
              placeholder="Email verification code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="button" className="btn-primary" onClick={handleConfirmEmail} disabled={loading}>
              Confirm Email
            </button>
          </div>
        )}

        {step === 'setup_totp' && (
          <div className="modal-body">
            <p className="step-info">
              Enter this secret key manually in your Authenticator App:
            </p>
            <div className="secret-box">{totpSecret}</div>
            <input
              type="text"
              placeholder="6-digit code from app"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="button" className="btn-primary" onClick={handleVerifySetupTotp} disabled={loading}>
              Enable MFA
            </button>
          </div>
        )}

        {step === 'mfa_challenge' && (
          <div className="modal-body">
            <p className="step-info">Enter the 6-digit code from your Authenticator App:</p>
            <input
              type="text"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="button" className="btn-primary" onClick={handleSubmitMfa} disabled={loading}>
              Verify MFA
            </button>
          </div>
        )}

        {feedback && <p className="modal-feedback">{feedback}</p>}
      </div>
    </div>
  );
}