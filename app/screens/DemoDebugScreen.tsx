import { FC, useCallback, useMemo, useEffect, useState } from "react"
import {
  LayoutAnimation,
  Linking,
  Platform,
  TextStyle,
  useColorScheme,
  View,
  ViewStyle,
} from "react-native"
import * as Application from "expo-application"
import { useNavigation } from '@react-navigation/native'

import { Button } from "@/components/Button"
import { ListItem } from "@/components/ListItem"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { useAuth } from "@/context/AuthContext"
import { isRTL } from "@/i18n"
import { DemoTabScreenProps } from "@/navigators/DemoNavigator"
import { useAppTheme } from "@/theme/context"
import { $styles } from "@/theme/styles"
import type { ThemedStyle } from "@/theme/types"
import { getUserData } from '@/infra/storage/tokenStorage'
import { getUserStats } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { Tabs } from "@/components/Toggle/Tabs"
import { getUserSessions } from '@/infra/api/endpoints/feed.api'
import { FeedCard } from '@/components/FeedCard'

/**
 * @param {string} url - The URL to open in the browser.
 * @returns {void} - No return value.
 */
function openLinkInBrowser(url: string) {
  Linking.canOpenURL(url).then((canOpen) => canOpen && Linking.openURL(url))
}

const usingHermes = typeof HermesInternal === "object" && HermesInternal !== null

