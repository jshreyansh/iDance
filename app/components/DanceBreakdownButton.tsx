import React from 'react'
import { View, TouchableOpacity, StyleSheet, Modal, ActivityIndicator } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { useDanceBreakdown } from '@/hooks/useDanceBreakdown'
import { DanceBreakdownErrorModal } from './DanceBreakdownErrorModal'

interface DanceBreakdownButtonProps {
  videoUrl?: string
  disabled?: boolean
}

export const DanceBreakdownButton: React.FC<DanceBreakdownButtonProps> = ({ 
  videoUrl, 
  disabled = false 
}) => {
  const { theme } = useAppTheme()
  const {
    breakdownLoading,
    screenLoading,
    analysisProgress,
    analysisMessageIndex,
    analysisMessages,
    jobStatusText,
    showErrorModal,
    errorMessage,
    handleBreakdown,
    closeErrorModal,
  } = useDanceBreakdown()

  const isDisabled = disabled || !videoUrl || breakdownLoading

  const onPress = () => {
    if (videoUrl) {
      handleBreakdown(videoUrl)
    }
  }

  return (
    <>
      {/* Dance Breakdown Button */}
      {videoUrl && (
        <View style={styles.breakdownContainer}>
          <TouchableOpacity 
            onPress={onPress}
            disabled={isDisabled}
            style={[styles.breakdownButton, { 
              borderColor: isDisabled ? theme.colors.textDim : theme.colors.tint,
              backgroundColor: isDisabled ? theme.colors.palette.neutral100 : `${theme.colors.tint}10`
            }]}
          >
            <Icon 
              icon="view" 
              size={18} 
              color={isDisabled ? theme.colors.textDim : theme.colors.tint} 
            />
            <Text style={[
              styles.breakdownButtonText, 
              { 
                color: isDisabled ? theme.colors.textDim : theme.colors.tint,
                marginLeft: 6
              }
            ]}>
              {breakdownLoading ? "Analyzing..." : "Dance Breakdown"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Screen Loading Modal for Breakdown */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={[styles.screenLoadingOverlay, { backgroundColor: 'rgba(0,0,0,0.6)' }]}>
          <View style={[styles.screenLoadingContent, { 
            backgroundColor: theme.colors.background,
            borderRadius: 16,
            padding: 32,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
            minWidth: 280,
            maxWidth: 320,
          }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            
            <Text style={[styles.screenLoadingTitle, { 
              color: theme.colors.text,
              fontSize: 20,
              fontWeight: 'bold',
              marginTop: 24,
              marginBottom: 8,
              textAlign: 'center',
            }]}>
              Analyzing Dance Moves
            </Text>
            
            <Text style={[styles.screenLoadingSubtitle, { 
              color: theme.colors.textDim,
              fontSize: 14,
              textAlign: 'center',
              marginBottom: 24,
              lineHeight: 20,
            }]}>
              {jobStatusText || analysisMessages[analysisMessageIndex]}
            </Text>
            
            <View style={[styles.analysisProgressContainer, { 
              width: '100%',
              marginBottom: 16,
              backgroundColor: theme.colors.palette.neutral200,
              borderRadius: 8,
              height: 8,
              overflow: 'hidden',
            }]}>
              <View style={[styles.analysisProgressBar, {
                width: `${analysisProgress}%`,
                backgroundColor: theme.colors.tint,
                height: '100%',
                borderRadius: 8,
              }]} />
            </View>
            
            <Text style={[styles.analysisProgressText, { 
              color: theme.colors.textDim,
              fontSize: 12,
              textAlign: 'center',
            }]}>
              {Math.round(analysisProgress)}% complete
            </Text>
          </View>
        </View>
      </Modal>

      {/* Error Modal */}
      <DanceBreakdownErrorModal
        visible={showErrorModal}
        onClose={closeErrorModal}
        errorMessage={errorMessage}
      />
    </>
  )
}

const styles = StyleSheet.create({
  breakdownContainer: {
    marginTop: 12,
    paddingHorizontal: 4,
  },
  breakdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  breakdownButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Screen loading modal styles
  screenLoadingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenLoadingContent: {
    // Styles applied inline for theme compatibility
  },
  screenLoadingTitle: {
    // Styles applied inline for theme compatibility
  },
  screenLoadingSubtitle: {
    // Styles applied inline for theme compatibility
  },
  analysisProgressContainer: {
    // Styles applied inline for theme compatibility
  },
  analysisProgressBar: {
    // Styles applied inline for theme compatibility
  },
  analysisProgressText: {
    // Styles applied inline for theme compatibility
  },
})
