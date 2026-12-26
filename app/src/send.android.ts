import { shareAsync } from 'expo-sharing';

/** Android's own share sheet of React Native only takes words */
export const sendFile = (address: string) => shareAsync(address);
