import React, { createContext, useContext, useState, useEffect } from 'react';
import { ConfigProvider, theme } from 'antd';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('paanicare-theme');
    if (savedTheme) {
      setIsDark(savedTheme === 'dark');
    } else {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setIsDark(prefersDark);
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = !isDark;
    setIsDark(newTheme);
    localStorage.setItem('paanicare-theme', newTheme ? 'dark' : 'light');
    
    // Update CSS custom properties
    const root = document.documentElement;
    if (newTheme) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.setAttribute('data-theme', 'light');
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Apply CSS custom properties so components using CSS variables (e.g. Dashboard.css)
  // have consistent values for light and dark themes.
  useEffect(() => {
    const root = document.documentElement;
    const applyVars = (dark: boolean) => {
      if (dark) {
        root.style.setProperty('--primary-color', '#1890ff');
        root.style.setProperty('--border-color', '#303030');
        root.style.setProperty('--card-bg', '#1f1f1f');
        root.style.setProperty('--text-color', '#f0f0f0');
        root.style.setProperty('--text-secondary', '#8c8c8c');
      } else {
        root.style.setProperty('--primary-color', '#1890ff');
        root.style.setProperty('--border-color', '#f0f0f0');
        root.style.setProperty('--card-bg', '#ffffff');
        root.style.setProperty('--text-color', '#000000');
        root.style.setProperty('--text-secondary', '#666666');
      }
    };

    applyVars(isDark);
  }, [isDark]);

  const themeConfig = {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: '#1890ff',
      borderRadius: 6,
      fontSize: 14,
      colorBgContainer: isDark ? '#1f1f1f' : '#ffffff',
      colorBgElevated: isDark ? '#262626' : '#ffffff',
      colorText: isDark ? '#ffffff' : '#000000',
      colorTextSecondary: isDark ? '#bfbfbf' : '#666666',
    },
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <ConfigProvider theme={themeConfig}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
};