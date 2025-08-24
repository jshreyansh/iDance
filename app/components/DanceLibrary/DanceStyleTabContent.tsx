import React from 'react'
import { View, ViewStyle, ScrollView } from 'react-native'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { DanceStyleTabContent as TabContent } from '@/types/danceLibrary.types'

interface DanceStyleTabContentProps {
  content: TabContent
  style?: ViewStyle
}

export const DanceStyleTabContent: React.FC<DanceStyleTabContentProps> = ({
  content,
  style
}) => {
  const { theme: { colors, spacing, typography } } = useAppTheme()

  const renderContent = () => {
    switch (content.type) {
      case 'text':
        return (
          <View style={{ padding: spacing.lg }}>
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: 'bold',
                  color: colors.text,
                  marginBottom: spacing.xs,
                }}
              >
                {content.data.title}
              </Text>
              <Text
                style={{
                  fontSize: 16,
                  color: colors.textDim,
                  lineHeight: 24,
                  marginBottom: spacing.xl,
                  fontStyle: 'italic',
                }}
              >
                {content.data.description}
              </Text>
              
              {/* Video Section */}
              {content.data.videoEmbedUrl && (
                <View style={{ marginBottom: spacing.xl }}>
                  <Text
                    style={{
                      fontSize: 18,
                      fontWeight: 'bold',
                      color: colors.text,
                      marginBottom: spacing.md,
                    }}
                  >
                    📺 Watch: The Story of Hip Hop Dance
                  </Text>
                  <View
                    style={{
                      width: '100%',
                      height: 300,
                      backgroundColor: colors.separator,
                      borderRadius: 12,
                      overflow: 'hidden',
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <iframe
                      width="100%"
                      height="100%"
                      src={content.data.videoEmbedUrl}
                      title="The Story of Hip Hop Dance"
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      style={{ border: 0 }}
                    />
                  </View>
                </View>
              )}
              
              {content.data.sections?.map((section: any, index: number) => (
                <View key={index} style={{ marginBottom: spacing.xl }}>
                  <Text
                    style={{
                      fontSize: 20,
                      fontWeight: 'bold',
                      color: colors.text,
                      marginBottom: spacing.md,
                    }}
                  >
                    {section.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 15,
                      color: colors.textDim,
                      lineHeight: 22,
                    }}
                  >
                    {section.content}
                  </Text>
                </View>
              ))}
            </View>
        )

      case 'list':
        return (
          <View style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: 'bold',
                color: colors.text,
                marginBottom: spacing.md,
              }}
            >
              {content.data.title}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: colors.textDim,
                lineHeight: 24,
              }}
            >
              {content.data.description}
            </Text>
          </View>
        )

      case 'steps':
        return (
          <View style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: 'bold',
                color: colors.text,
                marginBottom: spacing.md,
              }}
            >
              {content.data.title}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: colors.textDim,
                lineHeight: 24,
              }}
            >
              {content.data.description}
            </Text>
          </View>
        )

      case 'video':
        return (
          <View style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: 'bold',
                color: colors.text,
                marginBottom: spacing.md,
              }}
            >
              {content.data.title}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: colors.textDim,
                lineHeight: 24,
              }}
            >
              {content.data.description}
            </Text>
          </View>
        )

      case 'gallery':
        return (
          <View style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: 'bold',
                color: colors.text,
                marginBottom: spacing.md,
              }}
            >
              {content.data.title}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: colors.textDim,
                lineHeight: 24,
              }}
            >
              {content.data.description}
            </Text>
          </View>
        )

      case 'pioneers':
        return (
          <View style={{ padding: spacing.lg }}>
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: 'bold',
                  color: colors.text,
                  marginBottom: spacing.xs,
                }}
              >
                {content.data.title}
              </Text>
              <Text
                style={{
                  fontSize: 16,
                  color: colors.textDim,
                  lineHeight: 24,
                  marginBottom: spacing.xl,
                  fontStyle: 'italic',
                }}
              >
                {content.data.description}
              </Text>
              
              {content.data.categories?.map((category: any, categoryIndex: number) => (
                <View key={categoryIndex} style={{ marginBottom: spacing.xl }}>
                  {/* Category Header */}
                  <View style={{
                    backgroundColor: colors.tint,
                    padding: spacing.md,
                    borderRadius: 12,
                    marginBottom: spacing.md,
                  }}>
                    <Text
                      style={{
                        fontSize: 20,
                        fontWeight: 'bold',
                        color: 'white',
                        marginBottom: spacing.xs,
                      }}
                    >
                      {category.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        color: 'rgba(255,255,255,0.9)',
                        fontStyle: 'italic',
                      }}
                    >
                      {category.subtitle}
                    </Text>
                  </View>
                  
                  {/* Pioneers Grid */}
                  <View style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                  }}>
                    {category.pioneers?.map((pioneer: any, pioneerIndex: number) => (
                      <View
                        key={pioneerIndex}
                        style={{
                          width: '48%',
                          backgroundColor: colors.background,
                          borderWidth: 1,
                          borderColor: colors.separator,
                          borderRadius: 12,
                          padding: spacing.md,
                          marginBottom: spacing.md,
                          shadowColor: colors.text,
                          shadowOffset: { width: 0, height: 2 },
                          shadowOpacity: 0.1,
                          shadowRadius: 4,
                          elevation: 2,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: 'bold',
                            color: colors.text,
                            marginBottom: spacing.xs,
                          }}
                          numberOfLines={1}
                        >
                          {pioneer.name}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: colors.tint,
                            marginBottom: spacing.xs,
                            textTransform: 'uppercase',
                          }}
                        >
                          {pioneer.role}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            color: colors.textDim,
                            lineHeight: 16,
                            marginBottom: spacing.xs,
                          }}
                          numberOfLines={3}
                        >
                          {pioneer.description}
                        </Text>
                        <View style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}>
                          <Text
                            style={{
                              fontSize: 10,
                              color: colors.textDim,
                              backgroundColor: colors.separator,
                              paddingHorizontal: spacing.xs,
                              paddingVertical: 2,
                              borderRadius: 8,
                            }}
                          >
                            {pioneer.era}
                          </Text>
                          <Text
                            style={{
                              fontSize: 10,
                              color: colors.tint,
                              fontWeight: '600',
                            }}
                          >
                            {pioneer.impact}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
        )

      default:
        return (
          <View style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 16,
                color: colors.textDim,
                textAlign: 'center',
              }}
            >
              Content coming soon...
            </Text>
          </View>
        )
    }
  }

  return (
    <View style={[{ flex: 1 }, style]}>
      {renderContent()}
    </View>
  )
} 