import React from 'react'
import { View, ScrollView, TouchableOpacity, ViewStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { DanceStyleTab } from '@/types/danceLibrary.types'

interface DanceStyleTabBarProps {
  tabs: DanceStyleTab[]
  activeTabId: string
  onTabPress: (tabId: string) => void
  style?: ViewStyle
}

export const DanceStyleTabBar: React.FC<DanceStyleTabBarProps> = ({
  tabs,
  activeTabId,
  onTabPress,
  style
}) => {
  const { theme: { colors, spacing, typography } } = useAppTheme()

  return (
    <View style={[
      {
        backgroundColor: colors.background,
        borderBottomWidth: 1,
        borderBottomColor: colors.separator,
      },
      style
    ]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.md,
        }}
      >
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              marginRight: spacing.sm,
              borderRadius: 20,
              backgroundColor: activeTabId === tab.id ? colors.tint : 'transparent',
              flexDirection: 'row',
              alignItems: 'center',
              minWidth: 80,
              justifyContent: 'center',
            }}
            onPress={() => onTabPress(tab.id)}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name={tab.icon as any}
              size={16}
              color={activeTabId === tab.id ? 'white' : colors.text}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={{
                fontSize: 14,
                fontWeight: activeTabId === tab.id ? 'bold' : '500',
                color: activeTabId === tab.id ? 'white' : colors.text,
              }}
              numberOfLines={1}
            >
              {tab.title}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  )
} 