export const DemoDebugScreen: FC<DemoTabScreenProps<"DemoDebug">> = function DemoDebugScreen(
  _props,
) {
  const { setThemeContextOverride, themeContext, themed } = useAppTheme()
  const navigation = useNavigation()
  const { logout } = useAuth()

  // @ts-expect-error
  const usingFabric = global.nativeFabricUIManager != null

  const demoReactotron = useMemo(
    () => async () => {
      if (__DEV__) {
        console.tron.display({
          name: "DISPLAY",
          value: {
            appId: Application.applicationId,
            appName: Application.applicationName,
            appVersion: Application.nativeApplicationVersion,
            appBuildVersion: Application.nativeBuildVersion,
            hermesEnabled: usingHermes,
          },
          important: true,
        })
      }
    },
    [],
  )

  const toggleTheme = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut) // Animate the transition
    setThemeContextOverride(themeContext === "dark" ? "light" : "dark")
  }, [themeContext, setThemeContextOverride])

  // Resets the theme to the system theme
  const colorScheme = useColorScheme()
  const resetTheme = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
    setThemeContextOverride(undefined)
  }, [setThemeContextOverride])

  const [userData, setUserData] = useState<any | null>(null)
  const [userStats, setUserStats] = useState<any | null>(null)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [tab, setTab] = useState(0) // 0: Progress, 1: Activities
  const [sessions, setSessions] = useState<any[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      const data = await getUserData()
      setUserData(data)
      // Fetch user stats
      const token = await getToken()
      if (token) {
        try {
          const statsRes = await getUserStats(token)
          setUserStats(statsRes.data)
        } catch (err: any) {
          setStatsError('Failed to load user stats')
        }
      }
    })()
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined;
    let isMounted = true;
    setSessionsLoading(true);
    setSessionsError(null);
    setSessions([]);
    (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error('No auth token');
        const res = await getUserSessions(token);
        if (isMounted) {
          setSessions(res.data);
        }
      } catch (err: any) {
        if (isMounted) setSessionsError('Failed to load activities');
      } finally {
        if (isMounted) setSessionsLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, [tab]);

  function handleLogout() {
    logout()
    // navigation.reset({ index: 0, routes: [{ name: 'Login' as never }] })
  }

  return (
    <Screen
      preset="scroll"
      safeAreaEdges={["top"]}
      contentContainerStyle={[$styles.container, themed($container)]}
    >
      
      {/* <Text
        style={themed($reportBugsLink)}
        tx="demoDebugScreen:reportBugs"
        onPress={() => openLinkInBrowser("https://github.com/infinitered/ignite/issues")}
      /> */}
      {/* <Text style={themed($title)} preset="heading" tx="demoDebugScreen:title" /> */}
      <Tabs tabs={["Progress", "Activities"]} current={tab} onTabPress={setTab} />
      {tab === 0 ? (
        <>
          {/* Show user data below heading */}
          {userData && (
            <View style={{ marginBottom: 16 }}>
              <Text preset="bold">User ID: {userData._id}</Text>
              <Text>Created At: {userData.createdAt}</Text>
              <Text>Display Name: {userData.profile?.displayName}</Text>
              <Text>Username: {userData.profile?.username}</Text>
              <Text>Bio: {userData.profile?.bio}</Text>
            </View>
          )}
          {/* Show user stats below user data */}
          {userStats && (
            <View style={{ marginBottom: 16 }}>
              <Text preset="bold">User Stats</Text>
              <Text>Total Sessions: {userStats.totalSessions}</Text>
              <Text>Total Kcal: {userStats.totalKcal}</Text>
              <Text>Total Time (min): {userStats.totalTimeMinutes}</Text>
              <Text>Total Steps: {userStats.totalSteps}</Text>
              <Text>Current Streak (days): {userStats.currentStreakDays}</Text>
              <Text>Max Streak (days): {userStats.maxStreakDays}</Text>
              <Text>Level: {userStats.level}</Text>
              <Text>Stars Earned: {userStats.starsEarned}</Text>
              <Text>Rating: {userStats.rating}</Text>
              <Text>Most Played Style: {userStats.mostPlayedStyle}</Text>
            </View>
          )}
          {statsError && (
            <Text style={{ color: 'red', marginBottom: 16 }}>{statsError}</Text>
          )}
          <Text preset="bold">Current system theme: {colorScheme}</Text>
          <Text preset="bold">Current app theme: {themeContext}</Text>
          <Button onPress={resetTheme} text={`Reset`} />
          <View style={themed($itemsContainer)}>
            <Button onPress={toggleTheme} text={`Toggle Theme: ${themeContext}`} />
          </View>
          <View style={themed($itemsContainer)}>
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">App Id</Text>
                  <Text>{Application.applicationId}</Text>
                </View>
              }
            />
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">App Name</Text>
                  <Text>{Application.applicationName}</Text>
                </View>
              }
            />
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">App Version</Text>
                  <Text>{Application.nativeApplicationVersion}</Text>
                </View>
              }
            />
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">App Build Version</Text>
                  <Text>{Application.nativeBuildVersion}</Text>
                </View>
              }
            />
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">Hermes Enabled</Text>
                  <Text>{String(usingHermes)}</Text>
                </View>
              }
            />
            <ListItem
              LeftComponent={
                <View style={themed($item)}>
                  <Text preset="bold">Fabric Enabled</Text>
                  <Text>{String(usingFabric)}</Text>
                </View>
              }
            />
          </View>
          <View style={themed($buttonContainer)}>
            <Button style={themed($button)} tx="demoDebugScreen:reactotron" onPress={demoReactotron} />
            <Text style={themed($hint)} tx={`demoDebugScreen:${Platform.OS}ReactotronHint` as const} />
          </View>
        </>
      ) : (
        <View style={{ minHeight: 200 }}>
          {sessionsLoading && (
            <Text preset="subheading">Loading activities...</Text>
          )}
          {sessionsError && (
            <Text style={{ color: 'red', marginBottom: 16 }}>{sessionsError}</Text>
          )}
          {!sessionsLoading && !sessionsError && sessions.length === 0 && (
            <Text preset="subheading">No activities to show yet.</Text>
          )}
          {sessions.map((session) => (
            <FeedCard key={session._id} post={session} />
          ))}
        </View>
      )}
      <View style={themed($buttonContainer)}>
        <Button style={themed($button)} tx="common:logOut" onPress={handleLogout} />
      </View>
    </Screen>
  )
}

const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingBottom: spacing.xxl,
})

const $title: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.xxl,
})

const $reportBugsLink: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.tint,
  marginBottom: spacing.lg,
  alignSelf: isRTL ? "flex-start" : "flex-end",
})

const $item: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $itemsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginVertical: spacing.xl,
})

const $button: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xs,
})

const $buttonContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $hint: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.palette.neutral600,
  fontSize: 12,
  lineHeight: 15,
  paddingBottom: spacing.lg,
})
