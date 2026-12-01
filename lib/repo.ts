// Plain module (no "use client"), so server components can read it as a string.
// Importing a non-component export from a "use client" file in a server component
// gives a client reference, not the value: that broke every GitHub link on /judge.
export const REPO_URL = "https://github.com/nguyenkhangph/reponecromancer";
