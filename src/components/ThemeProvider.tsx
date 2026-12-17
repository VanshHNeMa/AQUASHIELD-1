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

  // Apply CSS custom properties so components using CSS variables
  // have consistent values for light and dark themes.
  useEffect(() => {
    const root = document.documentElement;
    const applyVars = (dark: boolean) => {
      if (dark) {
        root.style.setProperty('--primary-color', '#60A5FA');
        root.style.setProperty('--border-color', '#38383F');
        root.style.setProperty('--card-bg', '#252529');
        root.style.setProperty('--text-color', '#F5F5F7');
        root.style.setProperty('--text-secondary', '#A1A1AA');
      } else {
        root.style.setProperty('--primary-color', '#31566F');
        root.style.setProperty('--border-color', '#DCE4EA');
        root.style.setProperty('--card-bg', '#FFFFFF');
        root.style.setProperty('--text-color', '#263746');
        root.style.setProperty('--text-secondary', '#667784');
      }
    };

    applyVars(isDark);
  }, [isDark]);

  const themeConfig = {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: isDark ? '#60A5FA' : '#31566F',
      colorInfo: isDark ? '#60A5FA' : '#66849A',
      colorSuccess: isDark ? '#4ADE80' : '#31566F',
      colorWarning: isDark ? '#FACC15' : '#F4C66A',
      colorError: isDark ? '#FB7185' : '#F17C85',
      borderRadius: 8,
      fontSize: 14,
      fontFamily: "'Inter', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      colorBgLayout: isDark ? '#121212' : '#F5F7F9',
      colorBgContainer: isDark ? '#252529' : '#FFFFFF',
      colorBgElevated: isDark ? '#2C2C30' : '#FFFFFF',
      colorBorder: isDark ? '#38383F' : '#DCE4EA',
      colorBorderSecondary: isDark ? '#38383F' : '#DCE4EA',
      colorText: isDark ? '#F5F5F7' : '#263746',
      colorTextHeading: isDark ? '#F5F5F7' : '#263746',
      colorTextSecondary: isDark ? '#A1A1AA' : '#667784',
      ...(isDark
        ? {}
        : {
            colorPrimaryHover: '#66849A',
            colorLink: '#31566F',
            colorLinkHover: '#66849A',
            colorBgTextHover: '#E5EBF0',
            controlItemBgActive: '#E5EBF0',
            controlItemBgHover: '#F5F7F9',
          }),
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