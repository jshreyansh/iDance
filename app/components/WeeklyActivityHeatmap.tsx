import React, { useEffect, useRef, useState } from 'react'
import { View, Animated, Easing, TouchableOpacity, Dimensions } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Line } from 'react-native-svg'

interface HeatmapData {
  date: string
  sessionsCount: number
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

  // Graph dimensions
  const graphWidth = Dimensions.get('window').width - 80 // Account for padding
  const graphHeight = 120
  const padding = { top: 20, right: 10, bottom: 30, left: 10 }

  // Get date format (16/7, 17/7)
  const getDateLabel = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getDate()}/${date.getMonth() + 1}`
  }

  // Calculate graph coordinates
  const getCoordinates = (data: HeatmapData[]) => {
    if (!data || data.length === 0) return { points: [], maxCalories: 0, pathData: '', fillPathData: '' }
    
    const maxCalories = Math.max(...data.map(d => d.caloriesBurned), 100) // Minimum 100 for scale
    const stepX = (graphWidth - padding.left - padding.right) / (data.length - 1)
    
    const points = data.map((item, index) => {
      const x = padding.left + (index * stepX)
      const y = padding.top + (graphHeight - padding.top - padding.bottom) - 
                ((item.caloriesBurned / maxCalories) * (graphHeight - padding.top - padding.bottom))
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

    return { points, maxCalories, pathData, fillPathData }
  }

  const { points, maxCalories, pathData, fillPathData } = getCoordinates(data || [])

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
      <View style={{ 
        backgroundColor: theme.colors.background, 
        borderRadius: 16, 
        borderWidth: 1, 
        borderColor: theme.isDark ? theme.colors.palette.neutral400 : theme.colors.tint, 
        padding: 16, 
        marginBottom: 16 
      }}>
        <Text style={{ 
          color: theme.colors.text, 
          fontWeight: 'bold', 
          fontSize: 16, 
          marginBottom: 12, 
          textAlign: 'center' 
        }}>
          Weekly Calories Burned
        </Text>
        <View style={{ height: graphHeight + 40, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Loading graph...</Text>
        </View>
      </View>
    )
  }

  if (!data || data.length === 0) {
    return (
      <View style={{ 
        backgroundColor: theme.colors.background, 
        borderRadius: 16, 
        borderWidth: 1, 
        borderColor: theme.isDark ? theme.colors.palette.neutral400 : theme.colors.tint, 
        padding: 16, 
        marginBottom: 16 
      }}>
        <Text style={{ 
          color: theme.colors.text, 
          fontWeight: 'bold', 
          fontSize: 16, 
          marginBottom: 12, 
          textAlign: 'center' 
        }}>
          Weekly Calories Burned
        </Text>
        <View style={{ height: graphHeight + 40, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>No data available</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={{ 
      backgroundColor: theme.colors.background, 
      borderRadius: 16, 
      borderWidth: 1, 
      borderColor: theme.isDark ? theme.colors.palette.neutral400 : theme.colors.tint, 
      padding: 16, 
      marginBottom: 16 
    }}>
      <Text style={{ 
        color: theme.colors.text, 
        fontWeight: 'bold', 
        fontSize: 16, 
        marginBottom: 12, 
        textAlign: 'center' 
      }}>
        Weekly Calories Burned
      </Text>

                {/* Tooltip */}
      {selectedPoint !== null && (
        <View style={{
          position: 'absolute',
          top: 50,
          left: 20,
          backgroundColor: theme.colors.tint,
          padding: 8,
          borderRadius: 8,
          zIndex: 10,
          shadowColor: theme.isDark ? theme.colors.palette.neutral900 : theme.colors.palette.neutral100,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 4,
          elevation: 5,
        }}>
          <Text style={{ 
            color: theme.isDark ? theme.colors.palette.neutral900 : theme.colors.palette.neutral100, 
            fontSize: 12, 
            fontWeight: 'bold' 
          }}>
            {data[selectedPoint].caloriesBurned} kcal
          </Text>
          <Text style={{ 
            color: theme.isDark ? theme.colors.palette.neutral900 : theme.colors.palette.neutral100, 
            fontSize: 10 
          }}>
            {data[selectedPoint].sessionsCount} sessions
          </Text>
        </View>
      )}
      
      <View style={{ height: graphHeight + 40 }}>
        <Svg width={graphWidth} height={graphHeight} style={{ marginBottom: 10 }}>
          <Defs>
            <LinearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.colors.tint} stopOpacity={theme.isDark ? "0.25" : "0.3"} />
              <Stop offset="100%" stopColor={theme.colors.tint} stopOpacity={theme.isDark ? "0.03" : "0.05"} />
            </LinearGradient>
          </Defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => {
            const y = padding.top + (graphHeight - padding.top - padding.bottom) * ratio
            return (
              <Line
                key={index}
                x1={padding.left}
                y1={y}
                x2={graphWidth - padding.right}
                y2={y}
                stroke={theme.colors.textDim}
                strokeWidth="0.5"
                opacity={theme.isDark ? "0.2" : "0.3"}
              />
            )
          })}

          {/* Filled area */}
          <Path
            d={fillPathData}
            fill="url(#gradient)"
          />

          {/* Line */}
          <Path
            d={pathData}
            stroke={theme.colors.tint}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points */}
          {points.map((point, index) => (
            <Circle
              key={index}
              cx={point.x}
              cy={point.y}
              r={selectedPoint === index ? 6 : 4}
              fill={theme.colors.tint}
              stroke={theme.colors.background}
              strokeWidth="2"
            />
          ))}
        </Svg>

        {/* X-axis labels */}
        <View style={{ 
          flexDirection: 'row', 
          justifyContent: 'space-between',
          paddingHorizontal: padding.left,
          marginTop: 5
        }}>
          {data.map((item, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => setSelectedPoint(selectedPoint === index ? null : index)}
              style={{ alignItems: 'center', flex: 1, paddingVertical: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`${getDateLabel(item.date)}: ${item.caloriesBurned} calories, ${item.sessionsCount} sessions`}
            >
              <Text style={{ 
                color: selectedPoint === index ? theme.colors.tint : theme.colors.textDim, 
                fontSize: 10,
                fontWeight: selectedPoint === index ? 'bold' : 'normal'
              }}>
                {getDateLabel(item.date)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  )
} 