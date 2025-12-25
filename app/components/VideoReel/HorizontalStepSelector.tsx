import React, { useCallback } from 'react'
import { View, ScrollView, TouchableOpacity, Text, StyleSheet } from 'react-native'
import type { Theme } from '@/theme/types'

interface Step {
  step_number: number
  step_name: string
  start_timestamp: string
  end_timestamp: string
  start_time?: number
  end_time?: number
}

interface HorizontalStepSelectorProps {
  steps: Step[]
  selectedSteps: number[]
  onStepsSelect: (stepNumbers: number[]) => void
  theme: Theme
}

export const HorizontalStepSelector: React.FC<HorizontalStepSelectorProps> = ({
  steps,
  selectedSteps,
  onStepsSelect,
  theme,
}) => {
  // Check if a step is selected
  const isStepSelected = useCallback((stepNumber: number) => {
    return selectedSteps.includes(stepNumber)
  }, [selectedSteps])

  // Check if a step is adjacent to the current selection
  const isAdjacentToSelection = useCallback((stepNumber: number) => {
    if (selectedSteps.length === 0) return true
    
    const sorted = [...selectedSteps].sort((a, b) => a - b)
    const min = sorted[0]
    const max = sorted[sorted.length - 1]
    
    // Check if step is immediately before or after the selection range
    return stepNumber === min - 1 || stepNumber === max + 1
  }, [selectedSteps])

  // Handle step selection with smart behavior
  const handleStepPress = useCallback((stepNumber: number) => {
    const isSelected = isStepSelected(stepNumber)
    
    if (isSelected) {
      // Unselect the step
      const newSelection = selectedSteps.filter(s => s !== stepNumber)
      onStepsSelect(newSelection)
    } else {
      // Check if this step is adjacent to current selection
      if (selectedSteps.length === 0 || isAdjacentToSelection(stepNumber)) {
        // Add to selection (extend range)
        const newSelection = [...selectedSteps, stepNumber].sort((a, b) => a - b)
        onStepsSelect(newSelection)
      } else {
        // Replace selection with this step (start new range)
        onStepsSelect([stepNumber])
      }
    }
  }, [selectedSteps, isStepSelected, isAdjacentToSelection, onStepsSelect])

  if (!steps || steps.length === 0) {
    return null
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {steps.map((step) => {
          const stepNumber = step.step_number
          const selected = isStepSelected(stepNumber)
          
          return (
            <TouchableOpacity
              key={stepNumber}
              onPress={() => handleStepPress(stepNumber)}
              activeOpacity={0.7}
              style={[
                styles.stepButton,
                {
                  backgroundColor: selected ? theme.colors.tint : 'rgba(255, 255, 255, 0.15)',
                  borderColor: selected ? theme.colors.tint : 'rgba(255, 255, 255, 0.3)',
                }
              ]}
            >
              <Text
                style={[
                  styles.stepText,
                  {
                    color: selected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.9)',
                    fontWeight: selected ? '700' : '600',
                  }
                ]}
              >
                {stepNumber}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingVertical: 8,
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  stepButton: {
    minWidth: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  stepText: {
    fontSize: 16,
  },
})

