declare module 'expo-camera' {
  import { Component } from 'react';
  import { ViewStyle } from 'react-native';

  export interface CameraProps {
    style?: ViewStyle;
    type?: 'front' | 'back';
    flashMode?: 'on' | 'off' | 'auto' | 'torch';
    ratio?: string;
    onCameraReady?: () => void;
    onMountError?: (error: any) => void;
    ref?: any;
  }

  export class Camera extends Component<CameraProps> {
    static requestCameraPermissionsAsync(): Promise<{ status: string }>;
    static requestMicrophonePermissionsAsync(): Promise<{ status: string }>;
    recordAsync(options?: any): Promise<{ uri: string }>;
    stopRecording(): Promise<void>;
  }

  export const CameraType: {
    front: 'front';
    back: 'back';
  };

  export const FlashMode: {
    on: 'on';
    off: 'off';
    auto: 'auto';
    torch: 'torch';
  };
} 