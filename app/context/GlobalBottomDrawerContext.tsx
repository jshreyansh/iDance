import React, { createContext, useContext, useRef, ReactNode } from 'react'
import { GlobalBottomDrawerRef } from '@/components/GlobalBottomDrawer'

interface GlobalBottomDrawerContextType {
  drawerRef: React.RefObject<GlobalBottomDrawerRef>
}

const GlobalBottomDrawerContext = createContext<GlobalBottomDrawerContextType | undefined>(undefined)

export const useGlobalBottomDrawer = () => {
  const context = useContext(GlobalBottomDrawerContext)
  if (!context) {
    throw new Error('useGlobalBottomDrawer must be used within a GlobalBottomDrawerProvider')
  }
  return context
}

export const GlobalBottomDrawerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const drawerRef = useRef<GlobalBottomDrawerRef>(null)

  return (
    <GlobalBottomDrawerContext.Provider value={{ drawerRef }}>
      {children}
    </GlobalBottomDrawerContext.Provider>
  )
} 