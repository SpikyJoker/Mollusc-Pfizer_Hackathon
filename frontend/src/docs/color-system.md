# Rolsa Technologies Color System Guidelines

## Core Principles

1. **Always use custom theme variables first** - This ensures consistency and proper dark mode support
2. **Never use direct color names** - Instead of `text-blue-500`, use semantic variables like `text-primary-2`
3. **For gray shades, use accent with transparency** - Instead of `text-gray-500`, use `text-accent-500`

## Color Variable Usage

Our color system is built on these primary variables:

- `--primary-1`: Main brand color (Castleton green in light mode, Mint in dark mode)
- `--primary-2`: Secondary brand color (Jungle green in light mode, Aquamarine in dark mode)
- `--secondary`: Complementary color (Dark cyan in light mode, Verdigris in dark mode)
- `--accent`: Contrast color (Charcoal in light mode, Isabeline in dark mode)
- `--background`: Page background (White in light mode, Charcoal in dark mode)
- `--foreground`: Main text color (Charcoal in light mode, Isabeline in dark mode)

## Using Gray Shades

We've replaced traditional gray shades with accent color at different opacity levels:

```jsx
// DON'T use:
<div className="text-gray-500 bg-gray-100 border-gray-300">...</div>

// DO use:
<div className="text-accent-500 bg-accent-100 border-accent-300">...</div>
```

Our system provides predefined classes from `accent-50` to `accent-900` that work in both light and dark modes.

## Helper Functions

Use the `replaceGrayWithAccent` function to convert legacy gray classes:

```jsx
import { replaceGrayWithAccent } from '@/theme';

const className = replaceGrayWithAccent("text-gray-500 bg-gray-100");
// Results in: "text-accent-500 bg-accent-100"
```

## Dark Mode Testing

Always test your components in both light and dark modes to ensure proper contrast and readability. Toggle dark mode using the settings panel or the theme utility:

```jsx
import { setTheme } from '@/theme';

// To enable dark mode
setTheme('dark');

// To enable light mode
setTheme('light');

// To use system preference
setTheme('system');
```
