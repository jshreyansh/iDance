import { useAppTheme } from "@/theme/context"

const LOGO_DARK = "https://idanceshreyansh.s3.ap-south-1.amazonaws.com/assetstemp/logo.png"
const LOGO_LIGHT = "https://idanceshreyansh.s3.ap-south-1.amazonaws.com/assetstemp/logoblack.png"

/**
 * Custom hook that returns the appropriate logo URL based on the current theme
 * @returns The logo URL for the current theme (dark or light)
 */
export const useLogo = () => {
  const { theme } = useAppTheme()
  
  // Return dark logo for dark theme, light logo for light theme
  return theme.isDark ? LOGO_DARK : LOGO_LIGHT
}
