import React, { createContext, useContext, useState, ReactNode } from 'react'

type DesktopNavigationContextType = {
  activeTab: string
  setActiveTab: (tab: string) => void
}

const DesktopNavigationContext = createContext<DesktopNavigationContextType | null>(null)

export const useDesktopNavigation = () => {
  const context = useContext(DesktopNavigationContext)
  if (!context) {
    throw new Error('useDesktopNavigation must be used within a DesktopNavigationProvider')
  }
  return context
}

interface DesktopNavigationProviderProps {
  children: ReactNode
}

export const DesktopNavigationProvider: React.FC<DesktopNavigationProviderProps> = ({ children }) => {
  const [activeTab, setActiveTab] = useState('Home')

  return (
    <DesktopNavigationContext.Provider value={{ activeTab, setActiveTab }}>
      {children}
    </DesktopNavigationContext.Provider>
  )
} 