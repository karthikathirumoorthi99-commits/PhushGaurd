
const FIREBASE_API_KEY =  "AIzaSyAZt3x7gYEdLjO78N6lOBrTYdjCPBGIQxc";
const PROJECT_ID = "phishgaurd-c1db1";

let firebaseToken = null;

async function getFirebaseToken() {
  if (firebaseToken) return firebaseToken;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true })
    }
  );

  if (!response.ok) {
    throw new Error("Firebase anonymous authentication failed");
  }

  const data = await response.json();
  firebaseToken = data.idToken;
  return firebaseToken;
}

window.getReportedQRs = async function () {
  const token = await getFirebaseToken();

  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/qrReports`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    throw new Error("Unable to fetch Firebase QR reports");
  }

  const data = await response.json();

  return (data.documents || []).map(document => ({
    document
  }));
};
