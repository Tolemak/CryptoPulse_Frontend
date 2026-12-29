import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from './ThemeContext';

const renderProvider = () => render(<ThemeProvider><span>inside</span></ThemeProvider>);
const shownTheme = () => document.documentElement.getAttribute('data-theme');
const chooseOtherTheme = () => {
  const theme = shownTheme() === 'dark' ? 'light' : 'dark';
  act(() => {
    document.body.dispatchEvent(new CustomEvent('tolemak-theme', { detail: { theme }, bubbles: true, cancelable: true }));
  });
  return theme;
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

afterEach(cleanup);

describe('ThemeProvider', () => {
  it('falls back to light when nothing is stored and the OS has no preference', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));

    renderProvider();

    expect(shownTheme()).toBe('light');
    vi.unstubAllGlobals();
  });

  it('follows a stored choice over the OS preference', () => {
    localStorage.setItem('theme', 'dark');
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));

    renderProvider();

    expect(shownTheme()).toBe('dark');
    vi.unstubAllGlobals();
  });

  it('picks up a dark OS preference when nothing is stored', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));

    renderProvider();

    expect(shownTheme()).toBe('dark');
    vi.unstubAllGlobals();
  });

  it('persists the chosen theme and reflects it on the document', () => {
    renderProvider();

    const chosen = chooseOtherTheme();

    expect(shownTheme()).toBe(chosen);
    expect(localStorage.getItem('theme')).toBe(chosen);
  });

  it('keeps working when storage access throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    renderProvider();
    const chosen = chooseOtherTheme();

    expect(shownTheme()).toBe(chosen);
    vi.restoreAllMocks();
  });

  it('renders its children', () => {
    const { getByText } = renderProvider();

    expect(getByText('inside')).toBeDefined();
  });
});
