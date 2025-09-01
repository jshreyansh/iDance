import React, { useState, useEffect } from 'react'
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { trackEvent, trackButtonClick } from '@/services/analytics'

interface AnalyticsEvent {
  id: string
  timestamp: string
  action: string
  category: string
  label?: string
  value?: number
}

export const AnalyticsDebug: React.FC = () => {
  const { themed, theme } = useAppTheme()
  const [events, setEvents] = useState<AnalyticsEvent[]>([])
  const [isVisible, setIsVisible] = useState(false)

  // Only show in development mode
  if (!__DEV__) return null

  const addEvent = (action: string, category: string, label?: string, value?: number) => {
    const newEvent: AnalyticsEvent = {
      id: Date.now().toString(),
      timestamp: new Date().toLocaleTimeString(),
      action,
      category,
      label,
      value,
    }
    setEvents(prev => [newEvent, ...prev.slice(0, 9)]) // Keep last 10 events
  }

  const testTracking = () => {
    // Test various tracking functions
    trackEvent('test_event', 'debug', 'Analytics Debug Test')
    trackButtonClick('Test Button', 'Analytics Debug')
    addEvent('test_event', 'debug', 'Analytics Debug Test')
  }

  const clearEvents = () => {
    setEvents([])
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.toggleButton, themed($toggleButton)]}
        onPress={() => setIsVisible(!isVisible)}
      >
        <Text style={[styles.toggleText, themed($toggleText)]}>
          {isVisible ? 'Hide' : 'Show'} Analytics Debug
        </Text>
      </TouchableOpacity>

      {isVisible && (
        <View style={[styles.debugPanel, themed($debugPanel)]}>
          <View style={styles.header}>
            <Text style={[styles.title, themed($title)]}>Analytics Debug</Text>
            <View style={styles.controls}>
              <TouchableOpacity style={styles.testButton} onPress={testTracking}>
                <Text style={styles.testButtonText}>Test</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.clearButton} onPress={clearEvents}>
                <Text style={styles.clearButtonText}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={styles.eventsList}>
            {events.length === 0 ? (
              <Text style={[styles.noEvents, themed($noEvents)]}>
                No events tracked yet. Click "Test" to generate sample events.
              </Text>
            ) : (
              events.map((event) => (
                <View key={event.id} style={[styles.eventItem, themed($eventItem)]}>
                  <Text style={[styles.eventTime, themed($eventTime)]}>
                    {event.timestamp}
                  </Text>
                  <Text style={[styles.eventAction, themed($eventAction)]}>
                    {event.action}
                  </Text>
                  <Text style={[styles.eventCategory, themed($eventCategory)]}>
                    {event.category}
                  </Text>
                  {event.label && (
                    <Text style={[styles.eventLabel, themed($eventLabel)]}>
                      {event.label}
                    </Text>
                  )}
                  {event.value !== undefined && (
                    <Text style={[styles.eventValue, themed($eventValue)]}>
                      Value: {event.value}
                    </Text>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    zIndex: 1000,
  },
  toggleButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#007AFF',
  },
  toggleText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  debugPanel: {
    position: 'absolute',
    bottom: 60,
    right: 0,
    width: 300,
    maxHeight: 400,
    backgroundColor: 'white',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E7',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
  },
  testButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#34C759',
    borderRadius: 6,
  },
  testButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FF3B30',
    borderRadius: 6,
  },
  clearButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  eventsList: {
    maxHeight: 300,
  },
  noEvents: {
    padding: 16,
    textAlign: 'center',
    color: '#8E8E93',
    fontSize: 14,
  },
  eventItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  eventTime: {
    fontSize: 10,
    color: '#8E8E93',
    marginBottom: 4,
  },
  eventAction: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  eventCategory: {
    fontSize: 12,
    color: '#007AFF',
    marginBottom: 2,
  },
  eventLabel: {
    fontSize: 12,
    color: '#34C759',
    marginBottom: 2,
  },
  eventValue: {
    fontSize: 12,
    color: '#FF9500',
  },
})

// Theme styles
const $toggleButton = (theme: any) => ({
  backgroundColor: theme.colors.primary,
})

const $toggleText = (theme: any) => ({
  color: theme.colors.background,
})

const $debugPanel = (theme: any) => ({
  backgroundColor: theme.colors.background,
  borderColor: theme.colors.border,
})

const $title = (theme: any) => ({
  color: theme.colors.text,
})

const $noEvents = (theme: any) => ({
  color: theme.colors.textDim,
})

const $eventItem = (theme: any) => ({
  borderBottomColor: theme.colors.border,
})

const $eventTime = (theme: any) => ({
  color: theme.colors.textDim,
})

const $eventAction = (theme: any) => ({
  color: theme.colors.text,
})

const $eventCategory = (theme: any) => ({
  color: theme.colors.primary,
})

const $eventLabel = (theme: any) => ({
  color: theme.colors.success,
})

const $eventValue = (theme: any) => ({
  color: theme.colors.warning,
})
