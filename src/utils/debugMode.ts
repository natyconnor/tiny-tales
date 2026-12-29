/** On in local development, and anywhere the page is opened with ?debug=1. */
export const DEBUG_ENABLED =
  import.meta.env.DEV ||
  new URLSearchParams(window.location.search).get("debug") === "1";
