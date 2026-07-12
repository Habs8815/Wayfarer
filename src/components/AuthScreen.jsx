import { useState } from 'react';

export default function AuthScreen({ onSignIn, onSignUp }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'signup';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim()) { setError('Enter your email.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }

    setBusy(true);
    try {
      const fn = isSignup ? onSignUp : onSignIn;
      const { error: authError, data } = await fn(email.trim(), password);
      if (authError) {
        setError(authError.message);
      } else if (isSignup && data?.user && !data.session) {
        // Email confirmation is on — user must verify before logging in
        setNotice('Check your email to confirm your account, then sign in.');
        setMode('signin');
      }
      // On success with a session, the auth listener switches the view automatically
    } catch (err) {
      setError(err.message ?? 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <div className="auth__brand-icon" aria-hidden="true">✈</div>
          <span className="auth__brand-name">Wayfarer</span>
        </div>

        <h1 className="auth__title">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="auth__subtitle">
          {isSignup
            ? 'Track your travels across every device.'
            : 'Sign in to see your travels.'}
        </p>

        <form className="auth__form" onSubmit={handleSubmit}>
          <label className="auth__field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoCapitalize="none"
            />
          </label>

          <label className="auth__field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
            />
          </label>

          {error && <p className="auth__error">{error}</p>}
          {notice && <p className="auth__notice">{notice}</p>}

          <button type="submit" className="auth__submit" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth__switch">
          {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="auth__switch-btn"
            onClick={() => { setMode(isSignup ? 'signin' : 'signup'); setError(''); setNotice(''); }}
          >
            {isSignup ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  );
}
