import { ViewStyle } from "react-native"

import { spacing } from "./spacing"

/* Use this file to define styles that are used in multiple places in your app. */
export const $styles = {
  row: { flexDirection: "row" } as ViewStyle,
  flex1: { flex: 1 } as ViewStyle,
  flexWrap: { flexWrap: "wrap" } as ViewStyle,

  container: {
    paddingTop: spacing.lg ,
    paddingHorizontal: spacing.lg,
  } as ViewStyle,

  toggleInner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  } as ViewStyle,

  // Video container styles for different orientations
  videoContainer: {
    backgroundColor: "#000",
    borderRadius: 8,
    overflow: "hidden",
    position: "relative",
    width: "100%",
  } as ViewStyle,

  videoContainerPortrait: {
    maxWidth: 400,
    aspectRatio: 9/16, // Default portrait ratio
  } as ViewStyle,

  videoContainerLandscape: {
    maxWidth: 600,
    aspectRatio: 16/9, // Default landscape ratio
  } as ViewStyle,

  videoContainerSquare: {
    maxWidth: 400,
    aspectRatio: 1, // Square ratio
  } as ViewStyle,

  videoElement: {
    width: "100%",
    height: "100%",
  } as ViewStyle,

  videoLoading: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    zIndex: 1,
  } as ViewStyle,
}
