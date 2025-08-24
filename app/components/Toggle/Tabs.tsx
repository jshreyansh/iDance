import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native'
import { useAppTheme } from '@/theme/context'

export interface TabsProps {
  tabs: string[]
  current: number
  onTabPress: (index: number) => void
  style?: ViewStyle
}

export const Tabs: React.FC<TabsProps> = ({ tabs, current, onTabPress, style }) => {
  const { theme } = useAppTheme()
  return (
    <View style={[styles.container, style, { backgroundColor: theme.colors.background ,marginHorizontal:6,borderRadius:12 }]}> 
      {tabs.map((tab, idx) => (
        <TouchableOpacity
          key={tab}
          style={[styles.tab, idx === current && { backgroundColor: theme.colors.tint  }]} 
          onPress={() => onTabPress(idx)}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, { color: idx === current ? '#fff' : theme.colors.text }]}>{tab}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
    marginVertical: 12,
    borderWidth: 0.3,
    borderColor: 'grey',
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
}) 