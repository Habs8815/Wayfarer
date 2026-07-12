import './App.css';
import './components/Auth.css';
import { useAuth } from './hooks/useAuth';
import AuthScreen from './components/AuthScreen';
import MainApp from './MainApp';
import { isSupabaseConfigured } from './lib/supabaseClient';

export default function App() {
  const { user, loading, signIn, signUp, signOut } = useAuth();

  if (!isSupabaseConfigured) {
    return (
      <div className="auth">
        <div className="auth__card">
          <h1 className="auth__title">Setup needed</h1>
          <p className="auth__subtitle">
            Add your Supabase keys to a <code>.env</code> file (see <code>.env.example</code>)
            and rebuild the app.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="auth">
        <div className="auth__loading">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSignIn={signIn} onSignUp={signUp} />;
  }

  return <MainApp user={user} onSignOut={signOut} />;
}
