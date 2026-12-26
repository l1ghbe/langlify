const KEY = "had-account";

/** Somebody has signed in here before, so the next visit starts with "Sign in" and not "Sign up". */
export function hadAccount() {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    // Storage can be closed by the browser. Then everybody looks new.
    return false;
  }
}

export function rememberAccount() {
  try {
    localStorage.setItem(KEY, "yes");
  } catch {
    // Not important enough to tell the user.
  }
}
