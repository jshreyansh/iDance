import React, { createContext, useContext, useState, ReactNode } from 'react'

type DesktopNavigationContextType = {
  activeTab: string
  setActiveTab: (tab: string) => void
  currentScreen: string
  navigate: (screen: string, params?: any) => void
  goBack: () => void
  navigationParams: any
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
  const [currentScreen, setCurrentScreen] = useState('main')
  const [navigationParams, setNavigationParams] = useState<any>(null)
  const [screenStack, setScreenStack] = useState<Array<{ screen: string; params?: any }>>([])

  const navigate = (screen: string, params?: any) => {
    setScreenStack(prev => [...prev, { screen: currentScreen, params: navigationParams }])
    setCurrentScreen(screen)
    setNavigationParams(params)
  }

  const goBack = () => {
    if (screenStack.length > 0) {
      const previousScreen = screenStack[screenStack.length - 1]
      setScreenStack(prev => prev.slice(0, -1))
      setCurrentScreen(previousScreen.screen)
      setNavigationParams(previousScreen.params)
    }
  }

  return (
    <DesktopNavigationContext.Provider value={{ 
      activeTab, 
      setActiveTab, 
      currentScreen, 
      navigate, 
      goBack, 
      navigationParams 
    }}>
      {children}
    </DesktopNavigationContext.Provider>
  )
} 