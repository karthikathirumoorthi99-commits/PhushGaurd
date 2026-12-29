
// FIREBASE CONFIGURATION
const firebaseConfig = {
  apiKey: "PASTE_YOUR_FIREBASE_WEB_API_KEY_HERE",
  authDomain: "phishgaurd-c1db1.firebaseapp.com",
  projectId: "phishgaurd-c1db1",
  storageBucket: "phishgaurd-c1db1.firebasestorage.app",
  messagingSenderId: "802913323303",
  appId: "1:802913323303:web:ebd6dd1d4c71751d6fc102"
};


// FETCH PREVIOUSLY REPORTED QR CODES
window.getReportedQRs = async function () {

  try {

    // STEP 1: CHECK CONFIGURATION
    if (
      !firebaseConfig.apiKey ||
      firebaseConfig.apiKey === "PASTE_YOUR_FIREBASE_WEB_API_KEY_HERE"
    ) {
      throw new Error("Firebase API key is missing.");
    }

    // STEP 2: ANONYMOUS AUTHENTICATION
    const authResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${firebaseConfig.apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          returnSecureToken: true
        })
      }
    );

    if (!authResponse.ok) {
      const errorData = await authResponse.json();

      console.error("Firebase Auth Error:", errorData.error?.message);

      throw new Error(
        errorData.error?.message || "Authentication failed."
      );
    }

    const authData = await authResponse.json();

    // STEP 3: GET FIRESTORE REPORTS
    const response = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents:runQuery`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authData.idToken}`
        },
        body: JSON.stringify({
          structuredQuery: {
            from: [
              { collectionId: "qrReports" }
            ]
          }
        })
      }
    );

    if (!response.ok) {
      const errorData = await response.json();

      console.error("Firestore Error:", errorData);

      throw new Error("Could not fetch Firebase reports.");
    }

    const reports = await response.json();

    // STEP 4: SAFE DEBUG DETAILS
    console.log("Total Firebase Reports:", reports.length);

    const reportDetails = reports.map((report, index) => {

      const fields = report.document?.fields || {};
      const savedQR = fields.qrText?.stringValue || "";

      return {
        reportNumber: index + 1,
        documentFound: !!report.document,
        availableFields: Object.keys(fields),
        qrTextFound: savedQR.length > 0,
        qrTextLength: savedQR.length,
        dateFound: !!fields.date,
        reporterUidFound: !!fields.reporterUid,
        status: fields.status?.stringValue || "Not found"
      };
    });

    console.log("Firebase Report Fields:", reportDetails);

    return reports;

  } catch (error) {

    console.error("Firebase Report Fetch Error:", error);

    throw error;
  }
};
