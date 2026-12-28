import { useState } from "react";

const TEXT = {
  signIn: { button: "Sign In", busy: "Signing in...", question: "Don't have an account?", other: "Create one" },
  register: { button: "Create Account", busy: "Creating...", question: "Already have an account?", other: "Sign in" },
};

export default function SignIn({ auth, onSignedIn }) {
  const [mode, setMode] = useState("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const signIn = async () => onSignedIn(await auth.signIn(email, password));
  const actions = {
    async signIn() {
      try {
        await signIn();
      } catch (error) {
        if (error.code !== "UserNotConfirmedException") {
          throw error;
        }
        setMode("confirm");
      }
    },
    async register() {
      await auth.register(email, password);
      setMode("confirm");
    },
    async confirm() {
      await auth.confirm(email, code.trim());
      await signIn();
    },
  };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await actions[mode]();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand-mark">PR</div>
        <h1>Portfolio Rebalancer</h1>
        <p className="auth-subtitle">Monitor and rebalance your investments.</p>

        <form className="auth-form" onSubmit={submit}>
          {mode === "confirm" ? (
            <>
              <p>Enter the verification code sent to {email}.</p>
              <label htmlFor="code">Verification code</label>
              <input
                id="code"
                required
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </>
          ) : (
            <>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}
          {message && (
            <p className="warning-message" role="alert">
              {message}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {mode === "confirm" ? "Verify Email" : TEXT[mode][busy ? "busy" : "button"]}
          </button>
        </form>

        {mode !== "confirm" && (
          <div className="auth-switch">
            {TEXT[mode].question}
            <button type="button" onClick={() => setMode(mode === "signIn" ? "register" : "signIn")}>
              {TEXT[mode].other}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
