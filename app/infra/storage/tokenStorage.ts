import AsyncStorage from '@react-native-async-storage/async-storage'

const TOKEN_KEY = 'user_token'
const USER_DATA_KEY = 'user_data'

export const saveToken = async (token: string | null) => {
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token)
  else await AsyncStorage.removeItem(TOKEN_KEY)
}

export const getToken = async (): Promise<string | null> => {
  return AsyncStorage.getItem(TOKEN_KEY)
}

export const removeToken = async () => {
  await AsyncStorage.removeItem(TOKEN_KEY)
}

export const saveUserData = async (userData: any) => {
  await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData))
}

export const getUserData = async (): Promise<any | null> => {
  const data = await AsyncStorage.getItem(USER_DATA_KEY)
  return data ? JSON.parse(data) : null
}

export const removeUserData = async () => {
  await AsyncStorage.removeItem(USER_DATA_KEY)
} 