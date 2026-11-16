export function getTheme(): "dark" | "light" {
  // Check localStorage first
  if (localStorage.theme === "dark") {
    return "dark";
  } else if (localStorage.theme === "light") {
    return "light";
  } else {
    // If no localStorage setting, use system preference
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
}

export function setTheme(theme: "dark" | "light" | "system"): void {
  if (theme === "system") {
    // Remove from localStorage to use system preference
    localStorage.removeItem("theme");
    // Apply based on system preference
    document.documentElement.classList.toggle(
      "dark",
      window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  } else {
    // Set explicit preference in localStorage
    localStorage.theme = theme;
    // Apply the theme
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}

// Initialize theme on page load
document.documentElement.classList.toggle(
  "dark",
  localStorage.theme === "dark" ||
    (!("theme" in localStorage) &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
);

/**
 * Helper function to replace gray classes with appropriate accent opacity classes
 * Usage: replaceGrayWithAccent("text-gray-500") => "text-accent-500"
 */
export function replaceGrayWithAccent(className: string): string {
  return className.replace(/\b(text|bg|border)-gray-(\d+)\b/g, "$1-accent-$2");
}
