import { AuthenticationDetails, CognitoUser, CognitoUserPool } from "amazon-cognito-identity-js";

/** Turns a function that takes a Node-style callback into a promise. */
const promise = (run) =>
  new Promise((resolve, reject) => {
    run((error, result) => (error ? reject(error) : resolve(result)));
  });

export function createAuth({ userPoolId, clientId }) {
  const pool = new CognitoUserPool({ UserPoolId: userPoolId, ClientId: clientId });
  const userNamed = (email) => new CognitoUser({ Username: email, Pool: pool });

  /** Returns the current session and renews it if needed, or null when nobody is signed in. */
  async function session() {
    const user = pool.getCurrentUser();
    if (!user) {
      return null;
    }
    return promise((done) => user.getSession(done)).catch(() => null);
  }

  return {
    register: (email, password) => promise((done) => pool.signUp(email, password, [], null, done)),
    confirm: (email, code) => promise((done) => userNamed(email).confirmRegistration(code, true, done)),
    signIn: (email, password) =>
      new Promise((resolve, reject) => {
        userNamed(email).authenticateUser(new AuthenticationDetails({ Username: email, Password: password }), {
          onSuccess: (result) => resolve(result.getIdToken().payload.email),
          onFailure: reject,
        });
      }),
    signOut: () => pool.getCurrentUser()?.signOut(),
    currentEmail: async () => (await session())?.getIdToken().payload.email ?? null,
    token: async () => (await session())?.getIdToken().getJwtToken() ?? null,
  };
}
