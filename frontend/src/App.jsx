import { useCallback, useEffect, useMemo, useState } from "react";
import { createApi } from "./api";
import Dashboard from "./components/Dashboard";
import SignIn from "./components/SignIn";

export default function App({ auth, apiUrl }) {
  /** undefined while checking, null when signed out. */
  const [email, setEmail] = useState(undefined);

  const signOut = useCallback(() => {
    auth.signOut();
    setEmail(null);
  }, [auth]);
  const api = useMemo(() => createApi(apiUrl, auth.token, signOut), [apiUrl, auth, signOut]);

  useEffect(() => {
    auth.currentEmail().then(setEmail);
  }, [auth]);

  if (email === undefined) {
    return null;
  }
  return email ? (
    <Dashboard api={api} email={email} onSignOut={signOut} />
  ) : (
    <SignIn auth={auth} onSignedIn={setEmail} />
  );
}
