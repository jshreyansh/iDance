import React, { useEffect, useRef, useState } from 'react'
import { View, Animated, Easing, TouchableOpacity, Dimensions, StyleSheet } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Line, Rect, Text as SvgText } from 'react-native-svg'
import { MaterialIcons } from '@expo/vector-icons'

interface HeatmapData {
  date: string
  activitiesCount: number
  isActive: boolean
  caloriesBurned: number
}

interface WeeklyActivityHeatmapProps {
  data: HeatmapData[]
  loading?: boolean
}

export const WeeklyActivityHeatmap: React.FC<WeeklyActivityHeatmapProps> = ({ data, loading }) => {
  const { theme } = useAppTheme()
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null)
  const animatedValue = useRef(new Animated.Value(0)).current
  const pathAnimatedValue = useRef(new Animated.Value(0)).current
  const loadingSpinnerRotation = useRef(new Animated.Value(0)).current

  // Graph dimensions - improved for desktop
  const screenWidth = Dimensions.get('window').width
  const isDesktop = screenWidth >= 1024
  const graphWidth = isDesktop ? Math.min(screenWidth - 120, 800) : screenWidth - 80
  const graphHeight = isDesktop ? 160 : 140
  const padding = { 
    top: isDesktop ? 30 : 25, 
    right: isDesktop ? 20 : 15, 
    bottom: isDesktop ? 45 : 35, 
    left: isDesktop ? 45 : 35 
  }

  // Get date format (16/7, 17/7)
  const getDateLabel = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getDate()}/${date.getMonth() + 1}`
  }

  // Calculate graph coordinates - now using activities count instead of calories
  const getCoordinates = (data: HeatmapData[]) => {
    if (!data || data.length === 0) return { points: [], maxActivities: 0, pathData: '', fillPathData: '' }
    
    const maxActivities = Math.max(...data.map(d => d.activitiesCount), 1) // Minimum 1 for scale
    const stepX = (graphWidth - padding.left - padding.right) / (data.length - 1)
    
    const points = data.map((item, index) => {
      const x = padding.left + (index * stepX)
      const y = padding.top + (graphHeight - padding.top - padding.bottom) - 
                ((item.activitiesCount / maxActivities) * (graphHeight - padding.top - padding.bottom))
      return { x, y, ...item }
    })

    // Create path data for line
    const pathData = points.reduce((path, point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`
      }
      return `${path} L ${point.x} ${point.y}`
    }, '')

    // Create filled area path
    const baselineY = padding.top + (graphHeight - padding.top - padding.bottom)
    const fillPathData = `${pathData} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`

    return { points, maxActivities, pathData, fillPathData }
  }

  const { points, maxActivities, pathData, fillPathData } = getCoordinates(data || [])

  // Animate loading spinner
  useEffect(() => {
    if (loading) {
      const spinAnimation = Animated.loop(
        Animated.timing(loadingSpinnerRotation, {
          toValue: 1,
          duration: 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      )
      spinAnimation.start()
      return () => spinAnimation.stop()
    }
  }, [loading, loadingSpinnerRotation])

  // Animate graph on mount and data changes
  useEffect(() => {
    if (loading || !data || data.length === 0) return

    animatedValue.setValue(0)
    pathAnimatedValue.setValue(0)

    Animated.parallel([
      Animated.timing(pathAnimatedValue, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(animatedValue, {
        toValue: 1,
        duration: 1000,
        delay: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      })
    ]).start()
  }, [data, loading, animatedValue, pathAnimatedValue])

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.tint }]}>
        <View style={styles.header}>
          <MaterialIcons name="local-fire-department" size={20} color={theme.colors.tint} />
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Weekly Activity
          </Text>
        </View>
        <View style={[styles.loadingContainer, { height: graphHeight + 40 }]}>
          <Animated.View 
            style={[
              styles.loadingSpinner, 
              { 
                borderColor: theme.colors.tint,
                transform: [{
                  rotate: loadingSpinnerRotation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }]
              }
            ]} 
          />
          <Text style={[styles.loadingText, { color: theme.colors.textDim }]}>Loading graph...</Text>
        </View>
      </View>
    )
  }

  if (!data || data.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.tint }]}>
        <View style={styles.header}>
          <MaterialIcons name="local-fire-department" size={20} color={theme.colors.tint} />
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Weekly Activity
          </Text>
        </View>
        <View style={styles.emptyContainer}>
          <MaterialIcons name="show-chart" size={48} color={theme.colors.textDim} style={styles.emptyIcon} />
          <Text style={[styles.emptyText, { color: theme.colors.text }]}>No Data Available</Text>
          <Text style={[styles.emptySubtext, { color: theme.colors.textDim }]}>
            Start your activities to see your weekly progress
          </Text>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.tint }]}>
      <View style={styles.header}>
        <MaterialIcons name="local-fire-department" size={20} color={theme.colors.tint} />
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Weekly Activity
        </Text>
      </View>

      {/* Enhanced Tooltip */}
      {selectedPoint !== null && (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipValue}>
            {data[selectedPoint].activitiesCount} activities
          </Text>
        </View>
      )}
      
      <View style={styles.graphContainer}>
        <Svg width={graphWidth} height={graphHeight} style={{ marginBottom: 10 }}>
          <Defs>
            <LinearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.colors.tint} stopOpacity="0.4" />
              <Stop offset="50%" stopColor={theme.colors.tint} stopOpacity="0.2" />
              <Stop offset="100%" stopColor={theme.colors.tint} stopOpacity="0.05" />
            </LinearGradient>
            <LinearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.colors.tint} />
              <Stop offset="100%" stopColor={theme.colors.tint} stopOpacity="0.8" />
            </LinearGradient>
          </Defs>

          {/* Background grid */}
          <Rect
            x={padding.left}
            y={padding.top}
            width={graphWidth - padding.left - padding.right}
            height={graphHeight - padding.top - padding.bottom}
            fill="none"
            stroke={theme.colors.textDim}
            strokeWidth="0.5"
            opacity="0.1"
          />

          {/* Grid lines with Y-axis labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => {
            const y = padding.top + (graphHeight - padding.top - padding.bottom) * ratio
            const activityValue = Math.round(maxActivities * (1 - ratio))
            return (
              <React.Fragment key={index}>
                <Line
                  x1={padding.left}
                  y1={y}
                  x2={graphWidth - padding.right}
                  y2={y}
                  stroke={theme.colors.textDim}
                  strokeWidth="0.5"
                  opacity="0.15"
                  strokeDasharray={index % 2 === 0 ? "2,2" : "none"}
                />
                {/* Y-axis labels */}
                <SvgText
                  x={padding.left - 8}
                  y={y + 4}
                  fontSize={isDesktop ? 10 : 8}
                  fill={theme.colors.textDim}
                  textAnchor="end"
                  opacity="0.7"
                >
                  {activityValue}
                </SvgText>
              </React.Fragment>
            )
          })}

          {/* Filled area with enhanced gradient */}
          <Path
            d={fillPathData}
            fill="url(#gradient)"
          />

          {/* Enhanced line with gradient */}
          <Path
            d={pathData}
            stroke="url(#lineGradient)"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Enhanced data points with glow effect */}
          {points.map((point, index) => (
            <React.Fragment key={index}>
              {/* Glow effect */}
              <Circle
                cx={point.x}
                cy={point.y}
                r={selectedPoint === index ? 10 : 8}
                fill={theme.colors.tint}
                opacity="0.3"
              />
              {/* Main point */}
              <Circle
                cx={point.x}
                cy={point.y}
                r={selectedPoint === index ? 6 : 4}
                fill={theme.colors.tint}
                stroke={theme.colors.background}
                strokeWidth="2"
              />
              {/* Inner highlight */}
              <Circle
                cx={point.x}
                cy={point.y}
                r={selectedPoint === index ? 3 : 2}
                fill="#fff"
                opacity="0.8"
              />
            </React.Fragment>
          ))}
        </Svg>

        {/* Enhanced X-axis labels - positioned to match data points */}
        <View style={[styles.xAxisContainer, { position: 'relative' }]}>
          {data.map((item, index) => {
            const stepX = (graphWidth - padding.left - padding.right) / (data.length - 1)
            const x = padding.left + (index * stepX)
            return (
              <TouchableOpacity
                key={index}
                onPress={() => setSelectedPoint(selectedPoint === index ? null : index)}
                style={[styles.xAxisLabel, {
                  position: 'absolute',
                  left: x - 15, // Center the label on the data point
                  transform: [{ translateX: 0 }]
                }]}
                accessibilityRole="button"
                accessibilityLabel={`${getDateLabel(item.date)}: ${item.activitiesCount} activities`}
              >
                <Text style={[styles.xAxisText, { 
                  color: selectedPoint === index ? theme.colors.tint : theme.colors.textDim,
                  fontWeight: selectedPoint === index ? 'bold' : '500'
                }]}>
                  {getDateLabel(item.date)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    maxWidth: 900,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontWeight: 'bold',
    fontSize: 18,
    marginLeft: 8,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingSpinner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderTopColor: 'transparent',
    marginBottom: 8,
  },
  loadingText: {
    fontSize: 14,
  },
  tooltip: {
    position: 'absolute',
    top: 60,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.9)',
    padding: 12,
    borderRadius: 12,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minWidth: 80,
  },
  tooltipValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  tooltipLabel: {
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
    marginTop: 2,
  },
  graphContainer: {
    height: 200,
    alignItems: 'center',
  },
  xAxisContainer: {
    position: 'relative',
    height: 40,
    marginTop: 12,
    width: '100%',
  },
  xAxisLabel: {
    alignItems: 'center',
    paddingVertical: 8,
    minWidth: 30,
  },
  xAxisText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  emptyContainer: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyIcon: {
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
}) 